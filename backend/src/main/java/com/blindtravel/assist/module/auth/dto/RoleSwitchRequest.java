package com.blindtravel.assist.module.auth.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 角色切换请求
 */
@Data
public class RoleSwitchRequest {

    @NotBlank(message = "角色不能为空")
    private String role;
}
