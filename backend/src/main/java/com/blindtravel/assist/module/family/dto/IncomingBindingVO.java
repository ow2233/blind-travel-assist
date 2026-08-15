package com.blindtravel.assist.module.family.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 盲人端待确认的亲友绑定申请。
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class IncomingBindingVO {

    private Long id;
    private Long familyUserId;
    private String familyRealName;
    private String familyPhone;
    private String relation;
    private String status;
    private LocalDateTime createdAt;
}
