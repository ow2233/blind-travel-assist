package com.blindtravel.assist.module.location.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 轨迹点视图对象
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TrackPoint {

    private Double lng;
    private Double lat;
    private Double speed;
    private Double bearing;
    private LocalDateTime recordedAt;
}
