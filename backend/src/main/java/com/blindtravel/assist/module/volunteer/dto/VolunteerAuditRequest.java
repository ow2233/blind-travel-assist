package com.blindtravel.assist.module.volunteer.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 志愿者审核请求
 */
@Data
public class VolunteerAuditRequest {

    @NotBlank(message = "审核结果不能为空")
    private String status;  // APPROVED / REJECTED

    private String remark;
}
