package com.blindtravel.assist.module.agent.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 语音向导「目的地提取」请求。
 * 用户 ASR 转写的一句话 → LLM 抠出地点关键词 → POI 搜索 → 候选语音确认。
 * lng/lat 为可选：用户当前位置（WGS-84），携带时支持「附近的银行」等周边搜索。
 */
@Data
public class DestExtractRequest {

    @NotBlank(message = "输入不能为空")
    private String inputText;

    /** 用户当前位置经度（WGS-84，可选） */
    private Double lng;

    /** 用户当前位置纬度（WGS-84，可选） */
    private Double lat;
}
