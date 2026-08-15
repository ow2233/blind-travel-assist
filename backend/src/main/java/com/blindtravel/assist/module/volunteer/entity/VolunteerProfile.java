package com.blindtravel.assist.module.volunteer.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 志愿者资料实体
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("volunteer_profiles")
public class VolunteerProfile {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long userId;

    /** GREEN / YELLOW / RED */
    private String volunteerLevel;

    private String workplace;
    private String workCertUrl;
    private Boolean faceVerified;
    private Integer creditScore;
    private Integer totalTrips;
    private Integer completedTrips;
    private Double avgRating;

    /** PENDING / APPROVED / REJECTED */
    private String auditStatus;
    private String auditRemark;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updatedAt;

    @TableLogic
    private Boolean deleted;
}
