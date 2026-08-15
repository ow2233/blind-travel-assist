package com.blindtravel.assist.module.agent.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Agent 会话视图对象
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AgentSessionVO {

    private Long sessionId;

    private String sessionNo;

    /** OPEN / CLOSED */
    private String status;

    private Long tripId;

    private LocalDateTime lastActiveAt;
}
