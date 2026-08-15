package com.blindtravel.assist.module.appversion.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.blindtravel.assist.common.PageResult;
import com.blindtravel.assist.common.exception.BusinessException;
import com.blindtravel.assist.module.appversion.dto.AppVersionRequest;
import com.blindtravel.assist.module.appversion.entity.AppVersion;
import com.blindtravel.assist.module.appversion.repository.AppVersionMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Set;

/**
 * App 版本管理：App 端拉取当前发布版本；管理端发布/编辑/激活。
 */
@Service
@RequiredArgsConstructor
public class AppVersionService {

    private static final Set<String> VALID_TYPES = Set.of("optional", "required", "maintenance");

    private final AppVersionMapper appVersionMapper;

    /**
     * 当前生效的发布版本（App 启动检查用）。同一时刻仅一个 active，按 id 取最新兜底。
     */
    public AppVersion getActiveVersion() {
        return appVersionMapper.selectOne(
                new LambdaQueryWrapper<AppVersion>()
                        .eq(AppVersion::getStatus, "active")
                        .orderByDesc(AppVersion::getId)
                        .last("LIMIT 1"));
    }

    public PageResult<AppVersion> list(int page, int size) {
        LambdaQueryWrapper<AppVersion> qw = new LambdaQueryWrapper<>();
        qw.orderByDesc(AppVersion::getId);
        Page<AppVersion> pg = appVersionMapper.selectPage(new Page<>(page, size), qw);
        return PageResult.of(pg.getTotal(), page, size, pg.getRecords());
    }

    /**
     * 发布新版本（默认 inactive，由管理员显式激活）。
     */
    public AppVersion create(AppVersionRequest req) {
        AppVersion v = AppVersion.builder()
                .version(req.getVersion().trim())
                .updateType(normalizeType(req.getUpdateType()))
                .minVersion(blankToNull(req.getMinVersion()))
                .releaseNotes(req.getReleaseNotes())
                .downloadUrl(req.getDownloadUrl())
                .status("inactive")
                .build();
        appVersionMapper.insert(v);
        return v;
    }

    public AppVersion update(Long id, AppVersionRequest req) {
        AppVersion existing = appVersionMapper.selectById(id);
        if (existing == null) throw new BusinessException("版本记录不存在");
        existing.setVersion(req.getVersion().trim());
        existing.setUpdateType(normalizeType(req.getUpdateType()));
        existing.setMinVersion(blankToNull(req.getMinVersion()));
        existing.setReleaseNotes(req.getReleaseNotes());
        existing.setDownloadUrl(req.getDownloadUrl());
        existing.setUpdatedAt(LocalDateTime.now());
        appVersionMapper.updateById(existing);
        return existing;
    }

    /**
     * 切换版本状态：status=1 激活（其它 active 全部置 inactive），0 停用。
     */
    public void setStatus(Long id, int status) {
        AppVersion v = appVersionMapper.selectById(id);
        if (v == null) throw new BusinessException("版本记录不存在");
        if (status == 1) {
            AppVersion reset = AppVersion.builder().status("inactive").updatedAt(LocalDateTime.now()).build();
            appVersionMapper.update(reset,
                    new LambdaQueryWrapper<AppVersion>().eq(AppVersion::getStatus, "active"));
        }
        v.setStatus(status == 1 ? "active" : "inactive");
        v.setUpdatedAt(LocalDateTime.now());
        appVersionMapper.updateById(v);
    }

    private String normalizeType(String type) {
        String t = type == null || type.isBlank() ? "optional" : type.trim().toLowerCase();
        if (!VALID_TYPES.contains(t)) {
            throw new BusinessException("updateType 仅支持 optional/required/maintenance");
        }
        return t;
    }

    private String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
