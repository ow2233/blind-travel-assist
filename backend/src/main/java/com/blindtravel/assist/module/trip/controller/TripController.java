package com.blindtravel.assist.module.trip.controller;

import com.blindtravel.assist.common.PageResult;
import com.blindtravel.assist.common.Result;
import com.blindtravel.assist.infrastructure.security.SecurityUtils;
import com.blindtravel.assist.module.location.dto.TripTrackResponse;
import com.blindtravel.assist.module.location.service.LocationService;
import com.blindtravel.assist.module.trip.dto.SosRequest;
import com.blindtravel.assist.module.trip.dto.TripCreateRequest;
import com.blindtravel.assist.module.trip.dto.TripResponse;
import com.blindtravel.assist.module.trip.dto.TripStatusUpdateRequest;
import com.blindtravel.assist.module.trip.service.TripService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/**
 * 出行任务接口
 */
@RestController
@RequestMapping("/api/v1/trips")
@RequiredArgsConstructor
public class TripController {

    private final TripService tripService;
    private final LocationService locationService;

    /**
     * 创建出行任务
     */
    @PostMapping
    public Result<TripResponse> create(Authentication auth, @Valid @RequestBody TripCreateRequest request) {
        SecurityUtils.requireRole(auth, "BLIND");
        Long userId = SecurityUtils.currentUserId(auth);
        return Result.ok(tripService.createTrip(userId, request));
    }

    /**
     * 获取我的任务列表（盲人）
     */
    @GetMapping("/my")
    public Result<PageResult<TripResponse>> myTrips(Authentication auth,
                                                     @RequestParam(defaultValue = "1") int page,
                                                     @RequestParam(defaultValue = "10") int size) {
        Long userId = (Long) auth.getPrincipal();
        return Result.ok(tripService.listByBlindUser(userId, page, size));
    }

    /**
     * 可接任务列表（志愿者）
     */
    @GetMapping("/available")
    public Result<PageResult<TripResponse>> available(Authentication auth,
                                                       @RequestParam(defaultValue = "1") int page,
                                                       @RequestParam(defaultValue = "10") int size) {
        SecurityUtils.requireRole(auth, "VOLUNTEER");
        return Result.ok(tripService.listAvailable(page, size));
    }

    /**
     * 志愿者自己的任务列表（进行中优先）
     */
    @GetMapping("/volunteer/mine")
    public Result<PageResult<TripResponse>> volunteerMine(Authentication auth,
                                                          @RequestParam(defaultValue = "1") int page,
                                                          @RequestParam(defaultValue = "20") int size) {
        SecurityUtils.requireRole(auth, "VOLUNTEER");
        Long volunteerId = SecurityUtils.currentUserId(auth);
        return Result.ok(tripService.listByVolunteer(volunteerId, page, size));
    }

    /**
     * 进行中的任务列表（管理员）
     */
    @GetMapping("/active")
    public Result<PageResult<TripResponse>> active(Authentication auth,
                                                    @RequestParam(defaultValue = "1") int page,
                                                    @RequestParam(defaultValue = "10") int size) {
        SecurityUtils.requireRole(auth, "ADMIN");
        return Result.ok(tripService.listActive(page, size));
    }

    /**
     * 任务详情
     */
    @GetMapping("/{tripId}")
    public Result<TripResponse> detail(Authentication auth, @PathVariable Long tripId) {
        Long userId = SecurityUtils.currentUserId(auth);
        return Result.ok(tripService.getDetail(userId, tripId));
    }

    /**
     * 更新任务状态
     */
    @PutMapping("/{tripId}/status")
    public Result<TripResponse> updateStatus(Authentication auth, @PathVariable Long tripId,
                                              @Valid @RequestBody TripStatusUpdateRequest request) {
        Long userId = SecurityUtils.currentUserId(auth);
        return Result.ok(tripService.updateStatus(userId, tripId, request));
    }

    /**
     * 志愿者接单
     */
    @PostMapping("/{tripId}/accept")
    public Result<TripResponse> accept(Authentication auth, @PathVariable Long tripId) {
        Long volunteerId = (Long) auth.getPrincipal();
        return Result.ok(tripService.acceptTrip(tripId, volunteerId));
    }

    /**
     * 志愿者门口汇合（到达段完成，开始办事）
     */
    @PostMapping("/{tripId}/meet")
    public Result<TripResponse> meet(Authentication auth, @PathVariable Long tripId) {
        SecurityUtils.requireRole(auth, "VOLUNTEER", "ADMIN");
        Long userId = SecurityUtils.currentUserId(auth);
        return Result.ok(tripService.confirmMeetup(userId, tripId));
    }

    /**
     * 触发紧急求助（仅盲人本人）
     */
    @PostMapping("/{tripId}/sos")
    public Result<TripResponse> triggerSos(Authentication auth, @PathVariable Long tripId,
                                           @RequestBody(required = false) SosRequest request) {
        Long userId = (Long) auth.getPrincipal();
        return Result.ok(tripService.triggerSos(tripId, userId, request));
    }

    /**
     * 更新四段进度
     */
    @PutMapping("/{tripId}/segments/{segmentType}")
    public Result<Void> updateSegment(Authentication auth, @PathVariable Long tripId,
                                       @PathVariable String segmentType,
                                       @RequestParam int progress) {
        Long userId = SecurityUtils.currentUserId(auth);
        tripService.updateSegment(userId, tripId, segmentType, progress);
        return Result.ok();
    }

    /**
     * 行程轨迹回放（盲人本人 / 绑定亲友 / 该行程志愿者 / 管理员）
     */
    @GetMapping("/{tripId}/track")
    public Result<TripTrackResponse> tripTrack(Authentication auth, @PathVariable Long tripId) {
        Long userId = (Long) auth.getPrincipal();
        return Result.ok(locationService.getTripTrack(userId, tripId));
    }
}
