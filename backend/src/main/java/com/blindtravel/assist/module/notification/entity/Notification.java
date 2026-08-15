package com.blindtravel.assist.module.notification.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 通知实体
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("notifications")
public class Notification {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long userId;

    /** SMS / PUSH / SYSTEM */
    private String type;

    private String title;
    private String content;
    private Long relatedId;

    /** TRIP / SOS / AUDIT */
    private String relatedType;

    private Boolean isRead;
    private LocalDateTime sentAt;
    private LocalDateTime readAt;
}
