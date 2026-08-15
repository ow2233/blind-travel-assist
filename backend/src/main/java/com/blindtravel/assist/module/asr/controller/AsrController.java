package com.blindtravel.assist.module.asr.controller;

import com.blindtravel.assist.common.Result;
import com.blindtravel.assist.common.exception.BusinessException;
import com.blindtravel.assist.module.asr.AsrProperties;
import com.blindtravel.assist.module.asr.dto.AsrResponse;
import com.blindtravel.assist.module.asr.service.BaiduAsrService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

/**
 * 语音识别代理：App 只传音频，云厂商 Key 不出客户端。
 * 厂商可插拔（AsrProperties.provider），当前实现百度。
 */
@RestController
@RequestMapping("/api/v1/asr")
@RequiredArgsConstructor
public class AsrController {

    private final BaiduAsrService baiduAsrService;
    private final AsrProperties asrProperties;

    /**
     * 识别录音（multipart 字段名 audio，m4a）
     */
    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public Result<AsrResponse> recognize(@RequestParam("audio") MultipartFile audio) throws IOException {
        long start = System.currentTimeMillis();
        String text = baiduAsrService.recognize(audio.getBytes());
        return Result.ok(AsrResponse.builder()
                .text(text)
                .provider(asrProperties.getProvider())
                .durationMs(System.currentTimeMillis() - start)
                .build());
    }

    /**
     * 识别录音（JSON base64 通道，双通道冗余）
     */
    @PostMapping(consumes = MediaType.APPLICATION_JSON_VALUE)
    public Result<AsrResponse> recognizeBase64(@RequestBody(required = false) Base64AsrRequest request) throws IOException {
        if (request == null || !StringUtils.hasText(request.speech())) {
            throw new BusinessException("缺少音频数据");
        }
        byte[] audio = java.util.Base64.getDecoder().decode(request.speech());
        long start = System.currentTimeMillis();
        String text = baiduAsrService.recognize(audio);
        return Result.ok(AsrResponse.builder()
                .text(text)
                .provider(asrProperties.getProvider())
                .durationMs(System.currentTimeMillis() - start)
                .build());
    }

    public record Base64AsrRequest(String format, String speech) {
    }
}
