package com.blindtravel.assist.module.location.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blindtravel.assist.common.exception.BusinessException;
import com.blindtravel.assist.module.auth.entity.User;
import com.blindtravel.assist.module.auth.repository.UserMapper;
import com.blindtravel.assist.module.family.service.FamilyBindingService;
import com.blindtravel.assist.module.location.dto.ReportLocationRequest;
import com.blindtravel.assist.module.location.dto.TrackPoint;
import com.blindtravel.assist.module.location.dto.TripTrackResponse;
import com.blindtravel.assist.module.location.entity.LocationReport;
import com.blindtravel.assist.module.location.entity.LocationTrack;
import com.blindtravel.assist.module.location.repository.LocationReportMapper;
import com.blindtravel.assist.module.location.repository.LocationTrackMapper;
import com.blindtravel.assist.module.trip.entity.Trip;
import com.blindtravel.assist.module.trip.repository.TripMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * 实时位置服务。
 * - 盲人端周期上报（POST /location/report），落 location_reports
 * - 亲友端拉取盲人最新位置（GET /location/blind/{blindUserId}），仅绑定者可读
 * 写入频率由前端节流（建议 ≥5s），表按 (user_id, created_at desc) 索引。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class LocationService {

    private final LocationReportMapper locationReportMapper;
    private final LocationTrackMapper locationTrackMapper;
    private final FamilyBindingService familyBindingService;
    private final UserMapper userMapper;
    private final TripMapper tripMapper;

    /**
     * 上报位置（本人）
     */
    @Transactional
    public void report(Long userId, ReportLocationRequest request) {
        if (request.getLng() == null || request.getLat() == null) {
            throw new BusinessException("缺少经纬度");
        }
        if (request.getTripId() != null) {
            Trip trip = tripMapper.selectById(request.getTripId());
            if (trip == null || !userId.equals(trip.getBlindUserId())) {
                throw new BusinessException(403, "无权向该行程上报位置");
            }
        }
        LocationReport report = LocationReport.builder()
                .userId(userId)
                .tripId(request.getTripId())
                .lng(request.getLng())
                .lat(request.getLat())
                .accuracy(request.getAccuracy())
                .build();
        locationReportMapper.insert(report);
        locationReportMapper.updateGeometry(report.getId(), request.getLng(), request.getLat());

        // 行程内上报时同步落轨迹点（供亲友端轨迹回放）；盲人端无改动即自动记录
        if (request.getTripId() != null) {
            LocationTrack track = LocationTrack.builder()
                    .tripId(request.getTripId())
                    .userId(userId)
                    .userType("BLIND")
                    .lng(request.getLng())
                    .lat(request.getLat())
                    .accuracy(request.getAccuracy())
                    .build();
            locationTrackMapper.insertTrack(track);
        }
    }

    /**
     * 查询某行程的完整轨迹（盲人本人 / 绑定亲友 / 该行程志愿者 / 管理员可读）
     */
    public TripTrackResponse getTripTrack(Long currentUserId, Long tripId) {
        Trip trip = tripMapper.selectById(tripId);
        if (trip == null) {
            throw new BusinessException("行程不存在");
        }
        boolean allowed = currentUserId.equals(trip.getBlindUserId())
                || (trip.getVolunteerId() != null && trip.getVolunteerId().equals(currentUserId))
                || familyBindingService.isBound(currentUserId, trip.getBlindUserId())
                || isAdmin(currentUserId);
        if (!allowed) {
            throw new BusinessException("无权查看该行程轨迹");
        }

        List<LocationTrack> tracks = locationTrackMapper.listByTrip(tripId);
        if (tracks.isEmpty()) {
            return TripTrackResponse.builder().tripId(tripId).points(List.of()).build();
        }
        List<TrackPoint> points = tracks.stream()
                .map(t -> TrackPoint.builder()
                        .lng(t.getLng())
                        .lat(t.getLat())
                        .speed(t.getSpeed())
                        .bearing(t.getBearing())
                        .recordedAt(t.getRecordedAt())
                        .build())
                .collect(Collectors.toList());
        return TripTrackResponse.builder()
                .tripId(tripId)
                .startTime(tracks.get(0).getRecordedAt())
                .endTime(tracks.get(tracks.size() - 1).getRecordedAt())
                .points(points)
                .build();
    }

    private boolean isAdmin(Long userId) {
        User user = userMapper.selectById(userId);
        return user != null && "ADMIN".equals(user.getRole());
    }

    /**
     * 查询盲人最新位置（仅绑定亲友/本人/管理员可读）
     */
    public Map<String, Object> latestBlindLocation(Long currentUserId, Long blindUserId) {
        User blind = userMapper.selectById(blindUserId);
        if (blind == null) {
            throw new BusinessException("用户不存在");
        }
        boolean allowed = currentUserId.equals(blindUserId)
                || familyBindingService.isBound(currentUserId, blindUserId);
        if (!allowed) {
            throw new BusinessException("未绑定该盲人，无法查看位置");
        }
        LocationReport latest = locationReportMapper.selectOne(
                new LambdaQueryWrapper<LocationReport>()
                        .eq(LocationReport::getUserId, blindUserId)
                        .orderByDesc(LocationReport::getCreatedAt)
                        .last("LIMIT 1"));
        if (latest == null) {
            return Map.of();
        }
        return Map.of(
                "lng", latest.getLng(),
                "lat", latest.getLat(),
                "accuracy", latest.getAccuracy() == null ? 0 : latest.getAccuracy(),
                "reportedAt", latest.getCreatedAt() == null ? "" : latest.getCreatedAt().toString()
        );
    }
}
