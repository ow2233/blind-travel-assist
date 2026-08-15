package com.blindtravel.assist.module.agent.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * 盲人端 Agent 对话响应
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AgentChatResponse {

    /** 会话 ID（前端需保存，下轮请求带回） */
    private Long sessionId;

    /** 本次助手消息 ID */
    private Long messageId;

    /** Agent 回复文本 */
    private String replyText;

    /** 调用状态 SUCCESS / ERROR / TIMEOUT */
    private String callStatus;

    /** 会话状态 OPEN / CLOSED */
    private String sessionStatus;

    /** 会话内全部消息（含本轮），供前端一次性渲染 */
    private List<AgentMessageVO> history;
}
