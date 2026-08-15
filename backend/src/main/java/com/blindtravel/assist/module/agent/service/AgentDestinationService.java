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
     * 有定位时一律先周边、再本市，避免「人民医院」命中外地同名。
     */
    public DestExtractResponse extract(Long userId, DestExtractRequest req) {
        String raw = req.getInputText() == null ? "" : req.getInputText().trim();
        String keyword = normalizeKeyword(raw);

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
                String k = normalizeKeyword(node.path("keyword").asText(""));
                if (StringUtils.hasText(k)) {
                    keyword = k;
                }
            }
        } catch (Exception e) {
            log.warn("目的地提取 LLM 解析失败，回落原文: {}", e.getMessage());
        }

        boolean nearby = hasNearbyIntent(raw, keyword);
        boolean hasPos = req.getLng() != null && req.getLat() != null;
        String mode = nearby || (hasPos && !looksCityQualified(keyword)) ? "nearby" : "specific";

        List<DestCandidate> candidates = new ArrayList<>();
        try {
            List<Map<String, Object>> pois = searchPois(keyword, nearby, req.getLng(), req.getLat());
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

    /**
     * 有定位：周边 2/5/15km → 本市文字搜索；附近意图或未写城市名时不再全国搜。
     * 无定位且不是附近意图：才全国搜（「北京协和医院」）。
     */
    private List<Map<String, Object>> searchPois(String keyword, boolean nearby, Double lng, Double lat) {
        boolean hasPos = lng != null && lat != null;
        log.info("POI 搜索 keyword={} nearby={} hasPos={} lng={} lat={}", keyword, nearby, hasPos, lng, lat);
        List<Map<String, Object>> pois = new ArrayList<>();
        if (hasPos) {
            pois = amapService.poiAround(lng, lat, keyword, 2000);
            if (pois.isEmpty()) {
                pois = amapService.poiAround(lng, lat, keyword, 5000);
            }
            if (pois.isEmpty()) {
                pois = amapService.poiAround(lng, lat, keyword, 15000);
            }
            if (pois.isEmpty()) {
                String city = amapService.cityFromWgs84(lng, lat);
                if (StringUtils.hasText(city)) {
                    log.info("周边无结果，改在城市内搜索 city={} keyword={}", city, keyword);
                    pois = amapService.poiSearch(keyword, city);
                }
            }
            if (pois.isEmpty() && !nearby && looksCityQualified(keyword)) {
                log.info("本市无结果，外地具体地名全国搜 keyword={}", keyword);
                pois = amapService.poiSearch(keyword);
            }
            return pois;
        }
        if (nearby) {
            log.warn("附近搜索无定位，跳过全国兜底 keyword={}", keyword);
            return pois;
        }
        return amapService.poiSearch(keyword);
    }

    /** 去掉「去/到」等口语前缀，避免整句拿去全国搜 */
    private String normalizeKeyword(String raw) {
        if (raw == null) {
            return "";
        }
        String k = raw.trim();
        k = k.replaceFirst("^(请)?(帮我)?(带我)?(我想|我要)?(去|到|前往)+", "");
        k = k.replaceFirst("[吧呀啊呢]+$", "");
        return k.trim();
    }

    /** 关键词已带省市县，更像外地具体地名，本市搜空后才允许全国搜 */
    private boolean looksCityQualified(String keyword) {
        if (keyword == null || keyword.isEmpty()) {
            return false;
        }
        return keyword.contains("省") || keyword.contains("市") || keyword.contains("县")
                || keyword.contains("自治区") || keyword.contains("盟");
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
