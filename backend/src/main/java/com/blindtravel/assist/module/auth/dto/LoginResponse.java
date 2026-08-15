package com.blindtravel.assist.module.auth.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * 登录/注册响应
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LoginResponse {

    private Long userId;
    private String username;
    private String realName;
    private String role;
    private String phone;
    private String avatar;
    private String disabilityType;

    private String accessToken;
    private String refreshToken;
    private long expiresIn;
}
