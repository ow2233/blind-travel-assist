package com.blindtravel.assist.module.agent.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.Map;

/**
 * Agent 调用日志 DTO（给管理端展示用）
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AgentCallLogResponse {

    private Long id;
    private String agentType;
    private Integer promptVersion;
    private String templateName;
    private Long userId;
    private String userName;
    private String relatedType;
    private Long relatedId;
    private String inputText;
    private String outputText;
    private Double temperature;
    private Integer maxTokens;
    private Integer actualTokens;
    private Integer latencyMs;
    private String callStatus;
    private String errorMsg;
    private String feedback;
    private LocalDateTime createdAt;
}
