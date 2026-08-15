package com.blindtravel.assist.module.agent.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 「办事准备」生成请求。
 * 用户语音说「办护照」→ ASR 转写 → 调本接口生成携带清单。
 */
@Data
public class ErrandPrepRequest {

    /** 用户要办的事，如「办护照」「去医院挂号」 */
    @NotBlank(message = "办事内容不能为空")
    private String inputText;

    /** 目的地名称（可选，用于联网检索时带上地域上下文，如「南宁市出入境管理局」） */
    private String destName;
}
