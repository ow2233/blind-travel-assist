package com.blindtravel.assist.module.trip.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 出行任务响应
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TripResponse {

    private Long id;
    private String tripNo;
    private Long blindUserId;
    private String blindUserName;
    private Long volunteerId;
    private String volunteerName;
    private Long familyUserId;

    private String originName;
    private String destName;
    private Long placeId;
    private String placeName;

    private String purpose;
    private String transportType;

    private Integer segmentDeparture;
    private Integer segmentTransit;
    private Integer segmentArrival;
    private Integer segmentService;

    private String status;
    private LocalDateTime scheduledTime;
    private LocalDateTime startTime;
    private LocalDateTime endTime;
    private LocalDateTime etaTime;

    private Boolean sosTriggered;
    private LocalDateTime sosTime;
    private LocalDateTime createdAt;
}
