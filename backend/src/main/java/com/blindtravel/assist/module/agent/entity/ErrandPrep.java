package com.blindtravel.assist.module.agent.entity;

import com.baomidou.mybatisplus.annotation.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * 办事准备清单（挂到出行任务上）。
 * items / steps 存 JSON 数组字符串（如 ["身份证","户口本"]），用 TEXT 规避 jsonb 隐式转换坑。
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("errand_preps")
public class ErrandPrep {

    @TableId(type = IdType.AUTO)
    private Long id;

    /** 关联出行任务 ID */
    private Long tripId;

    /** 办事类型：护照办理 / 医院挂号 ... */
    private String errandType;

    /** 所需证件/材料 JSON 数组字符串 */
    private String items;

    /** 大致流程 JSON 数组字符串 */
    private String steps;

    /** model（纯常识）/ web（联网检索） */
    private String source;

    /** high / low */
    private String confidence;

    /** 已核验/已办理的材料 JSON 数组字符串 */
    private String checkedItems;

    @TableField(fill = FieldFill.INSERT)
    private LocalDateTime createdAt;

    @TableLogic
    private Boolean deleted;
}
