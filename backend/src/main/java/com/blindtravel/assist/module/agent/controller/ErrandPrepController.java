package com.blindtravel.assist.module.agent.controller;

import com.blindtravel.assist.common.Result;
import com.blindtravel.assist.module.agent.dto.ErrandPrepRequest;
import com.blindtravel.assist.module.agent.dto.ErrandPrepResponse;
import com.blindtravel.assist.module.agent.dto.ErrandPrepSaveRequest;
import com.blindtravel.assist.module.agent.service.ErrandPrepService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/**
 * 盲人端「办事准备」接口（BLIND 可访问）。
 * 语音向导在确认办事目的后，生成携带清单 + 大致流程，出发前播报/展示，并通知亲友。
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

    /** 查询某次出行的办事准备清单 */
    @GetMapping("/trip/{tripId}")
    public Result<ErrandPrepResponse> getByTrip(@PathVariable Long tripId) {
        return Result.ok(errandPrepService.getByTrip(tripId));
    }
}
