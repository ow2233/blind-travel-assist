package com.blindtravel.assist.module.agent.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * Agent 调用请求
 */
@Data
public class AgentCallRequest {

    /** 指定使用的 agent 类型，如 VOICE_ASSISTANT */
    @NotBlank(message = "Agent类型不能为空")
    private String agentType;

    /** 用户输入文本 */
    @NotBlank(message = "输入文本不能为空")
    private String inputText;

    /** 关联类型: TRIP / SOS / TEST */
    private String relatedType;

    /** 关联 ID */
    private Long relatedId;

    /** 如需覆盖默认 temperature，在此指定 */
    private Double temperatureOverride;

    /** 如需覆盖默认 max_tokens，在此指定 */
    private Integer maxTokensOverride;

    /** 多轮对话的历史上下文（可选） */
    private String conversationContext;
}
