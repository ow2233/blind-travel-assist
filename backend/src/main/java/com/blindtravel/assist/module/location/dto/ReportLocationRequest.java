package com.blindtravel.assist.module.location.dto;

import lombok.Data;

/**
 * 位置上报请求体
 */
@Data
public class ReportLocationRequest {

    /** 关联行程 id（可为空，用于行程内实时定位场景） */
    private Long tripId;
    private Double lng;
    private Double lat;
    /** 定位精度（米） */
    private Double accuracy;
}
