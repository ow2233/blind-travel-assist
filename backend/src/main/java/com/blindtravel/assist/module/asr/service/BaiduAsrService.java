package com.blindtravel.assist.module.asr.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.blindtravel.assist.common.exception.BusinessException;
import com.blindtravel.assist.module.asr.AsrProperties;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.io.File;
import java.nio.file.Files;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * 百度短语音识别（vop.baidu.com/server_api）。
 * - m4a 直传（base64 JSON 通道），dev_pid=1537（普通话）
 * - access_token 按过期时间缓存
 * - 未配置 Key 时抛出友好错误，前端降级到模拟输入
 */
@Slf4j
@Service
public class BaiduAsrService {

    private static final String TOKEN_URL = "https://aip.baidubce.com/oauth/2.0/token";
    private static final String ASR_URL = "https://vop.baidu.com/server_api";

    private final AsrProperties props;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final RestClient tokenClient = RestClient.builder().build();
    private final RestClient asrClient = RestClient.builder().baseUrl(ASR_URL).build();

    private volatile String accessToken;
    private volatile long tokenExpireAt;
    private volatile Boolean ffmpegAvailable; // null = 尚未检测

    public BaiduAsrService(AsrProperties props) {
        this.props = props;
    }

    /** 识别 m4a 录音，返回文本 */
    public String recognize(byte[] audio) {
        if (audio == null || audio.length == 0) {
            throw new BusinessException("录音文件为空，请重试");
        }
        if (!StringUtils.hasText(props.getBaidu().getApiKey())) {
            throw new BusinessException("未配置百度语音识别 Key，请在「我的」页切换为模拟输入，或联系管理员配置");
        }

        // 百度标准版 server_api 只认 16kHz 单声道 m4a；若服务器有 ffmpeg 先统一转码兜底
        // （兼容部分安卓设备 MediaRecorder 无视 sampleRate=16000、实际输出 44.1kHz 的情况）
        byte[] prepared = normalizeAudio(audio);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("format", "m4a");
        body.put("rate", 16000);
        body.put("channel", 1);
        body.put("cuid", "blindtravel-assist");
        body.put("token", getAccessToken());
        body.put("dev_pid", 1537);
        body.put("len", prepared.length);
        body.put("speech", Base64.getEncoder().encodeToString(prepared));

        try {
            String resp = asrClient.post()
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);
            JsonNode node = objectMapper.readTree(resp);
            int errNo = node.path("err_no").asInt(-1);
            if (errNo != 0) {
                throw new BusinessException(friendlyError(errNo, node.path("err_msg").asText("")));
            }
            JsonNode result = node.path("result");
            if (result.isArray() && result.size() > 0) {
                String text = result.get(0).asText("").trim();
                if (StringUtils.hasText(text)) {
                    return text;
                }
            }
            throw new BusinessException("没有识别到语音内容，请靠近手机重试");
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("百度 ASR 调用失败", e);
            throw new BusinessException("语音识别服务异常，请稍后重试");
        }
    }

    /** 若服务器有 ffmpeg，把任意格式音频转成 16kHz 单声道 m4a；否则原样返回 */
    private byte[] normalizeAudio(byte[] audio) {
        if (!isFfmpegAvailable()) {
            return audio;
        }
        File in = null;
        File out = null;
        try {
            in = Files.createTempFile("asr_in", ".bin").toFile();
            Files.write(in.toPath(), audio);
            out = Files.createTempFile("asr_out", ".m4a").toFile();
            Process p = new ProcessBuilder(
                    "ffmpeg", "-y", "-nostdin", "-loglevel", "error",
                    "-i", in.getAbsolutePath(),
                    "-ar", "16000", "-ac", "1",
                    "-c:a", "aac", "-b:a", "64000",
                    "-f", "mp4", out.getAbsolutePath())
                    .redirectErrorStream(true)
                    .start();
            p.getOutputStream().close(); // 关闭 stdin，配合 -nostdin 防止 ffmpeg 等待输入
            boolean finished = p.waitFor(30, TimeUnit.SECONDS);
            if (finished && p.exitValue() == 0 && out.length() > 0) {
                return Files.readAllBytes(out.toPath());
            }
            log.warn("ffmpeg 转码失败，使用原音频 (exit={})", finished ? p.exitValue() : "timeout");
            return audio;
        } catch (Exception e) {
            log.warn("ffmpeg 转码异常，使用原音频", e);
            return audio;
        } finally {
            if (in != null) in.delete();
            if (out != null) out.delete();
        }
    }

    private boolean isFfmpegAvailable() {
        if (ffmpegAvailable != null) {
            return ffmpegAvailable;
        }
        try {
            Process p = new ProcessBuilder("ffmpeg", "-version").redirectErrorStream(true).start();
            p.getOutputStream().close();
            boolean ok = p.waitFor(10, TimeUnit.SECONDS) && p.exitValue() == 0;
            ffmpegAvailable = ok;
            log.info("ffmpeg 可用性检测: {}", ok);
        } catch (Exception e) {
            ffmpegAvailable = false;
        }
        return ffmpegAvailable;
    }

    private String getAccessToken() {
        long now = System.currentTimeMillis();
        if (accessToken != null && now < tokenExpireAt) {
            return accessToken;
        }
        try {
            String resp = tokenClient.get()
                    .uri(uriBuilder -> uriBuilder
                            .scheme("https").host("aip.baidubce.com").path("/oauth/2.0/token")
                            .queryParam("grant_type", "client_credentials")
                            .queryParam("client_id", props.getBaidu().getApiKey())
                            .queryParam("client_secret", props.getBaidu().getSecretKey())
                            .build())
                    .retrieve()
                    .body(String.class);
            JsonNode node = objectMapper.readTree(resp);
            String token = node.path("access_token").asText("");
            if (!StringUtils.hasText(token)) {
                throw new BusinessException("百度 ASR 授权失败：" + node.path("error_description").asText("请检查 API Key/Secret Key"));
            }
            int expires = node.path("expires_in").asInt(2592000);
            accessToken = token;
            tokenExpireAt = now + (expires - 60L) * 1000L;
            return token;
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("获取百度 ASR token 失败", e);
            throw new BusinessException("语音识别授权失败，请检查网络或配置");
        }
    }

    private String friendlyError(int errNo, String msg) {
        return switch (errNo) {
            case 3301, 3300, 3303 -> "音频格式或采样率不支持（需 16kHz m4a）";
            case 3302 -> "识别超时，请重试";
            case 3304 -> "识别内容过长";
            case 3305, 3306, 3307 -> "录音质量不佳，请靠近麦克风重试";
            case 3308 -> "当日识别次数已用完";
            case 502 -> "未开通语音识别服务，请先领取免费额度（见 Key 申请指南）";
            default -> "语音识别失败(" + errNo + ")" + (StringUtils.hasText(msg) ? "：" + msg : "");
        };
    }
}
