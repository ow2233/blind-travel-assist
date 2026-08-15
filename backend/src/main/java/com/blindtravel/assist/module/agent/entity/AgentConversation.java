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
 * Agent 多轮会话（语音出行管家等）
 * 一个用户可有多个会话，同一时间通常只保持一个 OPEN；空闲超时自动关旧开新。
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("agent_conversations")
public class AgentConversation {

    @TableId(type = IdType.AUTO)
    private Long id;

    /** 会话归属用户（盲人） */
    private Long userId;

    /** 会话编号，如 AC202608061200000123 */
    private String sessionNo;

    /** VOICE_ASSISTANT / EXCEPTION_HANDLER / ... */
    private String agentType;

    /** 可关联一次出行（可为空） */
    private Long tripId;

    /** OPEN / CLOSED */
    private String status;

    /** 最近一次交互时间（空闲超时判断） */
    private LocalDateTime lastActiveAt;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}
