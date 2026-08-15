package com.blindtravel.assist.infrastructure.llm;

import lombok.extern.slf4j.Slf4j;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

/**
 * Claude 实现：Anthropic Messages API（/v1/messages）。
 * 请求头 x-api-key + anthropic-version，请求体含顶层 system 字段，
 * 响应 content 数组取 type=="text" 的 text。
 */
@Slf4j
public class ClaudeLlmProvider implements LlmProvider {

    private final ClaudeApiProperties props;
    private final RestClient claudeRestClient;

    public ClaudeLlmProvider(ClaudeApiProperties props, RestClient claudeRestClient) {
        this.props = props;
        this.claudeRestClient = claudeRestClient;
    }

    @Override
    public String name() {
        return "claude";
    }

    @Override
    public boolean isConfigured() {
        return org.springframework.util.StringUtils.hasText(props.getKey());
    }

    @Override
    @SuppressWarnings("unchecked")
    public String generate(String systemPrompt, String userMessage, double temperature, int maxTokens) {
        Map<String, Object> requestBody = Map.of(
                "model", props.getModel(),
                "max_tokens", maxTokens,
                "temperature", temperature,
                "system", systemPrompt,
                "messages", List.of(
                        Map.of("role", "user", "content", userMessage)
                )
        );

        Map<String, Object> response = claudeRestClient.post()
                .body(requestBody)
                .retrieve()
                .body(Map.class);

        if (response == null) return "";

        // content 是一个数组: [{type: "text", text: "..."}]
        List<Map<String, Object>> content = (List<Map<String, Object>>) response.get("content");
        if (content == null || content.isEmpty()) return "";

        StringBuilder sb = new StringBuilder();
        for (Map<String, Object> block : content) {
            if ("text".equals(block.get("type")) && block.get("text") != null) {
                sb.append(block.get("text"));
            }
        }
        return sb.toString();
    }
}
