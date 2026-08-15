package com.blindtravel.assist.module.asr.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * 语音识别响应
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AsrResponse {

    /** 识别文本 */
    private String text;

    /** 提供方：baidu / xunfei */
    private String provider;

    /** 耗时（毫秒） */
    private long durationMs;
}
