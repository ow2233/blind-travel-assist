package com.blindtravel.assist.module.agent.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Agent 调用响应
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AgentCallResponse {

    /** 调用日志 ID */
    private Long logId;

    /** Agent 返回的文本 */
    private String outputText;

    /** 实际消耗 token */
    private Integer actualTokens;

    /** 响应延迟（毫秒） */
    private Integer latencyMs;

    /** 调用状态 */
    private String callStatus;
}
