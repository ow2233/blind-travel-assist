package com.blindtravel.assist.module.audio;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * 录音文件存储配置（SOS 存证等）
 */
@Data
@Component
@ConfigurationProperties(prefix = "audio")
public class AudioProperties {

    /** 存储根目录（相对后端运行目录或绝对路径） */
    private String storageDir = "./data/audio";
}
