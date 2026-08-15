package com.blindtravel.assist.module.map;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * 高德地图配置。
 * - web-key：Web服务 API（后端代理调用路线/逆地理，Key 不出客户端）
 * - js-key / security-js-code：JS API 2.0 用于亲友端 WebView 地图（随页面下发）
 * 预留 provider 字段，未来可换腾讯/百度地图。
 */
@Data
@Component
@ConfigurationProperties(prefix = "amap")
public class AmapProperties {

    /** 地图厂商：amap（默认）/ tencent（预留） */
    private String provider = "amap";

    private String webKey = "";
    private String jsKey = "";
    private String securityJsCode = "";

    /** Web服务 API 域名（默认官方，测试环境可覆盖） */
    private String restHost = "https://restapi.amap.com";
}
