package com.blindtravel.assist.module.auth.service;

import cn.hutool.core.util.RandomUtil;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blindtravel.assist.common.exception.BusinessException;
import com.blindtravel.assist.infrastructure.security.JwtTokenProvider;
import com.blindtravel.assist.module.auth.dto.*;
import com.blindtravel.assist.module.auth.entity.User;
import com.blindtravel.assist.module.auth.repository.UserMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 认证服务
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserMapper userMapper;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;

    /**
     * 注册
     */
    @Transactional
    public LoginResponse register(RegisterRequest request) {
        // 检查手机号是否已注册
        User exist = userMapper.findByPhone(request.getPhone());
        if (exist != null) {
            throw new BusinessException("该手机号已注册");
        }

        // 生成用户名
        String username = "u" + RandomUtil.randomNumbers(8);

        // 创建用户
        User user = User.builder()
                .username(username)
                .password(passwordEncoder.encode(request.getPassword()))
                .phone(request.getPhone())
                .realName(request.getRealName())
                .role(request.getRole())
                .disabilityType(request.getDisabilityType())
                .verified(false)
                .status(1)
                .build();
        userMapper.insert(user);

        // 生成 Token
        return buildLoginResponse(user);
    }

    /**
     * 登录（支持用户名/手机号 + 密码）
     */
    public LoginResponse login(LoginRequest request) {
        User user = userMapper.findByAccount(request.getAccount());
        if (user == null) {
            throw new BusinessException("账号或密码错误");
        }
        if (user.getStatus() != 1) {
            throw new BusinessException("账号已被冻结");
        }
        if (!passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            throw new BusinessException("账号或密码错误");
        }

        return buildLoginResponse(user);
    }

    /**
     * 刷新 Token
     */
    public LoginResponse refreshToken(String refreshToken) {
        if (!jwtTokenProvider.validateToken(refreshToken)) {
            throw new BusinessException(401, "Token 已过期，请重新登录");
        }
        Long userId = jwtTokenProvider.getUserId(refreshToken);
        User user = userMapper.selectById(userId);
        if (user == null || user.getStatus() != 1) {
            throw new BusinessException(401, "用户不存在或已冻结");
        }
        return buildLoginResponse(user);
    }

    /**
     * 获取当前用户信息
     */
    public LoginResponse getUserInfo(Long userId) {
        User user = userMapper.selectById(userId);
        if (user == null) {
            throw new BusinessException("用户不存在");
        }
        return buildLoginResponse(user);
    }

    private LoginResponse buildLoginResponse(User user) {
        String token = jwtTokenProvider.generateToken(user.getId(), user.getUsername(), user.getRole());
        String refreshToken = jwtTokenProvider.generateRefreshToken(user.getId());

        return LoginResponse.builder()
                .userId(user.getId())
                .username(user.getUsername())
                .realName(user.getRealName())
                .role(user.getRole())
                .phone(user.getPhone())
                .avatar(user.getAvatar())
                .disabilityType(user.getDisabilityType())
                .accessToken(token)
                .refreshToken(refreshToken)
                .expiresIn(86400000L)
                .build();
    }
}
