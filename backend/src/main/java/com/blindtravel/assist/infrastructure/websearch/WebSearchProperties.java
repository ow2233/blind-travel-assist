package com.blindtravel.assist.infrastructure.websearch;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * 联网检索配置。websearch.provider = mock（默认）| bocha | openserp。
 * 密钥走环境变量注入（BOCHA_API_KEY / OPENSERP_API_KEY），绝不写入代码/配置库。
 */
@Data
@Component
@ConfigurationProperties(prefix = "websearch")
public class WebSearchProperties {

    /** 供应商选择：mock（默认，不联网）| bocha | openserp */
    private String provider = "mock";

    /** 预留口：博查 Web Search */
    private Bocha bocha = new Bocha();

    /** 预留口：OpenSERP */
    private OpenSerp openserp = new OpenSerp();

    @Data
    public static class Bocha {
        /** API Key，环境变量 BOCHA_API_KEY */
        private String key = "";
        private String url = "https://api.bochaai.com/v1/web-search";
    }

    @Data
    public static class OpenSerp {
        /** API Key，环境变量 OPENSERP_API_KEY */
        private String key = "";
        private String url = "https://openserp.io/api/v1/search";
    }
}
