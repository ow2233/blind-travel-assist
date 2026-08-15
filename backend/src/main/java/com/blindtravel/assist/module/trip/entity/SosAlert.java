package com.blindtravel.assist.module.trip.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * SOS 告警实体（对应表 sos_alerts）
 * 说明：location 为 PostGIS geometry 列，实体不映射，
 * 由 SosAlertMapper.updateLocation 用原生 SQL 写入。
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("sos_alerts")
public class SosAlert {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long tripId;
    private Long userId;

    /** ACTIVE / HANDLING / RESOLVED */
    private String status;

    private Long handlerId;
    private String handleRemark;
    private LocalDateTime handledAt;

    /** 录音文件相对路径（如 sos/12/uuid.m4a） */
    private String audioUrl;

    /** 录音时长（毫秒） */
    private Integer audioDuration;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;
}
