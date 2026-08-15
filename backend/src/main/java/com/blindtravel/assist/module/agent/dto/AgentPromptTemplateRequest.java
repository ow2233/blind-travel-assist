package com.blindtravel.assist.module.agent.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

/**
 * 创建/更新 Prompt 模板请求
 */
@Data
public class AgentPromptTemplateRequest {

    @NotBlank(message = "Agent类型不能为空")
    private String agentType;

    @NotBlank(message = "模板名称不能为空")
    private String name;

    @NotBlank(message = "系统提示词不能为空")
    private String systemPrompt;

    @NotNull(message = "温度参数不能为空")
    private Double temperature;

    @NotNull(message = "最大token数不能为空")
    private Integer maxTokens;

    /** JSON 格式的输出约束 */
    private String outputConstraints;

    private String remark;
}
