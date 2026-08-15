package com.blindtravel.assist.module.agent.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * Agent Prompt 模板
 * 每个 agent_type 下可以有多个版本，同一时间只有一个 ACTIVE
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("agent_prompt_templates")
public class AgentPromptTemplate {

    @TableId(type = IdType.AUTO)
    private Long id;

    /** VOICE_ASSISTANT / EXCEPTION_HANDLER / SECURITY_MONITOR / DISPATCH */
    private String agentType;

    /** 版本号，同 agent_type 下递增 */
    private Integer version;

    /** 人类可读名称 */
    private String name;

    /** 系统提示词全文 */
    private String systemPrompt;

    /** 温度参数 0.0 ~ 1.0 */
    private Double temperature;

    /** 最大输出 token 数 */
    private Integer maxTokens;

    /** 输出约束 JSON: {"max_chars":80, "forbidden_phrases":[...], "require_json":true} */
    private String outputConstraints;

    /** DRAFT / ACTIVE / DEPRECATED */
    private String status;

    private String remark;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updatedAt;

    @TableLogic
    private Boolean deleted;
}
