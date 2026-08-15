package com.blindtravel.assist.module.agent.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * 目的地候选（POI 搜索结果，GCJ-02 坐标，深链/建单直接用）。
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DestCandidate {

    private String name;
    private String address;
    private String adname;
    private Double lng;
    private Double lat;
}
