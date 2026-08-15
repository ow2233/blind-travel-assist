package com.blindtravel.assist.module.volunteer.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.blindtravel.assist.common.PageResult;
import com.blindtravel.assist.common.exception.BusinessException;
import com.blindtravel.assist.module.auth.entity.User;
import com.blindtravel.assist.module.auth.repository.UserMapper;
import com.blindtravel.assist.module.volunteer.dto.VolunteerProfileResponse;
import com.blindtravel.assist.module.volunteer.entity.VolunteerProfile;
import com.blindtravel.assist.module.volunteer.repository.VolunteerProfileMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * 志愿者服务
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class VolunteerService {

    private final VolunteerProfileMapper profileMapper;
    private final UserMapper userMapper;

    /**
     * 注册志愿者资料
     */
    @Transactional
    public void createProfile(Long userId, String workplace) {
        VolunteerProfile exist = getByUserId(userId);
        if (exist != null) {
            throw new BusinessException("志愿者资料已存在");
        }
        VolunteerProfile profile = VolunteerProfile.builder()
                .userId(userId)
                .volunteerLevel("YELLOW")
                .workplace(workplace)
                .creditScore(100)
                .auditStatus("PENDING")
                .build();
        profileMapper.insert(profile);
    }

    /**
     * 管理员审核志愿者
     */
    @Transactional
    public void audit(Long profileId, String status, String remark) {
        VolunteerProfile profile = profileMapper.selectById(profileId);
        if (profile == null) {
            throw new BusinessException("志愿者资料不存在");
        }
        profile.setAuditStatus(status);
        profile.setAuditRemark(remark);
        profileMapper.updateById(profile);
    }

    /**
     * 志愿者列表（管理端）
     */
    public PageResult<VolunteerProfileResponse> listByStatus(String auditStatus, int page, int size) {
        LambdaQueryWrapper<VolunteerProfile> qw = new LambdaQueryWrapper<>();
        if (auditStatus != null) {
            qw.eq(VolunteerProfile::getAuditStatus, auditStatus);
        }
        qw.orderByDesc(VolunteerProfile::getCreatedAt);
        Page<VolunteerProfile> pg = profileMapper.selectPage(new Page<>(page, size), qw);

        // 批量查用户信息
        List<Long> userIds = pg.getRecords().stream().map(VolunteerProfile::getUserId).toList();
        Map<Long, String> nameMap = userMapper.selectBatchIds(userIds).stream()
                .collect(Collectors.toMap(User::getId, User::getRealName));

        List<VolunteerProfileResponse> rows = pg.getRecords().stream().map(p -> toResponse(p, nameMap)).toList();
        return PageResult.of(pg.getTotal(), page, size, rows);
    }

    /**
     * 获取志愿者详情
     */
    public VolunteerProfileResponse getDetail(Long userId) {
        VolunteerProfile profile = getByUserId(userId);
        if (profile == null) {
            throw new BusinessException("志愿者资料不存在");
        }
        User user = userMapper.selectById(userId);
        return toResponse(profile, Map.of(userId, user != null ? user.getRealName() : ""));
    }

    private VolunteerProfile getByUserId(Long userId) {
        return profileMapper.selectOne(
                new LambdaQueryWrapper<VolunteerProfile>().eq(VolunteerProfile::getUserId, userId));
    }

    private VolunteerProfileResponse toResponse(VolunteerProfile p, Map<Long, String> nameMap) {
        return VolunteerProfileResponse.builder()
                .id(p.getId())
                .userId(p.getUserId())
                .realName(nameMap.getOrDefault(p.getUserId(), ""))
                .volunteerLevel(p.getVolunteerLevel())
                .workplace(p.getWorkplace())
                .creditScore(p.getCreditScore())
                .totalTrips(p.getTotalTrips())
                .completedTrips(p.getCompletedTrips())
                .avgRating(p.getAvgRating())
                .auditStatus(p.getAuditStatus())
                .createdAt(p.getCreatedAt())
                .build();
    }
}
