package com.blindtravel.assist.module.agent.service;

import com.blindtravel.assist.common.util.CoordinateUtil;
import com.blindtravel.assist.module.agent.dto.*;
import com.blindtravel.assist.module.map.AmapService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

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

    /** 从「梧州市中医院」里抠城市，用于限制搜索城市，避免被 IP 误判成邻市 */
    private static final Pattern CITY_IN_NAME = Pattern.compile(
            "(北京|天津|上海|重庆|[\u4e00-\u9fa5]{2,7}(?:市|县|盟|自治州|地区))");

    private final AgentService agentService;
    private final AmapService amapService;
    private final ObjectMapper objectMapper;

    /**
     * 提取目的地候选。异常时返回空 candidates（keyword 回落为原文），不抛错打断语音流。
     * 新鲜定位：周边 + 本市。无可靠定位：按请求方 IP 城市搜，绝不拿旧坐标周边搜。
     */
    public DestExtractResponse extract(Long userId, DestExtractRequest req, String clientIp) {
        String raw = req.getInputText() == null ? "" : req.getInputText().trim();
        String keyword = normalizeKeyword(raw);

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
                if (StringUtils.hasText(k) && !isWeakerGeneric(keyword, k)) {
                    keyword = k;
                } else if (StringUtils.hasText(k) && isWeakerGeneric(keyword, k)) {
                    log.info("忽略过宽关键词 llm={} 保留 original={}", k, keyword);
                }
            }
        } catch (Exception e) {
            log.warn("目的地提取 LLM 解析失败，回落原文: {}", e.getMessage());
        }

        boolean nearby = hasNearbyIntent(raw, keyword);
        boolean hasPos = req.getLng() != null && req.getLat() != null;
        AmapService.GeoCity ipHint = amapService.cityHintFromIp(clientIp);
        AmapService.GeoCity gpsHint = hasPos ? amapService.cityHintFromWgs84(req.getLng(), req.getLat()) : null;
        String ipCity = ipHint == null ? null : ipHint.bestCity();
        String gpsCity = gpsHint == null ? null : gpsHint.bestCity();
        String namedCity = firstNonBlank(extractNamedCity(keyword), extractNamedCity(normalizeKeyword(raw)));
        // 邻市 IP（梧州常被判成玉林）不能否决 GPS；跨省才视为上次目的地缓存
        boolean gpsTrusted = hasPos && (ipHint == null
                || sameCity(gpsCity, ipCity)
                || sameCity(gpsHint == null ? null : gpsHint.province(), ipHint.province()));
        if (hasPos && !gpsTrusted) {
            log.info("丢弃跨省不可信定位 gpsCity={} ipCity={} lng={} lat={}",
                    gpsCity, ipCity, req.getLng(), req.getLat());
        }
        Double lng = gpsTrusted ? req.getLng() : null;
        Double lat = gpsTrusted ? req.getLat() : null;
        String mode = nearby && namedCity == null ? "nearby" : "specific";
        log.info("目的地提取 clientIp={} keyword={} namedCity={} nearby={} gpsTrusted={} gpsCity={} ipCity={}",
                clientIp, keyword, namedCity, nearby, gpsTrusted, gpsCity, ipCity);

        List<DestCandidate> candidates = new ArrayList<>();
        try {
            List<Map<String, Object>> pois = searchPois(keyword, nearby, lng, lat, ipCity, gpsCity, namedCity);
            for (Map<String, Object> p : pois) {
                Object poiLng = p.get("lng");
                Object poiLat = p.get("lat");
                if (poiLng == null || poiLat == null) continue;
                candidates.add(DestCandidate.builder()
                        .name((String) p.getOrDefault("name", ""))
                        .address((String) p.getOrDefault("address", ""))
                        .adname((String) p.getOrDefault("adname", ""))
                        .lng(((Number) poiLng).doubleValue())
                        .lat(((Number) poiLat).doubleValue())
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
     * 话里带了城市（梧州市中医院）：只在该市搜，不被运营商 IP 截胡到玉林。
     * 「附近医院」：同省可信 GPS 才周边搜；否则本市文本搜。
     * 无定位、也没说城市：才用 IP 城市。
     */
    private List<Map<String, Object>> searchPois(String keyword, boolean nearby, Double lng, Double lat,
                                                 String ipCity, String gpsCity, String namedCity) {
        boolean hasPos = lng != null && lat != null;
        log.info("POI 搜索 keyword={} namedCity={} nearby={} hasPos={} gpsCity={} ipCity={} lng={} lat={}",
                keyword, namedCity, nearby, hasPos, gpsCity, ipCity, lng, lat);

        if (StringUtils.hasText(namedCity)) {
            List<Map<String, Object>> pois = filterByNamedCity(amapService.poiSearch(keyword, namedCity), namedCity);
            if (pois.isEmpty()) {
                log.info("指定城市无精确命中，全国搜再按城市过滤 namedCity={} keyword={}", namedCity, keyword);
                pois = filterByNamedCity(amapService.poiSearch(keyword), namedCity);
            }
            return pois;
        }

        String city = hasPos && StringUtils.hasText(gpsCity) ? gpsCity
                : StringUtils.hasText(ipCity) ? ipCity : null;

        if (nearby && hasPos) {
            List<Map<String, Object>> around = amapService.poiAround(lng, lat, keyword, 2000);
            if (around.isEmpty()) {
                around = amapService.poiAround(lng, lat, keyword, 5000);
            }
            if (around.isEmpty()) {
                around = amapService.poiAround(lng, lat, keyword, 15000);
            }
            if (!around.isEmpty()) {
                return around;
            }
            log.info("周边无结果，改在城市内搜索 city={} keyword={}", city, keyword);
        }

        if (StringUtils.hasText(city)) {
            List<Map<String, Object>> pois = amapService.poiSearch(keyword, city);
            if (!pois.isEmpty()) {
                if (hasPos) {
                    sortByDistance(pois, lng, lat);
                }
                return pois;
            }
        }

        log.info("本市无结果，按名称搜索 keyword={}", keyword);
        List<Map<String, Object>> nationwide = amapService.poiSearch(keyword);
        if (hasPos && !nationwide.isEmpty()) {
            sortByDistance(nationwide, lng, lat);
        }
        return nationwide;
    }

    private List<Map<String, Object>> filterByNamedCity(List<Map<String, Object>> pois, String namedCity) {
        if (pois == null || pois.isEmpty() || !StringUtils.hasText(namedCity)) {
            return pois == null ? List.of() : pois;
        }
        String n = normalizeCityName(namedCity);
        List<Map<String, Object>> hit = new ArrayList<>();
        for (Map<String, Object> p : pois) {
            String blob = String.valueOf(p.getOrDefault("name", ""))
                    + p.getOrDefault("address", "")
                    + p.getOrDefault("adname", "");
            if (blob.contains(namedCity) || (StringUtils.hasText(n) && blob.contains(n))) {
                hit.add(p);
            }
        }
        return hit;
    }

    private static String extractNamedCity(String text) {
        if (!StringUtils.hasText(text)) {
            return null;
        }
        Matcher m = CITY_IN_NAME.matcher(text);
        String last = null;
        while (m.find()) {
            last = m.group(1);
        }
        return last;
    }

    private static String firstNonBlank(String a, String b) {
        if (StringUtils.hasText(a)) {
            return a;
        }
        return StringUtils.hasText(b) ? b : null;
    }

    private void sortByDistance(List<Map<String, Object>> pois, double userLngWgs, double userLatWgs) {
        double[] gcj = CoordinateUtil.wgs84ToGcj02(userLngWgs, userLatWgs);
        pois.sort(Comparator.comparingDouble(p -> meters(
                gcj[0], gcj[1],
                ((Number) p.get("lng")).doubleValue(),
                ((Number) p.get("lat")).doubleValue())));
    }

    private static double meters(double lng1, double lat1, double lng2, double lat2) {
        double toRad = Math.PI / 180;
        double dLat = (lat2 - lat1) * toRad;
        double dLng = (lng2 - lng1) * toRad;
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad)
                * Math.sin(dLng / 2) * Math.sin(dLng / 2);
        return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(a)));
    }

    private static boolean sameCity(String a, String b) {
        if (!StringUtils.hasText(a) || !StringUtils.hasText(b)) {
            return false;
        }
        String na = normalizeCityName(a);
        String nb = normalizeCityName(b);
        if (na.isEmpty() || nb.isEmpty()) {
            return false;
        }
        return na.equals(nb) || na.contains(nb) || nb.contains(na);
    }

    private static String normalizeCityName(String city) {
        return city.replace("特别行政区", "")
                .replace("自治区", "")
                .replace("省", "")
                .replace("市", "")
                .replace("地区", "")
                .replace("盟", "")
                .trim();
    }

    /** 去掉「去/到」等口语前缀，避免整句拿去全国搜 */
    private String normalizeKeyword(String raw) {
        if (raw == null) {
            return "";
        }
        String k = raw.trim();
        k = k.replaceFirst("^(请)?(帮我)?(带我)?(我想|我要)?(去|到|前往)+", "");
        k = k.replaceFirst("[吧呀啊呢]+$", "");
        k = k.replaceFirst("[。．.!?！？、]+$", "");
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

    /** LLM 把「人民医院」收成「医院」时丢掉，否则会按类型做周边搜、结果钉在旧坐标附近 */
    private boolean isWeakerGeneric(String original, String llmKeyword) {
        if (!StringUtils.hasText(original) || !StringUtils.hasText(llmKeyword)) {
            return false;
        }
        if (!original.contains(llmKeyword) || original.length() <= llmKeyword.length()) {
            return false;
        }
        String origCity = extractNamedCity(original);
        String llmCity = extractNamedCity(llmKeyword);
        if (origCity != null && (llmCity == null || !sameCity(origCity, llmCity))) {
            return true;
        }
        if (!TYPE_WORDS.contains(llmKeyword) && INSTITUTION_WORDS.stream().noneMatch(llmKeyword::equals)) {
            return false;
        }
        return true;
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
            // 只有整句就是「医院」才算附近意图；「人民医院」要按专名搜
            String normalizedRaw = normalizeKeyword(raw);
            return keyword.equals(normalizedRaw);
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
