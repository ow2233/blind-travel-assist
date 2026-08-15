package com.blindtravel.assist.infrastructure.websearch;

import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * 联网检索供应商工厂：按 websearch.provider 选择实现。
 * - mock（默认）：不联网，纯模型常识
 * 预留口：接入 bocha / openserp 时，实现对应 Provider 类并在下方 case 返回。
 */
@Slf4j
@Configuration
public class WebSearchProviderConfig {

    @Bean
    public WebSearchProvider webSearchProvider(WebSearchProperties props) {
        String provider = props.getProvider() == null ? "" : props.getProvider().trim().toLowerCase();
        switch (provider) {
            case "bocha":
                // 预留口：接入博查。实现 BochaWebSearchProvider 后替换下行。
                // return new BochaWebSearchProvider(props.getBocha());
                log.warn("websearch.provider=bocha 尚未实现，回退 mock（纯常识）");
                return new MockWebSearchProvider();
            case "openserp":
                // 预留口：接入 OpenSERP。实现 OpenSerpWebSearchProvider 后替换下行。
                // return new OpenSerpWebSearchProvider(props.getOpenserp());
                log.warn("websearch.provider=openserp 尚未实现，回退 mock（纯常识）");
                return new MockWebSearchProvider();
            default:
                log.info("联网检索供应商: mock（纯模型常识，不联网）");
                return new MockWebSearchProvider();
        }
    }
}
