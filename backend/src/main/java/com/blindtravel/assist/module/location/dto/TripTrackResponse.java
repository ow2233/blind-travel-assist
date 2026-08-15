package com.blindtravel.assist.module.location.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.List;

/**
 * 行程轨迹回放响应
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TripTrackResponse {

    private Long tripId;

    /** 轨迹首点时间 */
    private LocalDateTime startTime;

    /** 轨迹末点时间 */
    private LocalDateTime endTime;

    private List<TrackPoint> points;
}
