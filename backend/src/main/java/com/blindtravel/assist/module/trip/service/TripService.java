package com.blindtravel.assist.module.trip.service;

import cn.hutool.core.date.DatePattern;
import cn.hutool.core.date.DateUtil;
import cn.hutool.core.util.RandomUtil;
import cn.hutool.json.JSONUtil;
import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.blindtravel.assist.common.PageResult;
import com.blindtravel.assist.common.exception.BusinessException;
import com.blindtravel.assist.common.util.CoordinateUtil;
import com.blindtravel.assist.module.agent.entity.ErrandPrep;
import com.blindtravel.assist.module.agent.repository.ErrandPrepMapper;
import com.blindtravel.assist.module.auth.entity.User;
import com.blindtravel.assist.module.auth.repository.UserMapper;
import com.blindtravel.assist.module.family.entity.FamilyBinding;
import com.blindtravel.assist.module.family.repository.FamilyBindingMapper;
import com.blindtravel.assist.module.map.AmapService;
import com.blindtravel.assist.module.notification.service.NotificationService;
import com.blindtravel.assist.module.place.entity.Place;
import com.blindtravel.assist.module.place.repository.PlaceMapper;
import com.blindtravel.assist.module.trip.dto.SosRequest;
import com.blindtravel.assist.module.trip.dto.TripCreateRequest;
import com.blindtravel.assist.module.trip.dto.TripResponse;
import com.blindtravel.assist.module.trip.dto.TripStatusUpdateRequest;
import com.blindtravel.assist.module.trip.entity.SosAlert;
import com.blindtravel.assist.module.trip.entity.Trip;
import com.blindtravel.assist.module.trip.entity.TripSegment;
import com.blindtravel.assist.module.trip.repository.SosAlertMapper;
import com.blindtravel.assist.module.trip.repository.TripMapper;
import com.blindtravel.assist.module.trip.repository.TripSegmentMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

