package com.blindtravel.assist.module.notification.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.blindtravel.assist.common.PageResult;
import com.blindtravel.assist.common.exception.BusinessException;
import com.blindtravel.assist.module.notification.entity.Notification;
import com.blindtravel.assist.module.notification.repository.NotificationMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * 通知服务
 */
@Service
@RequiredArgsConstructor
public class NotificationService {

    private final NotificationMapper notificationMapper;

    /**
     * 发送系统通知
     */
    @Transactional
    public void sendSystemNotification(Long userId, String title, String content, Long relatedId, String relatedType) {
        Notification notif = Notification.builder()
                .userId(userId)
                .type("SYSTEM")
                .title(title)
                .content(content)
                .relatedId(relatedId)
                .relatedType(relatedType)
                .isRead(false)
                .build();
        notificationMapper.insert(notif);
    }

    /**
     * 查询用户通知列表
     */
    public PageResult<Notification> listByUser(Long userId, int page, int size) {
        LambdaQueryWrapper<Notification> qw = new LambdaQueryWrapper<Notification>()
                .eq(Notification::getUserId, userId)
                .orderByDesc(Notification::getSentAt);
        Page<Notification> pg = notificationMapper.selectPage(new Page<>(page, size), qw);
        return PageResult.of(pg.getTotal(), page, size, pg.getRecords());
    }

    /**
     * 标记已读
     */
    @Transactional
    public void markRead(Long userId, Long notificationId) {
        Notification notif = notificationMapper.selectById(notificationId);
        if (notif == null) {
            return;
        }
        if (!userId.equals(notif.getUserId())) {
            throw new BusinessException(403, "无权操作该通知");
        }
        notif.setIsRead(true);
        notif.setReadAt(java.time.LocalDateTime.now());
        notificationMapper.updateById(notif);
    }

    /**
     * 未读数量
     */
    public long unreadCount(Long userId) {
        return notificationMapper.selectCount(
                new LambdaQueryWrapper<Notification>()
                        .eq(Notification::getUserId, userId)
                        .eq(Notification::getIsRead, false));
    }
}
