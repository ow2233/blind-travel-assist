package com.blindtravel.assist.module.place.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 场所实体
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("places")
public class Place {

    @TableId(type = IdType.AUTO)
    private Long id;

    private String name;

    /** HOSPITAL/BANK/PHARMACY/SUPERMARKET/CIVIL_AFFAIRS/COMMUNITY/POST/TELECOM/STATION/PARK */
    private String category;

    private String address;
    private String phone;
    private String openingHours;
    private String bleUuid;

    private Boolean guideDogFriendly;
    private Boolean wheelchairAccessible;

    /** 0=P2 1=P1 2=P0 */
    private Integer priority;

    private Integer status;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    private Boolean deleted;
}
