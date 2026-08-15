package com.blindtravel.assist.module.trip.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blindtravel.assist.module.family.entity.FamilyBinding;
import com.blindtravel.assist.module.family.repository.FamilyBindingMapper;
import com.blindtravel.assist.module.notification.service.NotificationService;
import com.blindtravel.assist.module.trip.entity.Trip;
import com.blindtravel.assist.module.trip.repository.TripMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;

/**
 * 到达超时提醒（对「跳转高德期间无 SOS」的主动补偿）。
 * 行程超过预计到达时间 15 分钟仍未确认到达（segment_arrival < 2）时，
 * 主动通知所有绑定亲友联系确认安全。每人只提醒一次（arrival_overdue_notified 置位）。
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ArrivalTimeoutChecker {

    private static final long OVERDUE_MINUTES = 15;

    private final TripMapper tripMapper;
    private final FamilyBindingMapper familyBindingMapper;
    private final NotificationService notificationService;

    /** 每分钟扫一次进行中行程 */
    @Scheduled(fixedDelay = 60_000)
    public void checkOverdueArrivals() {
        LocalDateTime threshold = LocalDateTime.now().minusMinutes(OVERDUE_MINUTES);
        List<Trip> trips = tripMapper.selectList(new LambdaQueryWrapper<Trip>()
                .in(Trip::getStatus, "PENDING", "MATCHED", "IN_PROGRESS")
                .isNotNull(Trip::getEtaTime)
                .lt(Trip::getEtaTime, threshold)
                .eq(Trip::getArrivalOverdueNotified, false)
                .lt(Trip::getSegmentArrival, 2));
        if (trips.isEmpty()) return;

        for (Trip trip : trips) {
            List<FamilyBinding> bindings = familyBindingMapper.selectList(
                    new LambdaQueryWrapper<FamilyBinding>()
                            .eq(FamilyBinding::getBlindUserId, trip.getBlindUserId()));
            if (bindings.isEmpty()) {
                // 无绑定亲友，仍置位防重复扫描
                trip.setArrivalOverdueNotified(true);
                tripMapper.updateById(trip);
                continue;
            }
            String etaText = trip.getEtaTime().format(DateTimeFormatter.ofPattern("HH:mm"));
            for (FamilyBinding b : bindings) {
                notificationService.sendSystemNotification(b.getFamilyUserId(),
                        "到达超时提醒",
                        "家人前往" + trip.getDestName() + "，预计" + etaText + "到达但至今未确认，请及时联系确认安全。",
                        trip.getId(), "TRIP");
            }
            trip.setArrivalOverdueNotified(true);
            tripMapper.updateById(trip);
            log.info("到达超时提醒已发送 tripId={} dest={} familyCnt={}", trip.getId(), trip.getDestName(), bindings.size());
        }
    }
}
