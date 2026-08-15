package com.blindtravel.assist.module.family.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 亲友绑定请求
 */
@Data
public class BindRequest {

    @NotBlank(message = "盲人手机号不能为空")
    private String blindPhone;

    /** 关系：SPOUSE / PARENT / CHILD / SIBLING / FRIEND ... */
    private String relation;
}
