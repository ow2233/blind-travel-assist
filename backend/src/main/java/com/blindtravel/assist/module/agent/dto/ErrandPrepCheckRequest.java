package com.blindtravel.assist.module.agent.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.ArrayList;
import java.util.List;

/**
 * 志愿者勾选办事清单：checkedItems 为已核验/已办理的材料名，须是清单 items 的子集。
 */
@Data
public class ErrandPrepCheckRequest {

    @NotNull(message = "勾选列表不能为空")
    private List<String> checkedItems = new ArrayList<>();
}
