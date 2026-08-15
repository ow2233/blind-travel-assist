package com.blindtravel.assist.module.volunteer.controller;

import com.blindtravel.assist.common.PageResult;
import com.blindtravel.assist.common.Result;
import com.blindtravel.assist.module.volunteer.dto.VolunteerProfileResponse;
import com.blindtravel.assist.module.volunteer.service.VolunteerService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/**
 * 志愿者接口
 */
@RestController
@RequestMapping("/api/v1/volunteers")
@RequiredArgsConstructor
public class VolunteerController {

    private final VolunteerService volunteerService;

    /**
     * 获取志愿者资料
     */
    @GetMapping("/{userId}")
    public Result<VolunteerProfileResponse> getDetail(@PathVariable Long userId) {
        return Result.ok(volunteerService.getDetail(userId));
    }
}
