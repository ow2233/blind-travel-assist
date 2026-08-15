package com.blindtravel.assist.module.trip.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blindtravel.assist.common.exception.BusinessException;
import com.blindtravel.assist.module.audio.AudioStorageService;
import com.blindtravel.assist.module.auth.entity.User;
import com.blindtravel.assist.module.auth.repository.UserMapper;
import com.blindtravel.assist.module.family.service.FamilyBindingService;
import com.blindtravel.assist.module.trip.dto.SosAudioMeta;
import com.blindtravel.assist.module.trip.entity.SosAlert;
import com.blindtravel.assist.module.trip.entity.Trip;
import com.blindtravel.assist.module.trip.repository.SosAlertMapper;
import com.blindtravel.assist.module.trip.repository.TripMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;

/**
 * SOS 录音存证服务。
 * - 盲人触发 SOS 后自动录音上传（仅盲人本人可上传）
 * - 亲友 / 志愿者 / 管理员可查看、下载回放
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SosAudioService {

    private final SosAlertMapper sosAlertMapper;
    private final TripMapper tripMapper;
    private final UserMapper userMapper;
    private final FamilyBindingService familyBindingService;
    private final AudioStorageService audioStorageService;

    /**
     * 上传录音（仅盲人本人，且该行程已触发 SOS）
     */
    @Transactional
    public void uploadSosAudio(Long userId, Long tripId, MultipartFile file, Integer durationMs) {
        Trip trip = tripMapper.selectById(tripId);
        if (trip == null) {
            throw new BusinessException("行程不存在");
        }
        if (!trip.getBlindUserId().equals(userId)) {
            throw new BusinessException("仅行程本人可上传录音");
        }
        SosAlert alert = latestAlert(tripId);
        if (alert == null) {
            throw new BusinessException("该行程尚未触发SOS，无法上传录音");
        }
        if (file == null || file.isEmpty()) {
            throw new BusinessException("录音文件为空");
        }

        String relPath = audioStorageService.store(file, "sos/" + tripId);
        sosAlertMapper.updateAudioInfo(alert.getId(), relPath, durationMs);
        log.info("SOS 录音保存: tripId={} alertId={} path={}", tripId, alert.getId(), relPath);
    }

    /**
     * 查询录音元信息（盲人本人 / 绑定亲友 / 志愿者 / 管理员）
     */
    public SosAudioMeta getMeta(Long userId, Long tripId) {
        checkAccess(userId, tripId);
        SosAlert alert = latestAlert(tripId);
        if (alert == null || !StringUtils.hasText(alert.getAudioUrl())) {
            return SosAudioMeta.builder().hasAudio(false).build();
        }
        return SosAudioMeta.builder()
                .hasAudio(true)
                .audioUrl(alert.getAudioUrl())
                .audioDuration(alert.getAudioDuration())
                .build();
    }

    /**
     * 下载录音（盲人本人 / 绑定亲友 / 志愿者 / 管理员）
     */
    public Resource load(Long userId, Long tripId) {
        checkAccess(userId, tripId);
        SosAlert alert = latestAlert(tripId);
        if (alert == null || !StringUtils.hasText(alert.getAudioUrl())) {
            throw new BusinessException("该行程暂无录音");
        }
        Path file = audioStorageService.resolve(alert.getAudioUrl());
        if (!Files.exists(file)) {
            throw new BusinessException("录音文件不存在");
        }
        return new FileSystemResource(file);
    }

    // ============================================================
    // 私有方法
    // ============================================================

    private SosAlert latestAlert(Long tripId) {
        return sosAlertMapper.selectOne(
                new LambdaQueryWrapper<SosAlert>()
                        .eq(SosAlert::getTripId, tripId)
                        .orderByDesc(SosAlert::getCreatedAt)
                        .last("LIMIT 1"));
    }

    private void checkAccess(Long userId, Long tripId) {
        Trip trip = tripMapper.selectById(tripId);
        if (trip == null) {
            throw new BusinessException("行程不存在");
        }
        boolean allowed = userId.equals(trip.getBlindUserId())
                || (trip.getVolunteerId() != null && trip.getVolunteerId().equals(userId))
                || familyBindingService.isBound(userId, trip.getBlindUserId())
                || isAdmin(userId);
        if (!allowed) {
            throw new BusinessException("无权访问该录音");
        }
    }

    private boolean isAdmin(Long userId) {
        User user = userMapper.selectById(userId);
        return user != null && "ADMIN".equals(user.getRole());
    }
}
