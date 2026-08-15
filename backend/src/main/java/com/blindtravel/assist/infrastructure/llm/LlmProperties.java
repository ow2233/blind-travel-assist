package com.blindtravel.assist.infrastructure.llm;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * 大模型供应商选择。llm.provider=claude|deepseek，默认 deepseek。
 * 环境变量 LLM_PROVIDER 可覆盖。
 */
@Data
@Component
@ConfigurationProperties(prefix = "llm")
public class LlmProperties {

    private String provider = "deepseek";
}
