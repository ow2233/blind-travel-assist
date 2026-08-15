package com.blindtravel.assist.module.agent.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * 语音向导「目的地提取」响应。
 * keyword 为 LLM 抠出的地点关键词（LLM 不可用时回落为原文）；candidates 为 POI 候选（≤6）。
 * mode：specific=按关键词全文搜索；nearby=按用户位置周边搜索（模糊意图时）。
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DestExtractResponse {

    private String keyword;

    /** specific / nearby */
    private String mode;

    private List<DestCandidate> candidates;
}
