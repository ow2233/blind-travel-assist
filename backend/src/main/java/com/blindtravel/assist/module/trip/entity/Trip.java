package com.blindtravel.assist.module.trip.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 出行任务实体
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("trips")
public class Trip {

    @TableId(type = IdType.AUTO)
    private Long id;

    private String tripNo;
    private Long blindUserId;
    private Long volunteerId;
    private Long familyUserId;

    private String originName;
    private String destName;
    private Long placeId;

    /** ERRAND / LEISURE / COMMUTE */
    private String purpose;

    /** TAXI / BUS / SUBWAY / WALK */
    private String transportType;

    /** 四段进度: 0=未开始 1=进行中 2=完成 */
    private Integer segmentDeparture;
    private Integer segmentTransit;
    private Integer segmentArrival;
    private Integer segmentService;

    /** PENDING / MATCHED / IN_PROGRESS / COMPLETED / CANCELLED */
    private String status;

    private LocalDateTime scheduledTime;
    private LocalDateTime startTime;
    private LocalDateTime endTime;
    private String cancelReason;

    /** 预计到达时间（建单时按出行方式估算，用于亲友 ETA 卡片与超时提醒） */
    private LocalDateTime etaTime;
    /** 到达超时提醒是否已发过（防重复通知） */
    private Boolean arrivalOverdueNotified;

    private Integer volunteerRating;
    private String volunteerFeedback;
    private Integer blindRating;
    private String blindFeedback;

    private Boolean sosTriggered;
    private LocalDateTime sosTime;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updatedAt;

    @TableLogic
    private Boolean deleted;
}
