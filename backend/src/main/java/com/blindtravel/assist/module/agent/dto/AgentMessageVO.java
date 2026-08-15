package com.blindtravel.assist.module.agent.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Agent 会话消息视图对象
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AgentMessageVO {

    private Long id;

    /** USER / ASSISTANT */
    private String role;

    /** 消息文本 */
    private String content;

    private LocalDateTime createdAt;
}
