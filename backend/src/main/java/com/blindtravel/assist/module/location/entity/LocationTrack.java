package com.blindtravel.assist.module.location.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableField;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * GPS 轨迹点（location_tracks 表，V1 已建表，Phase 2 补齐实现）
 * 盲人端周期上报时同步落轨迹，亲友端按行程回放。
 * location 为 PostGIS geometry 列，读写用原生 SQL（本实体不含该列）。
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("location_tracks")
public class LocationTrack {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long tripId;
    private Long userId;

    /** BLIND / VOLUNTEER */
    private String userType;

    private Double speed;
    private Double bearing;
    private Double altitude;
    private Double accuracy;
    private LocalDateTime recordedAt;

    /** 轨迹点经度（读回/写入用，非表字段） */
    @TableField(exist = false)
    private Double lng;

    /** 轨迹点纬度（读回/写入用，非表字段） */
    @TableField(exist = false)
    private Double lat;
}
