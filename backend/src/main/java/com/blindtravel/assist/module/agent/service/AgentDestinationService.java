package com.blindtravel.assist.module.agent.service;

import com.blindtravel.assist.module.agent.dto.*;
import com.blindtravel.assist.module.map.AmapService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 语音向导「目的地提取」服务。
 * 设计：App 驱动向导流程，LLM 只做「目的地填空」（槽位提取），不做开放理解。
 * 1. 调 VOICE_ASSISTANT Agent 从 ASR 文本抠出地点关键词（LLM 不可用/解析失败 → 回落原文）
 * 2. 用关键词调高德 POI 搜索，返回候选供语音确认
 * 3. 候选坐标 GCJ-02，可直接用于深链跳转与建单 ETA
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AgentDestinationService {

    /** 模糊意图方位词：命中即判定为「周边搜索」 */
    private static final String[] NEARBY_WORDS = {"附近", "旁边", "周边", "最近的", "哪里有", "就近"};

    /** 通用 POI 类型词表（短、易作具体地名后缀，如「河南省第一医院」）：精确匹配才判周边搜索 */
    private static final Set<String> TYPE_WORDS = Set.of(
            "银行", "医院", "药店", "超市", "商场", "学校", "饭店", "餐馆", "餐厅",
            "邮局", "车站", "地铁站", "公交站", "菜市场", "加油站", "公园");

    /** 政府办事机构（办理点）：精确或带前缀（「广州市出入境管理局」）都判周边，找最近那家 */
    private static final Set<String> INSTITUTION_WORDS = Set.of(
            "派出所", "出入境管理局", "出入境", "车管所", "公证处", "公安局", "税务局",
            "社保局", "医保局", "公积金中心", "政务服务中心", "政务大厅", "办事大厅",
            "民政局", "市民中心", "工商局", "办证大厅", "办证中心", "户政大厅", "行政服务中心");

    private final AgentService agentService;
    private final AmapService amapService;
    private final ObjectMapper objectMapper;

    /**
     * 提取目的地候选。异常时返回空 candidates（keyword 回落为原文），不抛错打断语音流。
     * 附近意图（带方位词 / 关键词为常见类型词）：优先按用户位置周边搜索（2km→5km→文字搜索级联）。
     */
    public DestExtractResponse extract(Long userId, DestExtractRequest req) {
        String raw = req.getInputText() == null ? "" : req.getInputText().trim();
        String keyword = raw;

        // 1. LLM 槽位提取（best effort）
        try {
            AgentCallRequest callReq = new AgentCallRequest();
            callReq.setAgentType("VOICE_ASSISTANT");
            callReq.setInputText(raw);
            callReq.setRelatedType("DEST_EXTRACT");
            AgentCallResponse resp = agentService.callAgent(callReq, userId);
            if ("SUCCESS".equals(resp.getCallStatus())) {
                String text = resp.getOutputText() == null ? "" : resp.getOutputText().trim();
                JsonNode node = objectMapper.readTree(text);
                String k = node.path("keyword").asText("").trim();
                if (StringUtils.hasText(k)) {
                    keyword = k;
                }
            }
        } catch (Exception e) {
            log.warn("目的地提取 LLM 解析失败，回落原文: {}", e.getMessage());
        }

        // 2. 判定附近搜索意图：方位词命中 或 关键词为常见类型词
        boolean nearby = hasNearbyIntent(raw, keyword);
        String mode = nearby ? "nearby" : "specific";

        List<DestCandidate> candidates = new ArrayList<>();
        try {
            List<Map<String, Object>> pois;
            if (nearby) {
                Double lng = req.getLng();
                Double lat = req.getLat();
                pois = new ArrayList<>();
                if (lng != null && lat != null) {
                    // 有定位：周边搜索 2km → 5km 级联
                    pois = amapService.poiAround(lng, lat, keyword, 2000);
                    if (pois.isEmpty()) {
                        pois = amapService.poiAround(lng, lat, keyword, 5000);
                    }
                }
                // 无定位 / 周边无结果 → 文字搜索兜底
                if (pois.isEmpty()) {
                    pois = amapService.poiSearch(keyword);
                }
            } else {
                pois = amapService.poiSearch(keyword);
            }
            for (Map<String, Object> p : pois) {
                Object lng = p.get("lng");
                Object lat = p.get("lat");
                if (lng == null || lat == null) continue;
                candidates.add(DestCandidate.builder()
                        .name((String) p.getOrDefault("name", ""))
                        .address((String) p.getOrDefault("address", ""))
                        .adname((String) p.getOrDefault("adname", ""))
                        .lng(((Number) lng).doubleValue())
                        .lat(((Number) lat).doubleValue())
                        .build());
            }
        } catch (Exception e) {
            log.warn("POI 搜索失败 keyword={} mode={}", keyword, mode, e);
        }

        return DestExtractResponse.builder()
                .keyword(keyword)
                .mode(mode)
                .candidates(candidates)
                .build();
    }

    /** 附近意图判定：方位词命中（强信号）/ 通用类型词精确命中 / 办事机构名（精确或带省市前缀）命中 */
    private boolean hasNearbyIntent(String raw, String keyword) {
        for (String w : NEARBY_WORDS) {
            if (raw.contains(w)) {
                return true;
            }
        }
        if (keyword == null || keyword.isEmpty()) {
            return false;
        }
        if (TYPE_WORDS.contains(keyword)) {
            return true;
        }
        for (String w : INSTITUTION_WORDS) {
            // 机构名允许带前缀（如「广州市出入境管理局」），精确或 contains 命中即判周边
            if (keyword.equals(w) || keyword.contains(w)) {
                return true;
            }
        }
        return false;
    }
}
