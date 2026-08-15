package com.blindtravel.assist.module.location.controller;

import com.blindtravel.assist.common.Result;
import com.blindtravel.assist.module.location.dto.ReportLocationRequest;
import com.blindtravel.assist.module.location.service.LocationService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * 实时位置接口。
 * - POST /api/v1/location/report  盲人端上报
 * - GET  /api/v1/location/blind/{blindUserId}  亲友端拉取（绑定校验）
 */
@RestController
@RequestMapping("/api/v1/location")
@RequiredArgsConstructor
public class LocationController {

    private final LocationService locationService;

    @PostMapping("/report")
    public Result<Void> report(@RequestBody ReportLocationRequest request) {
        Long userId = (Long) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        locationService.report(userId, request);
        return Result.ok(null);
    }

    @GetMapping("/blind/{blindUserId}")
    public Result<Map<String, Object>> latestBlind(@PathVariable Long blindUserId) {
        Long userId = (Long) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return Result.ok(locationService.latestBlindLocation(userId, blindUserId));
    }
}
