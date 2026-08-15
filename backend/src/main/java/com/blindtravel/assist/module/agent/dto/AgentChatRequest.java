package com.blindtravel.assist.module.agent.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 盲人端 Agent 对话请求
 */
@Data
public class AgentChatRequest {

    /** 会话 ID；为空则自动新建会话 */
    private Long sessionId;

    /** 用户输入文本 */
    @NotBlank(message = "输入内容不能为空")
    private String inputText;

    /** 关联类型: TRIP / SOS / TEST */
    private String relatedType;

    /** 关联 ID */
    private Long relatedId;
}
