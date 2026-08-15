package com.blindtravel.assist.module.appversion.controller;

import com.blindtravel.assist.common.Result;
import com.blindtravel.assist.module.appversion.entity.AppVersion;
import com.blindtravel.assist.module.appversion.service.AppVersionService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * App 版本接口（公开，无需登录）：
 * - GET /api/v1/app/version  当前发布版本，App 启动时检查
 */
@RestController
@RequestMapping("/api/v1/app")
@RequiredArgsConstructor
public class AppVersionController {

    private final AppVersionService appVersionService;

    @GetMapping("/version")
    public Result<AppVersion> version() {
        return Result.ok(appVersionService.getActiveVersion());
    }
}
