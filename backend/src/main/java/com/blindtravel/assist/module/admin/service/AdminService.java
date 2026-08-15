package com.blindtravel.assist.module.admin.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blindtravel.assist.module.auth.entity.User;
import com.blindtravel.assist.module.auth.repository.UserMapper;
import com.blindtravel.assist.module.trip.entity.Trip;
import com.blindtravel.assist.module.trip.repository.TripMapper;
import com.blindtravel.assist.module.volunteer.entity.VolunteerProfile;
import com.blindtravel.assist.module.volunteer.repository.VolunteerProfileMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.util.Map;

/**
 * 管理端服务
 */
@Service
@RequiredArgsConstructor
public class AdminService {

    private final UserMapper userMapper;
    private final TripMapper tripMapper;
    private final VolunteerProfileMapper volunteerProfileMapper;

    public Map<String, Object> getDashboard() {
        long totalUsers = userMapper.selectCount(new LambdaQueryWrapper<>());
        long blindCount = userMapper.selectCount(
                new LambdaQueryWrapper<User>().eq(User::getRole, "BLIND"));
        long volunteerCount = userMapper.selectCount(
                new LambdaQueryWrapper<User>().eq(User::getRole, "VOLUNTEER"));

        long activeTrips = tripMapper.selectCount(
                new LambdaQueryWrapper<Trip>().in(Trip::getStatus, "MATCHED", "IN_PROGRESS"));
        long completedTrips = tripMapper.selectCount(
                new LambdaQueryWrapper<Trip>().eq(Trip::getStatus, "COMPLETED"));

        long pendingAudits = volunteerProfileMapper.selectCount(
                new LambdaQueryWrapper<VolunteerProfile>().eq(VolunteerProfile::getAuditStatus, "PENDING"));

        long todayTrips = tripMapper.selectCount(
                new LambdaQueryWrapper<Trip>()
                        .ge(Trip::getCreatedAt, LocalDate.now().atStartOfDay()));

        return Map.of(
                "totalUsers", totalUsers,
                "blindCount", blindCount,
                "volunteerCount", volunteerCount,
                "activeTrips", activeTrips,
                "completedTrips", completedTrips,
                "todayTrips", todayTrips,
                "pendingAudits", pendingAudits
        );
    }
}
