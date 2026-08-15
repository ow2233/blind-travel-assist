package com.blindtravel.assist.module.map.controller;

import com.blindtravel.assist.common.Result;
import com.blindtravel.assist.module.map.AmapProperties;
import com.blindtravel.assist.module.map.AmapService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * 地图代理：App 传坐标，后端调高德，Key 不出客户端。
 * - GET /api/v1/map/route?mode=walking&originLng=..&originLat=..&destLng=..&destLat=..&placeId=..
 * - GET /api/v1/map/regeo?lng=..&lat=..
 * - GET /api/v1/map/search?keywords=.. → POI 关键词搜索（返回 GCJ-02 候选，语音向导目的地确认用）
 * - GET /api/v1/map/config → WebView 地图初始化所需（js-key/security-js-code）
 */
@RestController
@RequestMapping("/api/v1/map")
@RequiredArgsConstructor
public class MapController {

    private final AmapService amapService;
    private final AmapProperties amapProperties;

    @GetMapping("/route")
    public Result<Map<String, Object>> route(@RequestParam(defaultValue = "walking") String mode,
                                             @RequestParam(required = false) Double originLng,
                                             @RequestParam(required = false) Double originLat,
                                             @RequestParam(required = false) Double destLng,
                                             @RequestParam(required = false) Double destLat,
                                             @RequestParam(required = false) Long placeId) {
        return Result.ok(amapService.route(mode, originLng, originLat, destLng, destLat, placeId));
    }

    @GetMapping("/regeo")
    public Result<Map<String, Object>> regeo(@RequestParam(required = false) Double lng,
                                             @RequestParam(required = false) Double lat) {
        return Result.ok(amapService.regeo(lng, lat));
    }

    /** POI 关键词搜索（返回 GCJ-02 坐标候选，语音向导目的地确认用） */
    @GetMapping("/search")
    public Result<List<Map<String, Object>>> search(@RequestParam String keywords) {
        return Result.ok(amapService.poiSearch(keywords));
    }

    /**
     * WebView 地图初始化配置。JS Key 需随页面下发（客户端可见属预期），
     * 域名白名单留空 + securityJsCode 双重校验。
     */
    @GetMapping("/config")
    public Result<Map<String, Object>> config() {
        return Result.ok(Map.of(
                "provider", amapProperties.getProvider(),
                "jsKey", amapProperties.getJsKey(),
                "securityJsCode", amapProperties.getSecurityJsCode()
        ));
    }
}
