package com.blindtravel.assist.module.asr;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * 语音识别（ASR）配置。
 * 当前实现百度短语音识别；讯飞等厂商留接口位（AsrProvider 抽象）。
 */
@Data
@Component
@ConfigurationProperties(prefix = "asr")
public class AsrProperties {

    /** 当前厂商：baidu（默认）/ xunfei（预留） */
    private String provider = "baidu";

    private Baidu baidu = new Baidu();

    @Data
    public static class Baidu {
        private String appId = "";
        private String apiKey = "";
        private String secretKey = "";
    }
}
