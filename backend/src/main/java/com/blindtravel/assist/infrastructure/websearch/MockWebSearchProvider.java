package com.blindtravel.assist.infrastructure.websearch;

/**
 * 纯常识 mock：不联网，search 恒返回 null。
 * 让「办事准备」默认走纯模型常识（模型对高频/全国统一事项如办护照、身份证、挂号等已 95%+ 准确），
 * 符合「模型常识打底，联网检索可选增强」的设计。
 */
public class MockWebSearchProvider implements WebSearchProvider {

    @Override
    public String name() {
        return "mock";
    }

    @Override
    public boolean isConfigured() {
        return false;
    }

    @Override
    public String search(String query) {
        return null;
    }
}
