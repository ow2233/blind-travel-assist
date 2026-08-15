package com.blindtravel.assist.module.agent.controller;

import com.blindtravel.assist.common.Result;
import com.blindtravel.assist.module.agent.dto.ErrandPrepCheckRequest;
import com.blindtravel.assist.module.agent.dto.ErrandPrepRequest;
import com.blindtravel.assist.module.agent.dto.ErrandPrepResponse;
import com.blindtravel.assist.module.agent.dto.ErrandPrepSaveRequest;
import com.blindtravel.assist.module.agent.service.ErrandPrepService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/**
 * 办事准备接口。
 * 生成/落库：盲人向导。查询：盲人/亲友/志愿者。勾选：接单志愿者。
 */
@RestController
@RequestMapping("/api/v1/agent/errand-prep")
@RequiredArgsConstructor
public class ErrandPrepController {

    private final ErrandPrepService errandPrepService;

    /** 生成办事准备清单（纯生成，不落库，语音向导播报用） */
    @PostMapping
    public Result<ErrandPrepResponse> generate(Authentication auth, @Valid @RequestBody ErrandPrepRequest request) {
        Long userId = (Long) auth.getPrincipal();
        return Result.ok(errandPrepService.generate(userId, request));
    }

    /** 落库 + 通知亲友（建单成功后，把已生成清单挂到 trip 上） */
    @PostMapping("/save")
    public Result<Void> save(@Valid @RequestBody ErrandPrepSaveRequest request) {
        errandPrepService.save(request);
        return Result.ok();
    }

    /** 查询某次出行的办事准备清单（盲人/亲友/志愿者可看） */
    @GetMapping("/trip/{tripId}")
    public Result<ErrandPrepResponse> getByTrip(Authentication auth, @PathVariable Long tripId) {
        Long userId = (Long) auth.getPrincipal();
        return Result.ok(errandPrepService.getByTrip(userId, tripId));
    }

    /** 现场勾选已核验材料（接单志愿者 / 可改该行程的人） */
    @PutMapping("/trip/{tripId}/checks")
    public Result<ErrandPrepResponse> updateChecks(Authentication auth, @PathVariable Long tripId,
                                                   @Valid @RequestBody ErrandPrepCheckRequest request) {
        Long userId = (Long) auth.getPrincipal();
        return Result.ok(errandPrepService.updateChecks(userId, tripId, request.getCheckedItems()));
    }
}
