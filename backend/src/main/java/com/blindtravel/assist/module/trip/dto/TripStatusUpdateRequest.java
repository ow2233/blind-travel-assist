package com.blindtravel.assist.module.trip.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 状态流转请求
 */
@Data
public class TripStatusUpdateRequest {

    @NotBlank(message = "状态不能为空")
    private String status;

    private String cancelReason;
}
