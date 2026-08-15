package com.blindtravel.assist.module.family.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 亲友绑定实体（对应表 family_bindings）
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("family_bindings")
public class FamilyBinding {

    @TableId(type = IdType.AUTO)
    private Long id;

    private Long familyUserId;
    private Long blindUserId;

    /** 关系：SPOUSE / PARENT / CHILD / SIBLING / FRIEND ... */
    private String relation;

    /** PENDING / ACTIVE / REJECTED。仅 ACTIVE 可看位置与行程 */
    private String status;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;

    public static final String STATUS_PENDING = "PENDING";
    public static final String STATUS_ACTIVE = "ACTIVE";
    public static final String STATUS_REJECTED = "REJECTED";
}
