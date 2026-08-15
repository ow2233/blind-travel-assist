package com.blindtravel.assist.infrastructure.llm;

/**
 * 大模型供应商抽象接口。
 * 目前实现：
 * - ClaudeLlmProvider：Anthropic Messages API（/v1/messages）
 * - DeepSeekLlmProvider：OpenAI 兼容 API（/chat/completions）
 * 新增厂商只需实现本接口，并在 LlmProviderConfig 注册。
 */
public interface LlmProvider {

    /** 供应商标识：claude / deepseek */
    String name();

    /** 是否已配置 API Key（未配置时 Agent 返回友好提示，不发起调用） */
    boolean isConfigured();

    /**
     * 调用模型生成回复文本。
     *
     * @param systemPrompt 系统提示词
     * @param userMessage  用户输入
     * @param temperature  温度
     * @param maxTokens    最大输出 token
     * @return 模型回复文本（解析失败返回空串）
     */
    String generate(String systemPrompt, String userMessage, double temperature, int maxTokens);
}
