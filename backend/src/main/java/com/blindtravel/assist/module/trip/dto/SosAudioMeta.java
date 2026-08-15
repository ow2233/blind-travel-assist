package com.blindtravel.assist.module.trip.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * SOS 录音元信息
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class SosAudioMeta {

    /** 是否有录音 */
    private boolean hasAudio;

    /** 录音文件相对路径 */
    private String audioUrl;

    /** 录音时长（毫秒） */
    private Integer audioDuration;
}
