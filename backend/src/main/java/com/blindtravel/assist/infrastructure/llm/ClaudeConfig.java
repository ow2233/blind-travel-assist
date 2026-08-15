package com.blindtravel.assist.infrastructure.llm;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.ClientHttpRequestFactory;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/**
 * Claude API RestClient 配置
 */
@Configuration
public class ClaudeConfig {

    private final ClaudeApiProperties props;

    public ClaudeConfig(ClaudeApiProperties props) {
        this.props = props;
    }

    @Bean
    public RestClient claudeRestClient() {
        return RestClient.builder()
                .baseUrl(props.getUrl())
                .defaultHeader("x-api-key", props.getKey())
                .defaultHeader("anthropic-version", props.getVersion())
                .defaultHeader("Content-Type", "application/json")
                .requestFactory(clientHttpRequestFactory())
                .build();
    }

    private ClientHttpRequestFactory clientHttpRequestFactory() {
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(props.getConnectTimeout());
        factory.setReadTimeout(props.getReadTimeout());
        return factory;
    }
}
