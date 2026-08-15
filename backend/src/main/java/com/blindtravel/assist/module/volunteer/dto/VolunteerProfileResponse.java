package com.blindtravel.assist.module.volunteer.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 志愿者信息响应
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class VolunteerProfileResponse {

    private Long id;
    private Long userId;
    private String realName;
    private String phone;
    private String volunteerLevel;
    private String workplace;
    private Integer creditScore;
    private Integer totalTrips;
    private Integer completedTrips;
    private Double avgRating;
    private String auditStatus;
    private LocalDateTime createdAt;
}
