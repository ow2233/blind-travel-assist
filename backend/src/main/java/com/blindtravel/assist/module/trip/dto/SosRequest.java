package com.blindtravel.assist.module.trip.dto;

import lombok.Data;

/**
 * SOS 触发请求
 */
@Data
public class SosRequest {

    /** 当前位置经度（WGS-84），可选 */
    private Double lng;

    /** 当前位置纬度（WGS-84），可选 */
    private Double lat;

    /** 补充说明，可选 */
    private String remark;
}
