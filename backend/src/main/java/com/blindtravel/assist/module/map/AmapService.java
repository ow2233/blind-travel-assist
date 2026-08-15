package com.blindtravel.assist.module.map;

import com.blindtravel.assist.common.exception.BusinessException;
import com.blindtravel.assist.common.util.CoordinateUtil;
import com.blindtravel.assist.module.place.repository.PlaceMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.client.RestClient;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 高德 Web服务 API 代理。Key 只放服务端，App 不接触。
 * - 路线规划：v5 direction walking/driving（输入 WGS-84，内部转 GCJ-02）
 * - 逆地理：v5 geocode/regeo
 * - placeId 场景：后端解析场所几何坐标（DB 存 WGS-84，转 GCJ-02）
 * 预留 provider 抽象，未来可切腾讯/百度。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AmapService {

    private final AmapProperties props;
    private final PlaceMapper placeMapper;
    private final ObjectMapper objectMapper = new ObjectMapper();

    private RestClient client() {
        return RestClient.builder().baseUrl(props.getRestHost()).build();
    }

    /**
     * 路线规划。
     *
     * @param mode      walking / driving
     * @param originLng 起点经度（WGS-84）
     * @param originLat 起点纬度（WGS-84）
     * @param destLng   终点经度（WGS-84，与 placeId 二选一）
     * @param destLat   终点纬度（WGS-84）
     * @param placeId   常用场所 id（优先于 destLng/destLat）
     */
    public Map<String, Object> route(String mode, Double originLng, Double originLat,
                                     Double destLng, Double destLat, Long placeId) {
        if (!StringUtils.hasText(props.getWebKey())) {
            throw new BusinessException("未配置高德 Web服务 Key，导航暂不可用（见 Key 申请指南）");
        }
        if (originLng == null || originLat == null) {
            throw new BusinessException("缺少起点坐标");
        }
        if (placeId != null) {
            Map<String, Object> loc = placeMapper.selectLocation(placeId);
            if (loc == null || loc.get("lng") == null) {
                throw new BusinessException("该常用目的地缺少坐标，无法导航");
            }
            destLng = ((Number) loc.get("lng")).doubleValue();
            destLat = ((Number) loc.get("lat")).doubleValue();
        }
        if (destLng == null || destLat == null) {
            throw new BusinessException("缺少终点坐标");
        }
        String modeResolved = mode;
        if (!"walking".equals(modeResolved) && !"driving".equals(modeResolved)) {
            modeResolved = "walking";
        }
        final String apiMode = modeResolved;

        // 统一 WGS-84 → GCJ-02 后调高德（最容易翻车点，集中处理）
        double[] originGcj = CoordinateUtil.wgs84ToGcj02(originLng, originLat);
        double[] destGcj = CoordinateUtil.wgs84ToGcj02(destLng, destLat);
        String origin = originGcj[0] + "," + originGcj[1];
        String destination = destGcj[0] + "," + destGcj[1];

        try {
            String resp = client().get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/v5/direction/" + apiMode)
                            .queryParam("origin", origin)
                            .queryParam("destination", destination)
                            .queryParam("key", props.getWebKey())
                            .queryParam("show_fields", "cost,steps")
                            .build())
                    .retrieve()
                    .body(String.class);
            JsonNode node = objectMapper.readTree(resp);
            if (!"1".equals(node.path("status").asText(""))) {
                throw new BusinessException(node.path("info").asText("路线规划失败"));
            }
            JsonNode paths = node.path("route").path("paths");
            if (!paths.isArray() || paths.isEmpty()) {
                throw new BusinessException("没有找到合适的路线");
            }
            JsonNode first = paths.get(0);
            long distance = first.path("distance").asLong(0);
            long duration = first.path("duration").asLong(0);
            JsonNode stepsNode = first.path("steps");
            List<Map<String, Object>> steps = new ArrayList<>();
            if (stepsNode.isArray()) {
                for (JsonNode s : stepsNode) {
                    Map<String, Object> step = new LinkedHashMap<>();
                    step.put("instruction", s.path("instruction").asText(""));
                    step.put("action", s.path("action").asText(""));
                    step.put("distance", s.path("distance").asLong(0));
                    step.put("polyline", s.path("polyline").asText(""));
                    steps.add(step);
                }
            }
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("distance", distance);
            result.put("duration", duration);
            result.put("steps", steps);
            return result;
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("高德路线规划失败 mode={}", apiMode, e);
            throw new BusinessException("路线规划服务异常，请稍后重试");
        }
    }

    /** 逆地理编码：坐标 → 地址描述（输入 WGS-84，内部转 GCJ-02） */
    public Map<String, Object> regeo(Double lng, Double lat) {
        if (!StringUtils.hasText(props.getWebKey())) {
            throw new BusinessException("未配置高德 Web服务 Key");
        }
        if (lng == null || lat == null) {
            throw new BusinessException("缺少坐标");
        }
        double[] gcj = CoordinateUtil.wgs84ToGcj02(lng, lat);
        String location = gcj[0] + "," + gcj[1];
        try {
            String resp = client().get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/v3/geocode/regeo") // v5 regeo 需控制台单独开通（RESOURCE_UNAVAILABLE），v3 免开通
                            .queryParam("location", location)
                            .queryParam("key", props.getWebKey())
                            .queryParam("extensions", "base")
                            .build())
                    .retrieve()
                    .body(String.class);
            JsonNode node = objectMapper.readTree(resp);
            if (!"1".equals(node.path("status").asText(""))) {
                throw new BusinessException(node.path("info").asText("逆地理编码失败"));
            }
            String address = node.path("regeocode").path("formatted_address").asText("");
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("address", address);
            return result;
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("高德逆地理编码失败 location={}", location, e);
            throw new BusinessException("逆地理编码服务异常，请稍后重试");
        }
    }

    /**
     * POI 关键词搜索（高德 /v3/place/text）。
     * 返回 GCJ-02 坐标 + 名称/地址候选，供语音向导「目的地确认」用。
     * city 为空时不限城市（具体地名如「梧州市人民医院」）；有城市时限制在该市（附近搜索兜底）。
     */
    public List<Map<String, Object>> poiSearch(String keyword) {
        return poiSearch(keyword, null);
    }

    public List<Map<String, Object>> poiSearch(String keyword, String city) {
        if (!StringUtils.hasText(props.getWebKey())) {
            throw new BusinessException("未配置高德 Web服务 Key，地点搜索暂不可用（见 Key 申请指南）");
        }
        if (!StringUtils.hasText(keyword)) {
            throw new BusinessException("缺少搜索关键词");
        }
        try {
            final String cityBound = StringUtils.hasText(city) ? city : null;
            String resp = client().get()
                    .uri(uriBuilder -> {
                        uriBuilder
                                .path("/v3/place/text")
                                .queryParam("key", props.getWebKey())
                                .queryParam("keywords", keyword)
                                .queryParam("offset", "6")
                                .queryParam("page", "1");
                        if (cityBound != null) {
                            uriBuilder.queryParam("city", cityBound).queryParam("citylimit", "true");
                        } else {
                            uriBuilder.queryParam("citylimit", "false");
                        }
                        return uriBuilder.build();
                    })
                    .retrieve()
                    .body(String.class);
            JsonNode node = objectMapper.readTree(resp);
            if (!"1".equals(node.path("status").asText(""))) {
                throw new BusinessException(node.path("info").asText("地点搜索失败"));
            }
            JsonNode pois = node.path("pois");
            List<Map<String, Object>> result = new ArrayList<>();
            if (pois.isArray()) {
                for (JsonNode p : pois) {
                    String loc = p.path("location").asText("");
                    if (!loc.contains(",")) continue;
                    String[] ll = loc.split(",");
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("name", p.path("name").asText(""));
                    item.put("address", p.path("address").asText(""));
                    item.put("adname", p.path("adname").asText(""));
                    item.put("lng", Double.parseDouble(ll[0]));
                    item.put("lat", Double.parseDouble(ll[1]));
                    result.add(item);
                }
            }
            return result;
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("高德地点搜索失败 keyword={}", keyword, e);
            throw new BusinessException("地点搜索服务异常，请稍后重试");
        }
    }

    /**
     * POI 周边搜索（高德 /v3/place/around）。
     * 输入用户当前位置（WGS-84，内部转 GCJ-02）+ 类型词，按距离排序返回周边候选。
     * 用于语音向导「附近的银行/医院」等模糊搜索。
     */
    public List<Map<String, Object>> poiAround(Double lng, Double lat, String keyword, int radius) {
        if (!StringUtils.hasText(props.getWebKey())) {
            throw new BusinessException("未配置高德 Web服务 Key，地点搜索暂不可用（见 Key 申请指南）");
        }
        if (lng == null || lat == null) {
            throw new BusinessException("缺少定位坐标");
        }
        if (!StringUtils.hasText(keyword)) {
            throw new BusinessException("缺少搜索关键词");
        }
        double[] gcj = CoordinateUtil.wgs84ToGcj02(lng, lat);
        String location = gcj[0] + "," + gcj[1];
        try {
            String resp = client().get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/v3/place/around")
                            .queryParam("key", props.getWebKey())
                            .queryParam("location", location)
                            .queryParam("keywords", keyword)
                            .queryParam("radius", String.valueOf(radius))
                            .queryParam("sortrule", "distance")
                            .queryParam("offset", "6")
                            .queryParam("page", "1")
                            .build())
                    .retrieve()
                    .body(String.class);
            JsonNode node = objectMapper.readTree(resp);
            if (!"1".equals(node.path("status").asText(""))) {
                throw new BusinessException(node.path("info").asText("周边地点搜索失败"));
            }
            JsonNode pois = node.path("pois");
            List<Map<String, Object>> result = new ArrayList<>();
            if (pois.isArray()) {
                for (JsonNode p : pois) {
                    String loc = p.path("location").asText("");
                    if (!loc.contains(",")) continue;
                    String[] ll = loc.split(",");
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("name", p.path("name").asText(""));
                    item.put("address", p.path("address").asText(""));
                    item.put("adname", p.path("adname").asText(""));
                    item.put("lng", Double.parseDouble(ll[0]));
                    item.put("lat", Double.parseDouble(ll[1]));
                    result.add(item);
                }
            }
            return result;
        } catch (BusinessException e) {
            throw e;
        } catch (Exception e) {
            log.error("高德周边搜索失败 keyword={} location={}", keyword, location, e);
            throw new BusinessException("周边地点搜索服务异常，请稍后重试");
        }
    }

    /**
     * 估算到达用时（分钟）。输入均为 GCJ-02 坐标（高德系）。
     * - TAXI → 驾车；WALK → 步行；BUS/SUBWAY → 公交路线（城市名从起点 regeo 推导）
     * 任何失败返回 null（不阻塞建单，仅影响 ETA 展示/超时提醒）。
     */
    public Long estimateMinutes(String transportType, double oLng, double oLat, double dLng, double dLat) {
        String apiMode = switch (transportType) {
            case "TAXI" -> "driving";
            case "WALK" -> "walking";
            default -> null; // BUS / SUBWAY 走公交
        };
        try {
            if (apiMode != null) {
                long sec = durationFromDirection(apiMode, oLng, oLat, dLng, dLat);
                return sec <= 0 ? null : (sec + 59) / 60;
            }
            String city = cityOf(oLng, oLat);
            if (!StringUtils.hasText(city)) return null;
            long sec = durationFromTransit(oLng, oLat, dLng, dLat, city);
            return sec <= 0 ? null : (sec + 59) / 60;
        } catch (Exception e) {
            log.warn("ETA 估算失败 transportType={}", transportType, e);
            return null;
        }
    }

    /** 方向接口用时（秒）——坐标已为 GCJ-02，不再转换 */
    private long durationFromDirection(String apiMode, double oLng, double oLat, double dLng, double dLat) throws Exception {
        String origin = oLng + "," + oLat;
        String destination = dLng + "," + dLat;
        String resp = client().get()
                .uri(uriBuilder -> uriBuilder
                        .path("/v5/direction/" + apiMode)
                        .queryParam("origin", origin)
                        .queryParam("destination", destination)
                        .queryParam("key", props.getWebKey())
                        .build())
                .retrieve()
                .body(String.class);
        JsonNode node = objectMapper.readTree(resp);
        if (!"1".equals(node.path("status").asText(""))) return -1;
        JsonNode paths = node.path("route").path("paths");
        if (!paths.isArray() || paths.isEmpty()) return -1;
        return paths.get(0).path("duration").asLong(-1);
    }

    /** 公交路线用时（秒）——坐标已为 GCJ-02 */
    private long durationFromTransit(double oLng, double oLat, double dLng, double dLat, String city) throws Exception {
        String origin = oLng + "," + oLat;
        String destination = dLng + "," + dLat;
        String resp = client().get()
                .uri(uriBuilder -> uriBuilder
                        .path("/v5/direction/transit")
                        .queryParam("origin", origin)
                        .queryParam("destination", destination)
                        .queryParam("city", city)
                        .queryParam("cityd", city)
                        .queryParam("key", props.getWebKey())
                        .build())
                .retrieve()
                .body(String.class);
        JsonNode node = objectMapper.readTree(resp);
        if (!"1".equals(node.path("status").asText(""))) return -1;
        JsonNode transits = node.path("route").path("transits");
        if (!transits.isArray() || transits.isEmpty()) return -1;
        return transits.get(0).path("duration").asLong(-1);
    }

    /** 从逆地理结果取城市名（直辖市 city 为空，回落 province） */
    private String cityOf(double lng, double lat) throws Exception {
        GeoCity hint = cityHintOf(lng, lat);
        return hint == null ? null : hint.bestCity();
    }

    private GeoCity cityHintOf(double lng, double lat) throws Exception {
        String location = lng + "," + lat;
        String resp = client().get()
                .uri(uriBuilder -> uriBuilder
                        .path("/v3/geocode/regeo")
                        .queryParam("location", location)
                        .queryParam("key", props.getWebKey())
                        .queryParam("extensions", "base")
                        .build())
                .retrieve()
                .body(String.class);
        JsonNode node = objectMapper.readTree(resp);
        if (!"1".equals(node.path("status").asText(""))) {
            return null;
        }
        JsonNode comp = node.path("regeocode").path("addressComponent");
        String city = amapText(comp.path("city"));
        String province = amapText(comp.path("province"));
        if (!StringUtils.hasText(city)) {
            city = province;
        }
        if (!StringUtils.hasText(city) && !StringUtils.hasText(province)) {
            return null;
        }
        return new GeoCity(StringUtils.hasText(city) ? city : null,
                StringUtils.hasText(province) ? province : null);
    }

    /** 用户 WGS-84 坐标 → 所在城市名（内部转 GCJ-02 再逆地理） */
    public String cityFromWgs84(Double lng, Double lat) {
        GeoCity hint = cityHintFromWgs84(lng, lat);
        return hint == null ? null : hint.bestCity();
    }

    public GeoCity cityHintFromWgs84(Double lng, Double lat) {
        if (lng == null || lat == null) {
            return null;
        }
        try {
            double[] gcj = CoordinateUtil.wgs84ToGcj02(lng, lat);
            return cityHintOf(gcj[0], gcj[1]);
        } catch (Exception e) {
            log.warn("逆地理取城市失败 lng={} lat={}", lng, lat, e);
            return null;
        }
    }

    /**
     * 按客户端公网 IP 取城市（高德 /v3/ip）。
     * 无可靠 GPS 时用来限制本市搜索。运营商 IP 常把邻市判错，不能用来否决 GPS。
     */
    public String cityFromIp(String ip) {
        GeoCity hint = cityHintFromIp(ip);
        return hint == null ? null : hint.bestCity();
    }

    public GeoCity cityHintFromIp(String ip) {
        if (!StringUtils.hasText(props.getWebKey()) || !StringUtils.hasText(ip)) {
            return null;
        }
        String trimmed = ip.trim();
        final String queryIp = trimmed.startsWith("::ffff:") ? trimmed.substring(7) : trimmed;
        if (queryIp.startsWith("127.") || queryIp.startsWith("10.") || queryIp.startsWith("192.168.")
                || "https://example.net/id/garnet".equals(queryIp) || "::1".equals(queryIp)
                || isPrivate172(queryIp)) {
            return null;
        }
        try {
            String resp = client().get()
                    .uri(uriBuilder -> uriBuilder
                            .path("/v3/ip")
                            .queryParam("key", props.getWebKey())
                            .queryParam("ip", queryIp)
                            .build())
                    .retrieve()
                    .body(String.class);
            JsonNode node = objectMapper.readTree(resp);
            if (!"1".equals(node.path("status").asText(""))) {
                return null;
            }
            String city = amapText(node.path("city"));
            String province = amapText(node.path("province"));
            if (!StringUtils.hasText(city)) {
                city = province;
            }
            if (!StringUtils.hasText(city) && !StringUtils.hasText(province)) {
                return null;
            }
            return new GeoCity(StringUtils.hasText(city) ? city : null,
                    StringUtils.hasText(province) ? province : null);
        } catch (Exception e) {
            log.warn("IP 城市解析失败 ip={}", queryIp, e);
            return null;
        }
    }

    public record GeoCity(String city, String province) {
        public String bestCity() {
            return StringUtils.hasText(city) ? city : province;
        }
    }

    /** 高德偶发把空字段写成 [] */
    private static String amapText(JsonNode node) {
        if (node == null || node.isMissingNode() || node.isNull() || node.isArray()) {
            return "";
        }
        return node.asText("").trim();
    }

    private static boolean isPrivate172(String ip) {
        if (ip == null || !ip.startsWith("172.")) {
            return false;
        }
        String[] parts = ip.split("\\.");
        if (parts.length < 2) {
            return false;
        }
        try {
            int second = Integer.parseInt(parts[1]);
            return second >= 16 && second <= 31;
        } catch (NumberFormatException e) {
            return false;
        }
    }
}
