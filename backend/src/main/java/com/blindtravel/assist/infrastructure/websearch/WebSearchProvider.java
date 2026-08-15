package com.blindtravel.assist.infrastructure.websearch;

/**
 * 联网检索供应商抽象接口。
 * 用于「办事准备」场景：后端先检索官方办事规定，再注入 LLM Prompt（RAG），
 * 解决「模型常识覆盖不到」的地域差异 / 政策时效 / 冷门事项三类长尾。
 *
 * 实现：
 * - MockWebSearchProvider：默认，不联网（纯模型常识）
 * 预留口：接入 bocha / openserp 时实现本接口，并在 WebSearchProviderConfig 注册。
 */
public interface WebSearchProvider {

    /** 供应商标识：mock / bocha / openserp */
    String name();

    /** 是否已配置（未配置时不联网，纯模型常识兜底） */
    boolean isConfigured();

    /**
     * 联网检索，返回检索结果文本（用于注入 LLM Prompt）。
     * 不可用 / 无结果时返回 null，调用方回退纯模型常识。
     */
    String search(String query);
}
