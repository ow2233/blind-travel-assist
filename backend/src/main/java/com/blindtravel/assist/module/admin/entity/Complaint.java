package com.blindtravel.assist.module.admin.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 投诉举报实体
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("complaints")
public class Complaint {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long complainantId;
    private String targetType;
    private Long targetId;
    private Long tripId;

    /** ATTITUDE / NO_SHOW / SAFETY / PRIVACY / OTHER */
    private String category;

    private String description;
    private String evidenceUrls;

    /** PENDING / INVESTIGATING / RESOLVED / DISMISSED */
    private String status;

    private Long handlerId;
    private String handleRemark;

    /** WARNING / SUSPEND / BAN / CLOSE */
    private String handleResult;

    private LocalDateTime handledAt;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;

    @TableField(fill = FieldFill.INSERT_UPDATE)
    private LocalDateTime updatedAt;
}
