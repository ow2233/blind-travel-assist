package com.blindtravel.assist.module.agent.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blindtravel.assist.common.exception.BusinessException;
import com.blindtravel.assist.infrastructure.websearch.WebSearchProvider;
import com.blindtravel.assist.module.agent.dto.*;
import com.blindtravel.assist.module.agent.entity.ErrandPrep;
import com.blindtravel.assist.module.agent.repository.ErrandPrepMapper;
import com.blindtravel.assist.module.notification.service.NotificationService;
import com.blindtravel.assist.module.trip.entity.Trip;
import com.blindtravel.assist.module.trip.repository.TripMapper;
import com.blindtravel.assist.module.trip.service.TripService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;

/**
 * 「办事准备」服务。
 * 设计：盲人出发办事前，告诉他「要带什么 + 大致流程」，即使现场没有志愿者这条链断了也能独立完成。
 * 生成 = 可选联网检索（RAG）→ 调 ERRAND_PREP Agent（结构化 JSON）→ 解析。
 * 落库 = 挂到 trip 上 + 通知亲友提醒携带。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ErrandPrepService {

    private final AgentService agentService;
    private final WebSearchProvider webSearchProvider;
    private final ObjectMapper objectMapper;
    private final ErrandPrepMapper errandPrepMapper;
    private final TripMapper tripMapper;
    private final TripService tripService;
    private final NotificationService notificationService;

    /**
     * 生成办事准备清单（纯生成，不落库）。
     * 联网检索可选：websearch.provider 配置了真实供应商（非 mock）时先搜再喂给 LLM，失败回退纯常识。
     */
    public ErrandPrepResponse generate(Long userId, ErrandPrepRequest request) {
        String errandText = request.getInputText() == null ? "" : request.getInputText().trim();

        // 1. 联网检索（可选增强）
        String searchResult = null;
        try {
            if (webSearchProvider.isConfigured()) {
                searchResult = webSearchProvider.search(buildSearchQuery(errandText, request.getDestName()));
            }
        } catch (Exception e) {
            log.warn("联网检索失败，回退纯模型常识: {}", e.getMessage());
            searchResult = null;
        }

        // 2. 调 ERRAND_PREP Agent
        AgentCallRequest callReq = new AgentCallRequest();
        callReq.setAgentType("ERRAND_PREP");
        callReq.setInputText(buildUserMessage(errandText, request.getDestName(), searchResult));
        callReq.setRelatedType("ERRAND_PREP");
        AgentCallResponse resp = agentService.callAgent(callReq, userId);

        // 3. 解析结构化 JSON（失败回退：errandType=原文，清单为空，confidence=low）
        ErrandPrepResponse result = parseOutput(resp.getOutputText(), resp.getCallStatus(), errandText);
        // 4. 标注来源
        result.setSource(StringUtils.hasText(searchResult) ? "web" : "model");
        return result;
    }

    /**
     * 落库 + 通知亲友（向导建单后调用，把已生成的清单挂到 trip 上）。
     */
    @Transactional
    public void save(ErrandPrepSaveRequest request) {
        Trip trip = tripMapper.selectById(request.getTripId());
        if (trip == null) {
            throw new BusinessException("出行任务不存在");
        }

        ErrandPrep prep = ErrandPrep.builder()
                .tripId(request.getTripId())
                .errandType(request.getErrandType())
                .items(toJson(request.getItems()))
                .steps(toJson(request.getSteps()))
                .source(request.getSource())
                .confidence(request.getConfidence())
                .checkedItems("[]")
                .build();
        errandPrepMapper.insert(prep);

        // 通知亲友提醒携带（trip.familyUserId 在建单时已回填）
        if (trip.getFamilyUserId() != null && request.getItems() != null && !request.getItems().isEmpty()) {
            String content = "你的家人要去" + trip.getDestName() + "办理" + request.getErrandType()
                    + "，建议携带：" + String.join("、", request.getItems()) + "。请帮忙提醒。";
            notificationService.sendSystemNotification(trip.getFamilyUserId(),
                    "办事准备提醒", content, trip.getId(), "TRIP");
        }
        log.info("办事准备清单已落库: tripId={} errandType={}", request.getTripId(), request.getErrandType());
    }

    /**
     * 查询某次出行的办事准备清单（出行卡片 / 志愿者现场勾选）。
     */
    public ErrandPrepResponse getByTrip(Long userId, Long tripId) {
        tripService.requireViewable(userId, tripId);
        ErrandPrep prep = findByTrip(tripId);
        if (prep == null) {
            return null;
        }
        return toResponse(prep);
    }

    /**
     * 志愿者（或可改行程的人）勾选已核验材料。
     */
    @Transactional
    public ErrandPrepResponse updateChecks(Long userId, Long tripId, List<String> checkedItems) {
        Trip trip = tripService.requireMutable(userId, tripId);
        if (!"MATCHED".equals(trip.getStatus()) && !"IN_PROGRESS".equals(trip.getStatus())) {
            throw new BusinessException("当前状态不能勾选办事清单");
        }
        ErrandPrep prep = findByTrip(tripId);
        if (prep == null) {
            throw new BusinessException("本次出行没有办事清单");
        }
        List<String> allowed = parseList(prep.getItems());
        List<String> clean = new ArrayList<>();
        if (checkedItems != null) {
            for (String item : checkedItems) {
                if (item != null && allowed.contains(item) && !clean.contains(item)) {
                    clean.add(item);
                }
            }
        }
        prep.setCheckedItems(toJson(clean));
        errandPrepMapper.updateById(prep);
        return toResponse(prep);
    }

    private ErrandPrep findByTrip(Long tripId) {
        return errandPrepMapper.selectOne(new LambdaQueryWrapper<ErrandPrep>()
                .eq(ErrandPrep::getTripId, tripId)
                .last("LIMIT 1"));
    }

    // ============================================================
    // 私有方法
    // ============================================================

    private String buildSearchQuery(String errandText, String destName) {
        StringBuilder q = new StringBuilder(errandText);
        if (StringUtils.hasText(destName)) {
            q.append(" ").append(destName);
        }
        q.append(" 需要带什么证件 办理流程");
        return q.toString();
    }

    private String buildUserMessage(String errandText, String destName, String searchResult) {
        StringBuilder sb = new StringBuilder("用户要办的事：").append(errandText);
        if (StringUtils.hasText(destName)) {
            sb.append("\n目的地：").append(destName);
        }
        if (StringUtils.hasText(searchResult)) {
            sb.append("\n\n【联网检索结果】\n").append(searchResult);
        }
        return sb.toString();
    }

    private ErrandPrepResponse parseOutput(String outputText, String callStatus, String errandText) {
        List<String> items = new ArrayList<>();
        List<String> steps = new ArrayList<>();
        String errandType = errandText;
        String confidence = "low";
        String destKeyword = "";

        if ("SUCCESS".equals(callStatus) && StringUtils.hasText(outputText)) {
            try {
                JsonNode node = objectMapper.readTree(extractJson(outputText));
                if (node.has("errand_type") && StringUtils.hasText(node.get("errand_type").asText())) {
                    errandType = node.get("errand_type").asText().trim();
                }
                if (node.has("items") && node.get("items").isArray()) {
                    for (JsonNode n : node.get("items")) {
                        if (StringUtils.hasText(n.asText())) {
                            items.add(n.asText().trim());
                        }
                    }
                }
                if (node.has("steps") && node.get("steps").isArray()) {
                    for (JsonNode n : node.get("steps")) {
                        if (StringUtils.hasText(n.asText())) {
                            steps.add(n.asText().trim());
                        }
                    }
                }
                if (node.has("confidence") && StringUtils.hasText(node.get("confidence").asText())) {
                    confidence = node.get("confidence").asText().trim();
                }
                if (node.has("dest_keyword") && StringUtils.hasText(node.get("dest_keyword").asText())) {
                    destKeyword = node.get("dest_keyword").asText().trim();
                }
            } catch (Exception e) {
                log.warn("办事准备 JSON 解析失败，回落原文: {}", e.getMessage());
            }
        }

        return ErrandPrepResponse.builder()
                .errandType(errandType)
                .items(items)
                .steps(steps)
                .confidence(confidence)
                .destKeyword(destKeyword)
                .build();
    }

    /** 剥离 markdown 代码块等包裹，只取最外层 JSON 对象 */
    private String extractJson(String text) {
        String t = text.trim();
        int start = t.indexOf('{');
        int end = t.lastIndexOf('}');
        if (start >= 0 && end >= start) {
            return t.substring(start, end + 1);
        }
        return t;
    }

    private String toJson(List<String> list) {
        if (list == null) {
            return "[]";
        }
        try {
            return objectMapper.writeValueAsString(list);
        } catch (Exception e) {
            return "[]";
        }
    }

    private ErrandPrepResponse toResponse(ErrandPrep prep) {
        return ErrandPrepResponse.builder()
                .id(prep.getId())
                .errandType(prep.getErrandType())
                .items(parseList(prep.getItems()))
                .steps(parseList(prep.getSteps()))
                .source(prep.getSource())
                .confidence(prep.getConfidence())
                .checkedItems(parseList(prep.getCheckedItems()))
                .build();
    }

    private List<String> parseList(String json) {
        if (!StringUtils.hasText(json)) {
            return new ArrayList<>();
        }
        try {
            JsonNode node = objectMapper.readTree(json);
            List<String> result = new ArrayList<>();
            if (node.isArray()) {
                for (JsonNode n : node) {
                    result.add(n.asText());
                }
            }
            return result;
        } catch (Exception e) {
            return new ArrayList<>();
        }
    }
}
