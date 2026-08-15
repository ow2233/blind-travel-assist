package com.blindtravel.assist.infrastructure.llm;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * DeepSeek API 配置（OpenAI 兼容格式）。
 * 密钥走环境变量注入（DEEPSEEK_API_KEY），绝不写入代码/配置库。
 */
@Data
@Component
@ConfigurationProperties(prefix = "deepseek.api")
public class DeepSeekApiProperties {

    /** API Key，必填，环境变量 DEEPSEEK_API_KEY */
    private String key = "";

    /** Chat Completions 接口地址 */
    private String url = "https://api.deepseek.com/chat/completions";

    /** 模型：deepseek-chat（V3） / deepseek-reasoner（R1） */
    private String model = "deepseek-chat";

    private int connectTimeout = 10000;

    private int readTimeout = 30000;
}
