package com.blindtravel.assist.module.family.dto;

import com.blindtravel.assist.module.trip.dto.TripResponse;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * 亲友绑定视图（含盲人信息 + 当前活动行程 + SOS 状态）
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FamilyBindingVO {

    private Long id;
    private Long blindUserId;
    private String realName;
    private String phone;
    private String disabilityType;
    private String relation;
    /** PENDING / ACTIVE / REJECTED */
    private String status;

    /** 当前进行中行程（MATCHED/IN_PROGRESS），无则 null */
    private TripResponse activeTrip;

    /** 是否处于 SOS 状态 */
    private Boolean sosActive;
}
