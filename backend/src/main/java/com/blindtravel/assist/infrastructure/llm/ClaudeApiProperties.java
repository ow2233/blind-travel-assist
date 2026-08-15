package com.blindtravel.assist.infrastructure.llm;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Claude API 配置
 */
@Data
@Component
@ConfigurationProperties(prefix = "claude.api")
public class ClaudeApiProperties {

    /** API Key */
    private String key = "";

    /** API 地址 */
    private String url = "https://api.anthropic.com/v1/messages";

    /** Anthropic API 版本 */
    private String version = "2023-06-01";

    /** 默认模型 */
    private String model = "claude-sonnet-5";

    /** 连接超时（毫秒） */
    private int connectTimeout = 10000;

    /** 读取超时（毫秒） */
    private int readTimeout = 30000;
}
