package com.blindtravel.assist.module.trip.controller;

import com.blindtravel.assist.common.Result;
import com.blindtravel.assist.module.trip.dto.SosAudioMeta;
import com.blindtravel.assist.module.trip.service.SosAudioService;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

/**
 * SOS 录音存证接口
 * - 上传：仅盲人本人
 * - 元信息 / 下载：盲人本人 / 绑定亲友 / 志愿者 / 管理员
 */
@RestController
@RequestMapping("/api/v1/trips")
@RequiredArgsConstructor
public class SosAudioController {

    private final SosAudioService sosAudioService;

    /**
     * 上传 SOS 录音（multipart，字段 audio + 可选 durationMs）
     */
    @PostMapping("/{tripId}/sos/audio")
    public Result<Void> upload(Authentication auth, @PathVariable Long tripId,
                               @RequestParam("audio") MultipartFile file,
                               @RequestParam(required = false) Integer durationMs) {
        Long userId = (Long) auth.getPrincipal();
        sosAudioService.uploadSosAudio(userId, tripId, file, durationMs);
        return Result.ok();
    }

    /**
     * 查询录音元信息
     */
    @GetMapping("/{tripId}/sos/audio/meta")
    public Result<SosAudioMeta> meta(Authentication auth, @PathVariable Long tripId) {
        Long userId = (Long) auth.getPrincipal();
        return Result.ok(sosAudioService.getMeta(userId, tripId));
    }

    /**
     * 下载录音（流式返回音频）
     */
    @GetMapping("/{tripId}/sos/audio")
    public ResponseEntity<Resource> download(Authentication auth, @PathVariable Long tripId) {
        Long userId = (Long) auth.getPrincipal();
        Resource resource = sosAudioService.load(userId, tripId);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=sos-audio.m4a")
                .contentType(MediaType.parseMediaType("audio/mp4"))
                .body(resource);
    }
}
