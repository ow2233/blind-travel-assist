package com.blindtravel.assist.module.trip.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

/**
 * 创建出行任务请求
 */
@Data
public class TripCreateRequest {

    @NotBlank(message = "起点不能为空")
    private String originName;

    @NotBlank(message = "目的地不能为空")
    private String destName;

    private Long placeId;

    @NotBlank(message = "出行目的不能为空")
    private String purpose;   // ERRAND / LEISURE / COMMUTE

    @NotBlank(message = "出行方式不能为空")
    private String transportType;  // TAXI / BUS / SUBWAY / WALK

    private String scheduledTime;

    /** 起点坐标（WGS-84，App GPS 原样上送）——用于建单时估算 ETA */
    private Double originLng;
    private Double originLat;

    /** 终点坐标（GCJ-02，高德 POI 搜索返回，深链与 ETA 都用它） */
    private Double destLng;
    private Double destLat;
}