/**
 * 出行任务服务
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TripService {

    private final TripMapper tripMapper;
    private final TripSegmentMapper segmentMapper;
    private final SosAlertMapper sosAlertMapper;
    private final UserMapper userMapper;
    private final PlaceMapper placeMapper;
    private final FamilyBindingMapper familyBindingMapper;
    private final NotificationService notificationService;
    private final AmapService amapService;
    private final ErrandPrepMapper errandPrepMapper;

    private static final DateTimeFormatter DTF = DateTimeFormatter.ofPattern("yyyyMMddHHmm");

    /**
     * 创建出行任务
     */
    @Transactional
    public TripResponse createTrip(Long blindUserId, TripCreateRequest request) {
        String datePrefix = LocalDateTime.now().format(DTF);
        String random = RandomUtil.randomNumbers(4);
        String tripNo = "BT" + datePrefix + random;

        LocalDateTime scheduledTime = null;
        if (request.getScheduledTime() != null) {
            scheduledTime = LocalDateTime.parse(request.getScheduledTime(), DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss"));
        }

        Trip trip = Trip.builder()
                .tripNo(tripNo)
                .blindUserId(blindUserId)
                .originName(request.getOriginName())
                .destName(request.getDestName())
                .placeId(request.getPlaceId())
                .purpose(request.getPurpose())
                .transportType(request.getTransportType())
                .segmentDeparture(0)
                .segmentTransit(0)
                .segmentArrival(0)
                .segmentService(0)
                .status("PENDING")
                .scheduledTime(scheduledTime)
                .build();

        // 估算 ETA（可选）：起点 WGS-84 → GCJ-02；终点为高德 POI 返回的 GCJ-02，直接用
        if (request.getOriginLat() != null && request.getOriginLng() != null
                && request.getDestLat() != null && request.getDestLng() != null) {
            double[] ogcj = CoordinateUtil.wgs84ToGcj02(request.getOriginLng(), request.getOriginLat());
            Long mins = amapService.estimateMinutes(request.getTransportType(),
                    ogcj[0], ogcj[1], request.getDestLng(), request.getDestLat());
            if (mins != null) {
                trip.setEtaTime(LocalDateTime.now().plusMinutes(mins));
            }
        }
        tripMapper.insert(trip);

        // 反向查询绑定：若有亲友绑定该盲人，回填 familyUserId（SOS/通知路由用）
        FamilyBinding binding = familyBindingMapper.selectOne(new LambdaQueryWrapper<FamilyBinding>()
                .eq(FamilyBinding::getBlindUserId, blindUserId)
                .eq(FamilyBinding::getStatus, FamilyBinding.STATUS_ACTIVE)
                .last("LIMIT 1"));
        if (binding != null) {
            trip.setFamilyUserId(binding.getFamilyUserId());
            tripMapper.updateById(trip);
        }

        // 创建四段记录
        String[] segments = {"DEPARTURE", "TRANSIT", "ARRIVAL", "SERVICE"};
        for (String seg : segments) {
            TripSegment ts = TripSegment.builder()
                    .tripId(trip.getId())
                    .segmentType(seg)
                    .status("PENDING")
                    .build();
            segmentMapper.insert(ts);
        }

        // 通知管理员：有新任务待派单（notifications.user_id 非空，广播给全部管理员）
        List<User> admins = userMapper.selectList(
                new LambdaQueryWrapper<User>().eq(User::getRole, "ADMIN"));
        for (User admin : admins) {
            notificationService.sendSystemNotification(admin.getId(), "新出行任务",
                    "有新出行任务前往" + trip.getDestName() + "，请查看并派单",
                    trip.getId(), "TRIP");
        }

        // 通知所有绑定亲友：已出发 + 预计到达（ETA 供亲友端卡片/超时提醒）
        List<FamilyBinding> bindings = familyBindingMapper.selectList(
                new LambdaQueryWrapper<FamilyBinding>()
                        .eq(FamilyBinding::getBlindUserId, blindUserId)
                        .eq(FamilyBinding::getStatus, FamilyBinding.STATUS_ACTIVE));
        String etaText = trip.getEtaTime() == null ? ""
                : "，预计" + trip.getEtaTime().format(DateTimeFormatter.ofPattern("HH:mm")) + "到达";
        for (FamilyBinding b : bindings) {
            notificationService.sendSystemNotification(b.getFamilyUserId(),
                    "家人已出发", "你的家人已出发前往" + trip.getDestName() + etaText + "。可打开亲友端实时查看。",
                    trip.getId(), "TRIP");
        }

        return fillNames(toResponse(trip));
    }

    /**
     * 更新任务状态
     */
    @Transactional
    public TripResponse updateStatus(Long userId, Long tripId, TripStatusUpdateRequest request) {
        Trip trip = requireTrip(tripId);
        assertCanMutate(userId, trip);

        String newStatus = request.getStatus();
        switch (newStatus) {
            case "IN_PROGRESS" -> {
                if (!"MATCHED".equals(trip.getStatus()) && !"PENDING".equals(trip.getStatus())) {
                    throw new BusinessException("当前状态不能开始出行");
                }
                trip.setStartTime(LocalDateTime.now());
                // 标记出发段进行中
                trip.setSegmentDeparture(1);
            }
            case "COMPLETED" -> {
                if (!"IN_PROGRESS".equals(trip.getStatus())) {
                    throw new BusinessException("只有进行中的任务才能完成");
                }
                trip.setEndTime(LocalDateTime.now());
                trip.setSegmentDeparture(2);
                trip.setSegmentTransit(2);
                trip.setSegmentArrival(2);
                trip.setSegmentService(2);
            }
            case "CANCELLED" -> {
                trip.setCancelReason(request.getCancelReason());
            }
            default -> throw new BusinessException("不支持的状态: " + newStatus);
        }

        trip.setStatus(newStatus);
        tripMapper.updateById(trip);

        if ("COMPLETED".equals(newStatus)) {
            notificationService.sendSystemNotification(trip.getBlindUserId(),
                    "办事已完成", "志愿者已确认你在" + trip.getDestName() + "办完，注意安全。",
                    trip.getId(), "TRIP");
            notifyActiveFamilies(trip, "已安全办完",
                    "你的家人已在" + trip.getDestName() + "完成办事，志愿者已确认。");
            if (trip.getVolunteerId() != null && !userId.equals(trip.getVolunteerId())) {
                notificationService.sendSystemNotification(trip.getVolunteerId(),
                        "出行状态更新", "任务 " + trip.getTripNo() + " 已完成",
                        trip.getId(), "TRIP");
            }
        } else {
            notificationService.sendSystemNotification(trip.getBlindUserId(),
                    "出行状态更新", "您的出行任务状态已更新为：" + toStatusText(newStatus),
                    trip.getId(), "TRIP");
            if (trip.getVolunteerId() != null && !userId.equals(trip.getVolunteerId())) {
                notificationService.sendSystemNotification(trip.getVolunteerId(),
                        "出行状态更新", "任务 " + trip.getTripNo() + " 状态已更新为：" + toStatusText(newStatus),
                        trip.getId(), "TRIP");
            }
            if ("IN_PROGRESS".equals(newStatus)) {
                notifyActiveFamilies(trip, "行程进行中",
                        "你的家人前往" + trip.getDestName() + "的行程已开始。");
            }
        }

        return fillNames(toResponse(trip));
    }

    /**
     * 志愿者门口汇合：到达段完成，办事段开始，通知盲人/亲友「已汇合」。
     */
    @Transactional
    public TripResponse confirmMeetup(Long userId, Long tripId) {
        User actor = requireActor(userId);
        Trip trip = requireTrip(tripId);
        if (!"VOLUNTEER".equals(actor.getRole()) && !"ADMIN".equals(actor.getRole())) {
            throw new BusinessException(403, "仅接单志愿者可以确认汇合");
        }
        if ("VOLUNTEER".equals(actor.getRole())
                && (trip.getVolunteerId() == null || !userId.equals(trip.getVolunteerId()))) {
            throw new BusinessException(403, "无权确认该行程汇合");
        }
        if (!"MATCHED".equals(trip.getStatus()) && !"IN_PROGRESS".equals(trip.getStatus())) {
            throw new BusinessException("当前状态不能确认汇合");
        }
        int arrival = trip.getSegmentArrival() == null ? 0 : trip.getSegmentArrival();
        int service = trip.getSegmentService() == null ? 0 : trip.getSegmentService();
        if ("IN_PROGRESS".equals(trip.getStatus()) && arrival >= 2 && service >= 1) {
            throw new BusinessException("已经确认汇合");
        }

        if (trip.getStartTime() == null) {
            trip.setStartTime(LocalDateTime.now());
        }
        trip.setStatus("IN_PROGRESS");
        trip.setSegmentDeparture(2);
        trip.setSegmentTransit(2);
        trip.setSegmentArrival(2);
        if (service < 1) {
            trip.setSegmentService(1);
        }
        tripMapper.updateById(trip);

        applySegmentRow(tripId, "DEPARTURE", 2, null, null);
        applySegmentRow(tripId, "TRANSIT", 2, null, null);
        applySegmentRow(tripId, "ARRIVAL", 2, "VOLUNTEER", userId);
        applySegmentRow(tripId, "SERVICE", Math.max(service, 1), "VOLUNTEER", userId);

        String vName = volunteerDisplayName(trip);
        String hint = remainingPrepHint(trip.getId());
        notificationService.sendSystemNotification(trip.getBlindUserId(),
                "已汇合",
                "志愿者" + vName + "已在" + trip.getDestName() + "门口接到你，办事开始。" + hint,
                trip.getId(), "TRIP");
        notifyActiveFamilies(trip, "已汇合",
                "志愿者已在" + trip.getDestName() + "门口接到你的家人，开始协助办事。");

        return fillNames(toResponse(trip));
    }

    /**
     * 志愿者接单
     */
    @Transactional
    public TripResponse acceptTrip(Long tripId, Long volunteerId) {
        // 仅志愿者角色可接单（防盲人/亲友误接）
        User actor = userMapper.selectById(volunteerId);
        if (actor == null || !"VOLUNTEER".equals(actor.getRole())) {
            throw new BusinessException("仅志愿者可以接单");
        }
        Trip trip = tripMapper.selectById(tripId);
        if (trip == null) {
            throw new BusinessException("任务不存在");
        }
        if (!"PENDING".equals(trip.getStatus())) {
            throw new BusinessException("任务已被接单或已过期");
        }
        trip.setVolunteerId(volunteerId);
        trip.setStatus("MATCHED");
        tripMapper.updateById(trip);

        notificationService.sendSystemNotification(trip.getBlindUserId(),
                "志愿者已接单", "您的出行任务已被接单，志愿者将按时到达",
                trip.getId(), "TRIP");
        notifyActiveFamilies(trip, "志愿者已接单",
                "你的家人前往" + trip.getDestName() + "的行程已有志愿者接单。");

        return fillNames(toResponse(trip));
    }

    /**
     * 查询任务列表（盲人看自己的）
     */
    public PageResult<TripResponse> listByBlindUser(Long blindUserId, int page, int size) {
        LambdaQueryWrapper<Trip> qw = new LambdaQueryWrapper<Trip>()
                .eq(Trip::getBlindUserId, blindUserId)
                .orderByDesc(Trip::getCreatedAt);
        Page<Trip> pg = tripMapper.selectPage(new Page<>(page, size), qw);

        List<TripResponse> rows = batchFillNames(pg.getRecords());
        return PageResult.of(pg.getTotal(), page, size, rows);
    }

    /**
     * 查询任务列表（志愿者看可接的）。
     * 排序用 createdAt：Postgres 里 ORDER BY scheduled_time DESC 会把 NULL 排最前（很多任务无预约时间）。
     */
    public PageResult<TripResponse> listAvailable(int page, int size) {
        LambdaQueryWrapper<Trip> qw = new LambdaQueryWrapper<Trip>()
                .eq(Trip::getStatus, "PENDING")
                .orderByDesc(Trip::getCreatedAt);
        Page<Trip> pg = tripMapper.selectPage(new Page<>(page, size), qw);

        List<TripResponse> rows = batchFillNames(pg.getRecords());
        return PageResult.of(pg.getTotal(), page, size, rows);
    }

    /**
     * 查询志愿者自己接过的任务（含历史），进行中优先。
     * 志愿者端"我的任务"列表。
     */
    public PageResult<TripResponse> listByVolunteer(Long volunteerId, int page, int size) {
        LambdaQueryWrapper<Trip> qw = new LambdaQueryWrapper<Trip>()
                .eq(Trip::getVolunteerId, volunteerId)
                .orderByDesc(Trip::getCreatedAt);
        Page<Trip> pg = tripMapper.selectPage(new Page<>(page, size), qw);
        List<TripResponse> rows = batchFillNames(pg.getRecords());
        // 进行中（MATCHED/IN_PROGRESS）置顶，再按状态排
        rows.sort(Comparator
                .comparingInt((TripResponse t) -> isOngoing(t.getStatus()) ? 0 : 1)
                .thenComparing(TripResponse::getStatus));
        return PageResult.of(pg.getTotal(), page, size, rows);
    }

    private boolean isOngoing(String status) {
        return "MATCHED".equals(status) || "IN_PROGRESS".equals(status);
    }

    /**
     * 查询正在进行的任务
     */
    public PageResult<TripResponse> listActive(int page, int size) {
        LambdaQueryWrapper<Trip> qw = new LambdaQueryWrapper<Trip>()
                .in(Trip::getStatus, "MATCHED", "IN_PROGRESS")
                .orderByAsc(Trip::getScheduledTime);
        Page<Trip> pg = tripMapper.selectPage(new Page<>(page, size), qw);

        List<TripResponse> rows = batchFillNames(pg.getRecords());
        return PageResult.of(pg.getTotal(), page, size, rows);
    }

    /**
     * 获取任务详情
     */
    public TripResponse getDetail(Long userId, Long tripId) {
        Trip trip = requireTrip(tripId);
        assertCanView(userId, trip);
        return fillNames(toResponse(trip));
    }

    /**
     * 管理员全量查询（含筛选）
     */
    public PageResult<TripResponse> listAll(int page, int size, String status) {
        LambdaQueryWrapper<Trip> qw = new LambdaQueryWrapper<>();
        if (status != null) qw.eq(Trip::getStatus, status);
        qw.orderByDesc(Trip::getCreatedAt);
        Page<Trip> pg = tripMapper.selectPage(new Page<>(page, size), qw);
        List<TripResponse> rows = batchFillNames(pg.getRecords());
        return PageResult.of(pg.getTotal(), page, size, rows);
    }

    /**
     * 管理员取消行程
     */
    @Transactional
    public TripResponse cancelByAdmin(Long tripId, String reason) {
        Trip trip = tripMapper.selectById(tripId);
        if (trip == null) throw new BusinessException("任务不存在");
        trip.setStatus("CANCELLED");
        trip.setCancelReason("管理员取消：" + reason);
        tripMapper.updateById(trip);

        // 通知盲人和志愿者
        notificationService.sendSystemNotification(trip.getBlindUserId(),
                "行程已取消", "管理员取消了您的行程。原因：" + reason, trip.getId(), "TRIP");
        if (trip.getVolunteerId() != null) {
            notificationService.sendSystemNotification(trip.getVolunteerId(),
                    "行程已取消", "任务 " + trip.getTripNo() + " 已被管理员取消", trip.getId(), "TRIP");
        }

        return fillNames(toResponse(trip));
    }

    /**
     * 管理员改派志愿者
     */
    @Transactional
    public TripResponse reassignVolunteer(Long tripId, Long newVolunteerId) {
        Trip trip = tripMapper.selectById(tripId);
        if (trip == null) throw new BusinessException("任务不存在");
        Long oldVolunteerId = trip.getVolunteerId();
        trip.setVolunteerId(newVolunteerId);
        trip.setStatus("MATCHED");
        tripMapper.updateById(trip);

        // 通知新志愿者
        notificationService.sendSystemNotification(newVolunteerId,
                "新任务分配", "管理员为您分配了任务 " + trip.getTripNo() + "，请查看", trip.getId(), "TRIP");
        // 通知旧志愿者
        if (oldVolunteerId != null) {
            notificationService.sendSystemNotification(oldVolunteerId,
                    "任务已改派", "任务 " + trip.getTripNo() + " 已改派给其他志愿者", trip.getId(), "TRIP");
        }
        // 通知盲人
        notificationService.sendSystemNotification(trip.getBlindUserId(),
                "志愿者已更新", "管理员为您重新分配了志愿者", trip.getId(), "TRIP");

        return fillNames(toResponse(trip));
    }

    /**
     * 更新四段进度
     */
    @Transactional
    public void updateSegment(Long userId, Long tripId, String segmentType, int progress) {
        Trip trip = requireTrip(tripId);
        assertCanMutate(userId, trip);
        int prevArrival = trip.getSegmentArrival() == null ? 0 : trip.getSegmentArrival();

        switch (segmentType) {
            case "DEPARTURE" -> trip.setSegmentDeparture(progress);
            case "TRANSIT"   -> trip.setSegmentTransit(progress);
            case "ARRIVAL"   -> trip.setSegmentArrival(progress);
            case "SERVICE"   -> trip.setSegmentService(progress);
        }
        tripMapper.updateById(trip);
        applySegmentRow(tripId, segmentType, progress, null, null);

        // 盲人自己确认到达：通知亲友和志愿者「已到门口」，不等于已经汇合
        if ("ARRIVAL".equals(segmentType) && progress == 2 && prevArrival < 2
                && userId.equals(trip.getBlindUserId())) {
            notifyActiveFamilies(trip, "已到达门口",
                    "你的家人已到达" + trip.getDestName() + "门口，正在等待接应。");
            if (trip.getVolunteerId() != null) {
                notificationService.sendSystemNotification(trip.getVolunteerId(),
                        "盲人已到达门口",
                        "请到" + trip.getDestName() + "门口接应。",
                        trip.getId(), "TRIP");
            }
        }
    }

    /**
     * 查询盲人当前进行中的行程（PENDING/MATCHED/IN_PROGRESS），亲友端展示用。
     * 含 PENDING：语音向导建单即 PENDING（跳高德自行导航，无志愿者匹配环节），亲友端要能看到「正在出发」。
     */
    public TripResponse getActiveTrip(Long blindUserId) {
        LambdaQueryWrapper<Trip> qw = new LambdaQueryWrapper<Trip>()
                .eq(Trip::getBlindUserId, blindUserId)
                .in(Trip::getStatus, "PENDING", "MATCHED", "IN_PROGRESS")
                .orderByDesc(Trip::getCreatedAt)
                .last("LIMIT 1");
        Trip trip = tripMapper.selectOne(qw);
        return trip == null ? null : fillNames(toResponse(trip));
    }

    /**
     * 盲人是否处于 SOS 求助状态（进行中且已触发过）
     */
    public boolean isSosActive(Long blindUserId) {
        return tripMapper.selectCount(new LambdaQueryWrapper<Trip>()
                .eq(Trip::getBlindUserId, blindUserId)
                .eq(Trip::getSosTriggered, true)
                .in(Trip::getStatus, "PENDING", "MATCHED", "IN_PROGRESS")) > 0;
    }

    /**
     * 触发 SOS 紧急求助（仅本人可操作，幂等）。
     * 1) 校验行程归属；2) 置 sosTriggered/sosTime；3) 写 sos_alerts；
     * 4) 通知亲友/志愿者/管理员/本人。
     */
    @Transactional
    public TripResponse triggerSos(Long tripId, Long userId, SosRequest request) {
        Trip trip = tripMapper.selectById(tripId);
        if (trip == null) {
            throw new BusinessException("任务不存在");
        }
        if (!userId.equals(trip.getBlindUserId())) {
            throw new BusinessException("无权操作该任务");
        }

        // 幂等：已触发过则不再重复告警
        if (!Boolean.TRUE.equals(trip.getSosTriggered())) {
            trip.setSosTriggered(true);
            trip.setSosTime(LocalDateTime.now());
            tripMapper.updateById(trip);

            SosAlert alert = SosAlert.builder()
                    .tripId(tripId)
                    .userId(userId)
                    .status("ACTIVE")
                    .build();
            sosAlertMapper.insert(alert);
            if (request != null && request.getLng() != null && request.getLat() != null) {
                sosAlertMapper.updateLocation(alert.getId(), request.getLng(), request.getLat());
            }
        }

        String remark = (request != null && request.getRemark() != null) ? request.getRemark() : "用户紧急求助";
        String tripNo = trip.getTripNo();
        String dest = trip.getDestName();

        // 通知所有绑定亲友（不只 trip.familyUserId 单个，防多亲友绑定遗漏）
        List<FamilyBinding> bindings = familyBindingMapper.selectList(
                new LambdaQueryWrapper<FamilyBinding>()
                        .eq(FamilyBinding::getBlindUserId, trip.getBlindUserId())
                        .eq(FamilyBinding::getStatus, FamilyBinding.STATUS_ACTIVE));
        for (FamilyBinding binding : bindings) {
            notificationService.sendSystemNotification(binding.getFamilyUserId(),
                    "紧急求助", "你的家人正前往" + dest + "，已触发紧急求助！" + remark,
                    tripId, "SOS");
        }
        // 通知志愿者
        if (trip.getVolunteerId() != null) {
            notificationService.sendSystemNotification(trip.getVolunteerId(),
                    "紧急求助", "任务 " + tripNo + " 的盲人用户已触发紧急求助！" + remark,
                    tripId, "SOS");
        }
        // 通知所有管理员
        List<User> admins = userMapper.selectList(
                new LambdaQueryWrapper<User>().eq(User::getRole, "ADMIN"));
        for (User admin : admins) {
            notificationService.sendSystemNotification(admin.getId(),
                    "SOS 告警", "用户行程 " + tripNo + " 触发紧急求助，请关注处理",
                    tripId, "SOS");
        }
        // 通知盲人本人（确认已发出）
        notificationService.sendSystemNotification(userId,
                "求助已发送", "已通知你的亲友和平台，请保持手机畅通",
                tripId, "SOS");

        return fillNames(toResponse(trip));
    }

    private Trip requireTrip(Long tripId) {
        Trip trip = tripMapper.selectById(tripId);
        if (trip == null) {
            throw new BusinessException("任务不存在");
        }
        return trip;
    }

    private void notifyActiveFamilies(Trip trip, String title, String content) {
        List<FamilyBinding> bindings = familyBindingMapper.selectList(
                new LambdaQueryWrapper<FamilyBinding>()
                        .eq(FamilyBinding::getBlindUserId, trip.getBlindUserId())
                        .eq(FamilyBinding::getStatus, FamilyBinding.STATUS_ACTIVE));
        for (FamilyBinding binding : bindings) {
            notificationService.sendSystemNotification(binding.getFamilyUserId(),
                    title, content, trip.getId(), "TRIP");
        }
    }

    private void applySegmentRow(Long tripId, String segmentType, int progress, String helperType, Long helperId) {
        TripSegment seg = segmentMapper.selectOne(new LambdaQueryWrapper<TripSegment>()
                .eq(TripSegment::getTripId, tripId)
                .eq(TripSegment::getSegmentType, segmentType));
        if (seg == null) {
            return;
        }
        if (progress >= 1 && seg.getStartTime() == null) {
            seg.setStartTime(LocalDateTime.now());
        }
        if (progress == 2) {
            seg.setStatus("COMPLETED");
            seg.setEndTime(LocalDateTime.now());
        } else if (progress == 1) {
            seg.setStatus("IN_PROGRESS");
        } else {
            seg.setStatus("PENDING");
        }
        if (helperType != null) {
            seg.setHelperType(helperType);
            seg.setHelperId(helperId);
        }
        segmentMapper.updateById(seg);
    }

    private String volunteerDisplayName(Trip trip) {
        if (trip.getVolunteerId() == null) {
            return "志愿者";
        }
        User volunteer = userMapper.selectById(trip.getVolunteerId());
        if (volunteer != null && volunteer.getRealName() != null && !volunteer.getRealName().isBlank()) {
            return volunteer.getRealName();
        }
        return "志愿者";
    }

    private String remainingPrepHint(Long tripId) {
        ErrandPrep prep = errandPrepMapper.selectOne(new LambdaQueryWrapper<ErrandPrep>()
                .eq(ErrandPrep::getTripId, tripId)
                .last("LIMIT 1"));
        if (prep == null) {
            return "";
        }
        List<String> items = parseJsonList(prep.getItems());
        if (items.isEmpty()) {
            return "";
        }
        Set<String> checked = new HashSet<>(parseJsonList(prep.getCheckedItems()));
        List<String> left = items.stream().filter(i -> !checked.contains(i)).toList();
        if (left.isEmpty()) {
            return "材料已核验，按现场流程协助办事。";
        }
        int n = Math.min(5, left.size());
        String shown = String.join("、", left.subList(0, n));
        if (left.size() > 5) {
            shown += "等";
        }
        return "请核验：" + shown + "。";
    }

    private List<String> parseJsonList(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        try {
            return JSONUtil.toList(json, String.class);
        } catch (Exception e) {
            return List.of();
        }
    }

    private User requireActor(Long userId) {
        User actor = userMapper.selectById(userId);
        if (actor == null) {
            throw new BusinessException(401, "用户不存在");
        }
        return actor;
    }

    private boolean isActiveFamily(Long familyUserId, Long blindUserId) {
        return familyBindingMapper.selectCount(new LambdaQueryWrapper<FamilyBinding>()
                .eq(FamilyBinding::getFamilyUserId, familyUserId)
                .eq(FamilyBinding::getBlindUserId, blindUserId)
                .eq(FamilyBinding::getStatus, FamilyBinding.STATUS_ACTIVE)) > 0;
    }

    private boolean canViewTrip(Long userId, User actor, Trip trip) {
        if ("ADMIN".equals(actor.getRole())) {
            return true;
        }
        if (userId.equals(trip.getBlindUserId())) {
            return true;
        }
        if (trip.getVolunteerId() != null && userId.equals(trip.getVolunteerId())) {
            return true;
        }
        // 接单大厅：志愿者可查看待接任务详情
        if ("VOLUNTEER".equals(actor.getRole()) && "PENDING".equals(trip.getStatus())) {
            return true;
        }
        return isActiveFamily(userId, trip.getBlindUserId());
    }

    private boolean canMutateTrip(Long userId, User actor, Trip trip) {
        if ("ADMIN".equals(actor.getRole())) {
            return true;
        }
        if (userId.equals(trip.getBlindUserId())) {
            return true;
        }
        return trip.getVolunteerId() != null && userId.equals(trip.getVolunteerId());
    }

    public Trip requireViewable(Long userId, Long tripId) {
        Trip trip = requireTrip(tripId);
        assertCanView(userId, trip);
        return trip;
    }

    public Trip requireMutable(Long userId, Long tripId) {
        Trip trip = requireTrip(tripId);
        assertCanMutate(userId, trip);
        return trip;
    }

    private void assertCanView(Long userId, Trip trip) {
        if (!canViewTrip(userId, requireActor(userId), trip)) {
            throw new BusinessException(403, "无权查看该行程");
        }
    }

    private void assertCanMutate(Long userId, Trip trip) {
        if (!canMutateTrip(userId, requireActor(userId), trip)) {
            throw new BusinessException(403, "无权操作该行程");
        }
    }

    private TripResponse toResponse(Trip trip) {
        return TripResponse.builder()
                .id(trip.getId())
                .tripNo(trip.getTripNo())
                .blindUserId(trip.getBlindUserId())
                .volunteerId(trip.getVolunteerId())
                .familyUserId(trip.getFamilyUserId())
                .originName(trip.getOriginName())
                .destName(trip.getDestName())
                .placeId(trip.getPlaceId())
                .purpose(trip.getPurpose())
                .transportType(trip.getTransportType())
                .segmentDeparture(trip.getSegmentDeparture())
                .segmentTransit(trip.getSegmentTransit())
                .segmentArrival(trip.getSegmentArrival())
                .segmentService(trip.getSegmentService())
                .status(trip.getStatus())
                .scheduledTime(trip.getScheduledTime())
                .startTime(trip.getStartTime())
                .endTime(trip.getEndTime())
                .etaTime(trip.getEtaTime())
                .sosTriggered(Boolean.TRUE.equals(trip.getSosTriggered()))
                .sosTime(trip.getSosTime())
                .createdAt(trip.getCreatedAt())
                .build();
    }

    /**
     * 单条填充关联名称
     */
    private TripResponse fillNames(TripResponse resp) {
        if (resp.getBlindUserId() != null) {
            User u = userMapper.selectById(resp.getBlindUserId());
            if (u != null) resp.setBlindUserName(u.getRealName());
        }
        if (resp.getVolunteerId() != null) {
            User u = userMapper.selectById(resp.getVolunteerId());
            if (u != null) resp.setVolunteerName(u.getRealName());
        }
        if (resp.getPlaceId() != null) {
            Place p = placeMapper.selectById(resp.getPlaceId());
            if (p != null) resp.setPlaceName(p.getName());
        }
        return resp;
    }

    /**
     * 批量填充关联名称（避免 N+1 查询）
     */
    private List<TripResponse> batchFillNames(List<Trip> trips) {
        // 收集所有需要查询的 ID
        Set<Long> userIds = new HashSet<>();
        Set<Long> placeIds = new HashSet<>();
        for (Trip t : trips) {
            if (t.getBlindUserId() != null) userIds.add(t.getBlindUserId());
            if (t.getVolunteerId() != null) userIds.add(t.getVolunteerId());
            if (t.getPlaceId() != null) placeIds.add(t.getPlaceId());
        }

        // 批量查询
        Map<Long, String> nameMap = new HashMap<>();
        if (!userIds.isEmpty()) {
            userMapper.selectBatchIds(userIds).forEach(u -> nameMap.put(u.getId(), u.getRealName()));
        }
        Map<Long, String> placeNameMap = new HashMap<>();
        if (!placeIds.isEmpty()) {
            placeMapper.selectBatchIds(placeIds).forEach(p -> placeNameMap.put(p.getId(), p.getName()));
        }

        // 构建响应
        return trips.stream().map(t -> {
            TripResponse resp = toResponse(t);
            resp.setBlindUserName(nameMap.getOrDefault(t.getBlindUserId(), null));
            resp.setVolunteerName(nameMap.getOrDefault(t.getVolunteerId(), null));
            resp.setPlaceName(placeNameMap.getOrDefault(t.getPlaceId(), null));
            return resp;
        }).collect(Collectors.toList());
    }

    /**
     * 状态码 → 中文
     */
    private String toStatusText(String status) {
        return switch (status) {
            case "PENDING" -> "待接单";
            case "MATCHED" -> "已匹配";
            case "IN_PROGRESS" -> "进行中";
            case "COMPLETED" -> "已完成";
            case "CANCELLED" -> "已取消";
            default -> status;
        };
    }
}
