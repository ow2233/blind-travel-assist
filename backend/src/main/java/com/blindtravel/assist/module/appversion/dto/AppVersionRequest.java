package com.blindtravel.assist.module.appversion.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.Data;

/**
 * 版本发布/编辑请求（管理端）。
 */
@Data
public class AppVersionRequest {

    @NotBlank(message = "版本号不能为空")
    private String version;

    /** optional=可选补丁 / required=强制重装 / maintenance=维护态 */
    private String updateType;

    /** 最低可运行版本（低于则强制更新），可不填 */
    private String minVersion;

    /** 更新说明（Markdown 文本） */
    private String releaseNotes;

    /** 安装包下载地址（APK / expo 深链等） */
    private String downloadUrl;
}
