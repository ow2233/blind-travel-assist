package com.blindtravel.assist.infrastructure.security;

import com.blindtravel.assist.common.exception.BusinessException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;

/**
 * 从 SecurityContext / Authentication 取当前用户。
 * JWT 过滤器把 principal 设为 userId（Long），authority 为 ROLE_{角色}。
 */
public final class SecurityUtils {

    private SecurityUtils() {
    }

    public static Long currentUserId(Authentication auth) {
        if (auth == null || !auth.isAuthenticated() || auth.getPrincipal() == null
                || "anonymousUser".equals(auth.getPrincipal())) {
            throw new BusinessException(401, "未登录或登录已过期，请重新登录");
        }
        if (auth.getPrincipal() instanceof Long id) {
            return id;
        }
        throw new BusinessException(401, "未登录或登录已过期，请重新登录");
    }

    public static String currentRole(Authentication auth) {
        if (auth == null) {
            return null;
        }
        return auth.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(a -> a.startsWith("ROLE_"))
                .map(a -> a.substring(5))
                .findFirst()
                .orElse(null);
    }

    public static void requireRole(Authentication auth, String... roles) {
        String role = currentRole(auth);
        if (role == null) {
            throw new BusinessException(401, "未登录或登录已过期，请重新登录");
        }
        for (String allowed : roles) {
            if (allowed.equals(role)) {
                return;
            }
        }
        throw new BusinessException(403, "无权限访问");
    }
}
