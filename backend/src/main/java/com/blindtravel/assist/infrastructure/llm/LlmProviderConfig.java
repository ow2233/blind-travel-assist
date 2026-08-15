package com.blindtravel.assist.infrastructure.llm;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestClient;

/**
 * LLM 供应商工厂：按 llm.provider（环境变量 LLM_PROVIDER）选择实现。
 * - deepseek（默认）
 * - claude
 * 切换只需改配置，业务代码（AgentService）只依赖 LlmProvider 接口。
 */
@Slf4j
@Configuration
public class LlmProviderConfig {

    @Bean
    public LlmProvider llmProvider(LlmProperties llmProps,
                                   ClaudeApiProperties claudeProps,
                                   RestClient claudeRestClient,
                                   DeepSeekApiProperties deepseekProps) {
        String provider = llmProps.getProvider() == null ? "" : llmProps.getProvider().trim().toLowerCase();
        if ("claude".equals(provider)) {
            log.info("LLM 供应商: claude (model={})", claudeProps.getModel());
            return new ClaudeLlmProvider(claudeProps, claudeRestClient);
        }
        log.info("LLM 供应商: deepseek (model={})", deepseekProps.getModel());
        return new DeepSeekLlmProvider(deepseekProps);
    }
}
