package com.blindtravel.assist.module.agent.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Agent 会话消息（一轮对话 = 一条 USER + 一条 ASSISTANT）
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("agent_messages")
public class AgentMessage {

    @TableId(type = IdType.AUTO)
    private Long id;

    /** 所属会话 */
    private Long sessionId;

    /** USER / ASSISTANT */
    private String role;

    /** 消息文本 */
    private String content;

    /** 调试回溯：对应一次 Agent 调用日志 */
    private Long callLogId;

    private LocalDateTime createdAt;
}
