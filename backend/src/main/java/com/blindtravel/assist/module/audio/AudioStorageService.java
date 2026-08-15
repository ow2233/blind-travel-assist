package com.blindtravel.assist.module.audio;

import com.blindtravel.assist.common.exception.BusinessException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Set;
import java.util.UUID;

/**
 * 录音文件磁盘存储服务。
 * - store：按子目录落盘，返回相对路径（如 sos/12/uuid.m4a）
 * - resolve：把相对路径解析为磁盘文件，校验不越出存储根目录
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AudioStorageService {

    private final AudioProperties props;

    /** 允许的录音扩展名 */
    private static final Set<String> ALLOWED_EXT = Set.of("m4a", "mp4", "amr", "ogg");

    /**
     * 保存录音文件
     *
     * @param file   上传文件
     * @param subDir 子目录（如 sos/12）
     * @return 相对路径
     */
    public String store(MultipartFile file, String subDir) {
        String original = file.getOriginalFilename();
        String ext = "";
        if (StringUtils.hasText(original)) {
            int dot = original.lastIndexOf('.');
            if (dot >= 0) {
                ext = original.substring(dot + 1).toLowerCase();
            }
        }
        if (!ALLOWED_EXT.contains(ext)) {
            ext = "m4a";
        }
        String filename = UUID.randomUUID() + "." + ext;
        Path dir = Paths.get(props.getStorageDir()).resolve(subDir);
        try {
            Files.createDirectories(dir);
            Path target = dir.resolve(filename);
            file.transferTo(target);
            return subDir + "/" + filename;
        } catch (IOException e) {
            log.error("录音保存失败: subDir={} error={}", subDir, e.getMessage());
            throw new BusinessException("录音保存失败");
        }
    }

    /**
     * 把相对路径解析为磁盘文件路径（normalize 后校验不越出根目录）
     */
    public Path resolve(String relPath) {
        Path root = Paths.get(props.getStorageDir()).toAbsolutePath().normalize();
        Path path = root.resolve(relPath).normalize();
        if (!path.startsWith(root)) {
            throw new BusinessException("非法的文件路径");
        }
        return path;
    }
}
