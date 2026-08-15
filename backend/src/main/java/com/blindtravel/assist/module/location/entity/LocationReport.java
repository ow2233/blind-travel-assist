package com.blindtravel.assist.module.location.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 实时位置上报记录
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("location_reports")
public class LocationReport {

    @TableId(type = IdType.AUTO)
    private Long id;
    private Long userId;
    private Long tripId;
    private Double lng;
    private Double lat;
    private Double accuracy;
    private LocalDateTime createdAt;
}
