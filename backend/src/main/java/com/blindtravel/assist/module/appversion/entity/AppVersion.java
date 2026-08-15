package com.blindtravel.assist.module.appversion.entity;

import com.baomidou.mybatisplus.annotation.IdType;
import com.baomidou.mybatisplus.annotation.TableId;
import com.baomidou.mybatisplus.annotation.TableName;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

/**
 * App 版本记录：一次发布即一条记录。
 * updateType: optional=可选补丁 / required=强制重装 / maintenance=维护态
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
@TableName("app_versions")
public class AppVersion {

    @TableId(type = IdType.AUTO)
    private Long id;
    private String version;
    private String updateType;
    private String minVersion;
    private String releaseNotes;
    private String downloadUrl;
    private String status;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
