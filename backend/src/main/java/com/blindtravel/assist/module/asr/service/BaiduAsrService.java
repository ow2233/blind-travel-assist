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
import java.util.Set;
import java.util.concurrent.TimeUnit;

/**
 * 百度短语音识别（vop.baidu.com/server_api）。
 * - 优先直传 App 的 16kHz 单声道 m4a（免 ffmpeg）
 * - 仅在采样率/格式被拒时才 ffmpeg 转 wav 重试
 * - access_token 按过期时间缓存
 */
@Slf4j
@Service
public class BaiduAsrService {

    private static final String ASR_URL = "https://vop.baidu.com/server_api";
    private static final Set<Integer> FORMAT_ERR = Set.of(3300, 3301, 3303);

    private final AsrProperties props;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final RestClient tokenClient = RestClient.builder().build();
    private final RestClient asrClient = RestClient.builder().baseUrl(ASR_URL).build();

    private volatile String accessToken;
    private volatile long tokenExpireAt;
    private volatile Boolean ffmpegAvailable;

    public BaiduAsrService(AsrProperties props) {
        this.props = props;
    }

    /** 识别录音，返回文本 */
    public String recognize(byte[] audio) {
        if (audio == null || audio.length == 0) {
            throw new BusinessException("录音文件为空，请重试");
        }
        if (!StringUtils.hasText(props.getBaidu().getApiKey())) {
            throw new BusinessException("未配置百度语音识别 Key，请在「我的」页切换为模拟输入，或联系管理员配置");
        }

        long t0 = System.currentTimeMillis();
        BaiduHit first = callBaidu(audio, "m4a");
        if (first.ok()) {
            log.info("ASR 直传成功 audio={}B baidu={}ms", audio.length, System.currentTimeMillis() - t0);
            return first.text();
        }
        if (first.formatIssue() && isFfmpegAvailable()) {
            long t1 = System.currentTimeMillis();
            byte[] wav = normalizeToWav(audio);
            log.info("ASR 直传被拒 err={}，ffmpeg 转 wav {}ms {}B→{}B，重试",
                    first.errNo(), System.currentTimeMillis() - t1, audio.length, wav.length);
            BaiduHit second = callBaidu(wav, "wav");
            if (second.ok()) {
                log.info("ASR 转码后成功 total={}ms", System.currentTimeMillis() - t0);
                return second.text();
            }
            throw new BusinessException(friendlyError(second.errNo(), second.errMsg()));
        }
        if (first.errNo() == 0) {
            throw new BusinessException("没有识别到语音内容，请靠近手机重试");
        }
        throw new BusinessException(friendlyError(first.errNo(), first.errMsg()));
    }

    private BaiduHit callBaidu(byte[] audio, String format) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("format", format);
        body.put("rate", 16000);
        body.put("channel", 1);
        body.put("cuid", "blindtravel-assist");
        body.put("token", getAccessToken());
        body.put("dev_pid", 1537);
        body.put("len", audio.length);
        body.put("speech", Base64.getEncoder().encodeToString(audio));

        try {
            String resp = asrClient.post()
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(body)
                    .retrieve()
                    .body(String.class);
            JsonNode node = objectMapper.readTree(resp);
            int errNo = node.path("err_no").asInt(-1);
            String errMsg = node.path("err_msg").asText("");
            String text = "";
            JsonNode result = node.path("result");
            if (result.isArray() && result.size() > 0) {
                text = result.get(0).asText("").trim();
            }
            return new BaiduHit(errNo, errMsg, text);
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("百度 ASR 调用失败 format={}", format, e);
            throw new BusinessException("语音识别服务异常，请稍后重试");
        }
    }

    /** 转 16kHz 单声道 WAV（PCM，比再压 AAC 快） */
    private byte[] normalizeToWav(byte[] audio) {
        File in = null;
        File out = null;
        try {
            in = Files.createTempFile("asr_in", ".bin").toFile();
            Files.write(in.toPath(), audio);
            out = Files.createTempFile("asr_out", ".wav").toFile();
            Process p = new ProcessBuilder(
                    "ffmpeg", "-y", "-nostdin", "-loglevel", "error",
                    "-i", in.getAbsolutePath(),
                    "-ar", "16000", "-ac", "1",
                    "-c:a", "pcm_s16le",
                    "-f", "wav", out.getAbsolutePath())
                    .redirectErrorStream(true)
                    .start();
            p.getOutputStream().close();
            boolean finished = p.waitFor(15, TimeUnit.SECONDS);
            if (finished && p.exitValue() == 0 && out.length() > 0) {
                return Files.readAllBytes(out.toPath());
            }
            log.warn("ffmpeg 转码失败 (exit={})", finished ? p.exitValue() : "timeout");
            throw new BusinessException("音频转码失败，请重试");
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.warn("ffmpeg 转码异常", e);
            throw new BusinessException("音频转码失败，请重试");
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
            boolean ok = p.waitFor(3, TimeUnit.SECONDS) && p.exitValue() == 0;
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

    private record BaiduHit(int errNo, String errMsg, String text) {
        boolean ok() {
            return errNo == 0 && StringUtils.hasText(text);
        }

        boolean formatIssue() {
            return FORMAT_ERR.contains(errNo);
        }
    }
}
