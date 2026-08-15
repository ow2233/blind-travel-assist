package com.blindtravel.assist.module.appversion.controller;

import com.blindtravel.assist.common.PageResult;
import com.blindtravel.assist.common.Result;
import com.blindtravel.assist.module.appversion.dto.AppVersionRequest;
import com.blindtravel.assist.module.appversion.entity.AppVersion;
import com.blindtravel.assist.module.appversion.service.AppVersionService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/**
 * 版本管理（管理端，需要 ADMIN 角色）。
 * 发布新版本 → 编辑 → 激活（同一时刻仅一个 active 生效给 App）。
 */
@RestController
@RequestMapping("/api/v1/admin/app-versions")
@RequiredArgsConstructor
public class AdminAppVersionController {

    private final AppVersionService appVersionService;

    @GetMapping
    public Result<PageResult<AppVersion>> list(@RequestParam(defaultValue = "1") int page,
                                               @RequestParam(defaultValue = "20") int size) {
        return Result.ok(appVersionService.list(page, size));
    }

    @PostMapping
    public Result<AppVersion> create(@Valid @RequestBody AppVersionRequest request) {
        return Result.ok(appVersionService.create(request));
    }

    @PutMapping("/{id}")
    public Result<AppVersion> update(@PathVariable Long id, @Valid @RequestBody AppVersionRequest request) {
        return Result.ok(appVersionService.update(id, request));
    }

    @PutMapping("/{id}/status")
    public Result<Void> setStatus(@PathVariable Long id, @RequestParam int status) {
        appVersionService.setStatus(id, status);
        return Result.ok();
    }
}
