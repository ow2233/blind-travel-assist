package com.blindtravel.assist.infrastructure.llm;

import lombok.extern.slf4j.Slf4j;
import org.springframework.http.client.ClientHttpRequestFactory;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.util.List;
import java.util.Map;

/**
 * DeepSeek 实现：OpenAI 兼容 Chat Completions API（/chat/completions）。
 * Authorization: Bearer <key>，system 作为 messages 里的 {role:"system"}，
 * 响应 choices[0].message.content。
 */
@Slf4j
public class DeepSeekLlmProvider implements LlmProvider {

    private final DeepSeekApiProperties props;
    private final RestClient client;

    public DeepSeekLlmProvider(DeepSeekApiProperties props) {
        this.props = props;
        this.client = RestClient.builder()
                .baseUrl(props.getUrl())
                .defaultHeader("Authorization", "Bearer " + props.getKey())
                .defaultHeader("Content-Type", "application/json")
                .requestFactory(requestFactory())
                .build();
    }

    private ClientHttpRequestFactory requestFactory() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(props.getConnectTimeout());
        factory.setReadTimeout(props.getReadTimeout());
        return factory;
    }

    @Override
    public String name() {
        return "deepseek";
    }

    @Override
    public boolean isConfigured() {
        return StringUtils.hasText(props.getKey());
    }

    @Override
    @SuppressWarnings("unchecked")
    public String generate(String systemPrompt, String userMessage, double temperature, int maxTokens) {
        Map<String, Object> requestBody = Map.of(
                "model", props.getModel(),
                "max_tokens", maxTokens,
                "temperature", temperature,
                "messages", List.of(
                        Map.of("role", "system", "content", systemPrompt),
                        Map.of("role", "user", "content", userMessage)
                )
        );

        Map<String, Object> response = client.post()
                .body(requestBody)
                .retrieve()
                .body(Map.class);

        if (response == null) return "";

        // choices: [{message: {role, content}, finish_reason, ...}]
        List<Map<String, Object>> choices = (List<Map<String, Object>>) response.get("choices");
        if (choices == null || choices.isEmpty()) return "";

        Map<String, Object> message = (Map<String, Object>) choices.get(0).get("message");
        if (message == null) return "";

        Object content = message.get("content");
        return content == null ? "" : content.toString();
    }
}
