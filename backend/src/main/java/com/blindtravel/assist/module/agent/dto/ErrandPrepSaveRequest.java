package com.blindtravel.assist.module.agent.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.List;

/**
 * 「办事准备」落库请求：把向导阶段已生成的清单挂到出行任务上，并通知亲友。
 */
@Data
public class ErrandPrepSaveRequest {

    @NotNull(message = "出行任务 ID 不能为空")
    private Long tripId;

    private String errandType;

    private List<String> items;

    private List<String> steps;

    private String source;

    private String confidence;
}
