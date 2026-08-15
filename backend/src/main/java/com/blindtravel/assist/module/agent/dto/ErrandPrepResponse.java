package com.blindtravel.assist.module.agent.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * 「办事准备」生成结果。
 * 前端用于语音播报（items 逐条读）、出行卡片展示、亲友通知。
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class ErrandPrepResponse {

    /** 落库后的主键（查询历史时返回；纯生成时为 null） */
    private Long id;

    /** 办事类型：护照办理 / 医院挂号 ... */
    private String errandType;

    /** 所需证件/材料 */
    private List<String> items;

    /** 大致办理流程 */
    private List<String> steps;

    /** model（纯常识）/ web（联网检索） */
    private String source;

    /** high / low */
    private String confidence;

    /** 办理地点搜索关键词（「出入境管理局」「车管所」等），前端拿去搜 POI 候选；可能为空 */
    private String destKeyword;

    /** 已核验/已办理的材料（志愿者现场勾选） */
    private List<String> checkedItems;
}
