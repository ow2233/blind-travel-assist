package com.blindtravel.assist.module.trip.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 四段记录实体
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("trip_segments")
public class TripSegment {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long tripId;

    /** DEPARTURE / TRANSIT / ARRIVAL / SERVICE */
    private String segmentType;

    /** PENDING / IN_PROGRESS / COMPLETED / SKIPPED */
    private String status;

    private LocalDateTime startTime;
    private LocalDateTime endTime;

    /** APP / STAFF / VOLUNTEER */
    private String helperType;
    private Long helperId;
    private String remark;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;
}
