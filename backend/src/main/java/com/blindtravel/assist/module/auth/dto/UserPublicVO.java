package com.blindtravel.assist.module.auth.dto;

import com.blindtravel.assist.module.auth.entity.User;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 对外用户视图：不含密码哈希、身份证号。
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class UserPublicVO {

    private Long id;
    private String username;
    private String phone;
    private String realName;
    private String role;
    private String avatar;
    private Integer gender;
    private String disabilityType;
    private Boolean verified;
    private Integer status;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;

    public static UserPublicVO from(User user) {
        if (user == null) {
            return null;
        }
        return UserPublicVO.builder()
                .id(user.getId())
                .username(user.getUsername())
                .phone(user.getPhone())
                .realName(user.getRealName())
                .role(user.getRole())
                .avatar(user.getAvatar())
                .gender(user.getGender())
                .disabilityType(user.getDisabilityType())
                .verified(user.getVerified())
                .status(user.getStatus())
                .createdAt(user.getCreatedAt())
                .updatedAt(user.getUpdatedAt())
                .build();
    }
}
