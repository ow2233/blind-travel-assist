package com.blindtravel.assist.module.family.controller;

import com.blindtravel.assist.common.PageResult;
import com.blindtravel.assist.common.Result;
import com.blindtravel.assist.infrastructure.security.SecurityUtils;
import com.blindtravel.assist.module.family.dto.BindRequest;
import com.blindtravel.assist.module.family.dto.FamilyBindingVO;
import com.blindtravel.assist.module.family.dto.IncomingBindingVO;
import com.blindtravel.assist.module.family.service.FamilyBindingService;
import com.blindtravel.assist.module.trip.dto.TripResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/**
 * 亲友模式接口。绑定需盲人确认后才可查看行程/位置。
 */
@RestController
@RequestMapping("/api/v1/family")
@RequiredArgsConstructor
public class FamilyController {

    private final FamilyBindingService familyBindingService;

    /**
     * 亲友发起绑定
     */
    @PostMapping("/bindings")
    public Result<FamilyBindingVO> bind(Authentication auth, @Valid @RequestBody BindRequest request) {
        SecurityUtils.requireRole(auth, "FAMILY");
        Long userId = SecurityUtils.currentUserId(auth);
        return Result.ok(familyBindingService.bind(userId, request));
    }

    /**
     * 亲友已发起/已生效的绑定列表
     */
    @GetMapping("/bindings")
    public Result<List<FamilyBindingVO>> listBindings(Authentication auth) {
        SecurityUtils.requireRole(auth, "FAMILY");
        Long userId = SecurityUtils.currentUserId(auth);
        return Result.ok(familyBindingService.listBindings(userId));
    }

    /**
     * 解除绑定
     */
    @DeleteMapping("/bindings/{blindUserId}")
    public Result<Void> unbind(Authentication auth, @PathVariable Long blindUserId) {
        SecurityUtils.requireRole(auth, "FAMILY");
        Long userId = SecurityUtils.currentUserId(auth);
        familyBindingService.unbind(userId, blindUserId);
        return Result.ok();
    }

    /**
     * 盲人：待确认的亲友申请
     */
    @GetMapping("/incoming")
    public Result<List<IncomingBindingVO>> incoming(Authentication auth) {
        SecurityUtils.requireRole(auth, "BLIND");
        Long userId = SecurityUtils.currentUserId(auth);
        return Result.ok(familyBindingService.listIncoming(userId));
    }

    /**
     * 盲人：同意绑定
     */
    @PutMapping("/incoming/{id}/confirm")
    public Result<Void> confirm(Authentication auth, @PathVariable Long id) {
        SecurityUtils.requireRole(auth, "BLIND");
        Long userId = SecurityUtils.currentUserId(auth);
        familyBindingService.confirm(userId, id);
        return Result.ok();
    }

    /**
     * 盲人：拒绝绑定
     */
    @PutMapping("/incoming/{id}/reject")
    public Result<Void> reject(Authentication auth, @PathVariable Long id) {
        SecurityUtils.requireRole(auth, "BLIND");
        Long userId = SecurityUtils.currentUserId(auth);
        familyBindingService.reject(userId, id);
        return Result.ok();
    }

    /**
     * 查看某盲人的行程列表（仅已确认绑定）
     */
    @GetMapping("/blind/{blindUserId}/trips")
    public Result<PageResult<TripResponse>> listBlindTrips(Authentication auth, @PathVariable Long blindUserId,
                                                           @RequestParam(defaultValue = "1") int page,
                                                           @RequestParam(defaultValue = "10") int size) {
        SecurityUtils.requireRole(auth, "FAMILY");
        Long userId = SecurityUtils.currentUserId(auth);
        return Result.ok(familyBindingService.listBlindTrips(userId, blindUserId, page, size));
    }
}
