package com.blindtravel.assist.module.agent.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Agent 调用日志
 * 每次调用 Claude API 都记录，用于调试 Prompt 和监控成本
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("agent_call_logs")
public class AgentCallLog {

    @TableId(type = IdType.AUTO)
    private Long id;

    /** 使用的模板 ID */
    private Long templateId;

    /** VOICE_ASSISTANT / EXCEPTION_HANDLER / SECURITY_MONITOR / DISPATCH */
    private String agentType;

    /** 调用时的模板版本号 */
    private Integer promptVersion;

    /** 触发用户 ID */
    private Long userId;

    /** 关联类型: TRIP / SOS / TEST */
    private String relatedType;

    /** 关联 ID */
    private Long relatedId;

    /** 用户输入（拼接后的完整 prompt） */
    private String inputText;

    /** Agent 返回的完整输出 */
    private String outputText;

    /** 实际使用的 temperature */
    private Double temperature;

    /** 最大 token 数设置 */
    private Integer maxTokens;

    /** 实际消耗 token 数 */
    private Integer actualTokens;

    /** 响应延迟（毫秒） */
    private Integer latencyMs;

    /** SUCCESS / ERROR / TIMEOUT */
    private String callStatus;

    /** 错误信息 */
    private String errorMsg;

    /** 用户反馈: LIKE / DISLIKE */
    private String feedback;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;
}
