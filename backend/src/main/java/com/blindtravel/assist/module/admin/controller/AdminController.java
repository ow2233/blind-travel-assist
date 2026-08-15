package com.blindtravel.assist.module.admin.controller;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.blindtravel.assist.common.PageResult;
import com.blindtravel.assist.common.Result;
import com.blindtravel.assist.module.admin.entity.Complaint;
import com.blindtravel.assist.module.admin.repository.ComplaintMapper;
import com.blindtravel.assist.module.admin.service.AdminService;
import com.blindtravel.assist.module.auth.dto.UserPublicVO;
import com.blindtravel.assist.module.auth.entity.User;
import com.blindtravel.assist.module.auth.repository.UserMapper;
import com.blindtravel.assist.module.notification.service.NotificationService;
import com.blindtravel.assist.module.place.entity.Place;
import com.blindtravel.assist.module.place.repository.PlaceMapper;
import com.blindtravel.assist.module.trip.dto.TripResponse;
import com.blindtravel.assist.module.trip.entity.SosAlert;
import com.blindtravel.assist.module.trip.entity.Trip;
import com.blindtravel.assist.module.trip.repository.SosAlertMapper;
import com.blindtravel.assist.module.trip.repository.TripMapper;
import com.blindtravel.assist.module.trip.service.TripService;
import com.blindtravel.assist.module.volunteer.dto.VolunteerAuditRequest;
import com.blindtravel.assist.module.volunteer.dto.VolunteerProfileResponse;
import com.blindtravel.assist.module.volunteer.entity.VolunteerProfile;
import com.blindtravel.assist.module.volunteer.repository.VolunteerProfileMapper;
import com.blindtravel.assist.module.volunteer.service.VolunteerService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * 管理端接口（需要 ADMIN 角色）
 */
@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
public class AdminController {

    private final AdminService adminService;
    private final VolunteerService volunteerService;
    private final TripService tripService;
    private final UserMapper userMapper;
    private final TripMapper tripMapper;
    private final PlaceMapper placeMapper;
    private final VolunteerProfileMapper volunteerProfileMapper;
    private final ComplaintMapper complaintMapper;
    private final NotificationService notificationService;
    private final SosAlertMapper sosAlertMapper;

    /**
     * 数据总览
     */
    @GetMapping("/dashboard")
    public Result<Map<String, Object>> dashboard() {
        return Result.ok(adminService.getDashboard());
    }

    /**
     * 用户列表
     */
    @GetMapping("/users")
    public Result<PageResult<UserPublicVO>> users(@RequestParam(defaultValue = "1") int page,
                                           @RequestParam(defaultValue = "20") int size,
                                           @RequestParam(required = false) String role) {
        LambdaQueryWrapper<User> qw = new LambdaQueryWrapper<>();
        if (role != null) qw.eq(User::getRole, role);
        qw.orderByDesc(User::getCreatedAt);
        Page<User> pg = userMapper.selectPage(new Page<>(page, size), qw);
        List<UserPublicVO> rows = pg.getRecords().stream().map(UserPublicVO::from).toList();
        return Result.ok(PageResult.of(pg.getTotal(), page, size, rows));
    }

    /**
     * 冻结/解冻用户
     */
    @PutMapping("/users/{userId}/status")
    public Result<Void> toggleUserStatus(@PathVariable Long userId, @RequestParam int status) {
        User user = userMapper.selectById(userId);
        if (user != null) {
            user.setStatus(status);
            userMapper.updateById(user);
        }
        return Result.ok();
    }

    /**
     * 志愿者审核列表
     */
    @GetMapping("/volunteers/pending")
    public Result<PageResult<VolunteerProfileResponse>> pendingVolunteers(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size) {
        return Result.ok(volunteerService.listByStatus("PENDING", page, size));
    }

    // auditVolunteer 已合并到文件末尾（增加通知功能）

    /**
     * 进行中的任务
     */
    @GetMapping("/trips/active")
    public Result<PageResult<TripResponse>> activeTrips(@RequestParam(defaultValue = "1") int page,
                                                         @RequestParam(defaultValue = "20") int size) {
        return Result.ok(tripService.listActive(page, size));
    }

    // ============================================================
    // 用户详情
    // ============================================================

    /**
     * 用户详情（含关联统计）
     */
    @GetMapping("/users/{userId}")
    public Result<Map<String, Object>> userDetail(@PathVariable Long userId) {
        User user = userMapper.selectById(userId);
        if (user == null) return Result.notFound("用户不存在");

        Map<String, Object> detail = new HashMap<>();
        detail.put("user", UserPublicVO.from(user));

        // 如果是志愿者，补充志愿者资料
        if ("VOLUNTEER".equals(user.getRole())) {
            VolunteerProfile vp = volunteerProfileMapper.selectOne(
                    new LambdaQueryWrapper<VolunteerProfile>().eq(VolunteerProfile::getUserId, userId));
            detail.put("volunteerProfile", vp);
        }

        // 统计：出行次数、SOS 次数
        long tripCount = tripMapper.selectCount(
                new LambdaQueryWrapper<Trip>().eq(Trip::getBlindUserId, userId));
        long sosCount = tripMapper.selectCount(
                new LambdaQueryWrapper<Trip>().eq(Trip::getBlindUserId, userId).eq(Trip::getSosTriggered, true));
        detail.put("tripCount", tripCount);
        detail.put("sosCount", sosCount);

        return Result.ok(detail);
    }

    // ============================================================
    // Trip 干预
    // ============================================================

    /**
     * 管理员取消行程
     */
    @PutMapping("/trips/{tripId}/cancel")
    public Result<TripResponse> cancelTrip(@PathVariable Long tripId,
                                           @RequestParam(defaultValue = "管理员操作") String reason) {
        return Result.ok(tripService.cancelByAdmin(tripId, reason));
    }

    /**
     * 管理员改派志愿者
     */
    @PutMapping("/trips/{tripId}/reassign")
    public Result<TripResponse> reassignVolunteer(@PathVariable Long tripId,
                                                   @RequestParam Long volunteerId) {
        return Result.ok(tripService.reassignVolunteer(tripId, volunteerId));
    }

    /**
     * 全部 trip 列表（含筛选，管理员用）
     */
    @GetMapping("/trips")
    public Result<PageResult<TripResponse>> allTrips(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String status) {
        return Result.ok(tripService.listAll(page, size, status));
    }

    // ============================================================
    // 场所管理 CRUD
    // ============================================================

    /**
     * 场所列表（管理员，含未启用的）
     */
    @GetMapping("/places")
    public Result<PageResult<Place>> places(@RequestParam(defaultValue = "1") int page,
                                             @RequestParam(defaultValue = "20") int size,
                                             @RequestParam(required = false) String category) {
        LambdaQueryWrapper<Place> qw = new LambdaQueryWrapper<>();
        if (category != null) qw.eq(Place::getCategory, category);
        qw.orderByDesc(Place::getPriority).orderByAsc(Place::getName);
        Page<Place> pg = placeMapper.selectPage(new Page<>(page, size), qw);
        return Result.ok(PageResult.of(pg.getTotal(), page, size, pg.getRecords()));
    }

    /**
     * 新增场所
     */
    @PostMapping("/places")
    public Result<Place> createPlace(@RequestBody Place place) {
        place.setId(null);
        placeMapper.insert(place);
        return Result.ok(place);
    }

    /**
     * 更新场所
     */
    @PutMapping("/places/{id}")
    public Result<Place> updatePlace(@PathVariable Long id, @RequestBody Place place) {
        Place existing = placeMapper.selectById(id);
        if (existing == null) return Result.notFound("场所不存在");
        place.setId(id);
        placeMapper.updateById(place);
        return Result.ok(placeMapper.selectById(id));
    }

    /**
     * 切换场所状态
     */
    @PutMapping("/places/{id}/status")
    public Result<Void> togglePlaceStatus(@PathVariable Long id, @RequestParam int status) {
        Place place = placeMapper.selectById(id);
        if (place != null) {
            place.setStatus(status);
            placeMapper.updateById(place);
        }
        return Result.ok();
    }

    // ============================================================
    // SOS 告警
    // ============================================================

    /**
     * SOS 告警列表
     */
    @GetMapping("/sos-alerts")
    public Result<Map<String, Object>> sosAlerts(@RequestParam(defaultValue = "1") int page,
                                                  @RequestParam(defaultValue = "20") int size) {
        // 从 trips 表查 SOS 触发的记录
        LambdaQueryWrapper<Trip> qw = new LambdaQueryWrapper<Trip>()
                .eq(Trip::getSosTriggered, true)
                .orderByDesc(Trip::getSosTime);
        Page<Trip> pg = tripMapper.selectPage(new Page<>(page, size), qw);

        // 批量查各行程最近一条 sos_alerts（含录音存证字段）
        List<Long> tripIds = pg.getRecords().stream().map(Trip::getId).toList();
        Map<Long, SosAlert> alertMap = tripIds.isEmpty() ? Map.of() :
                sosAlertMapper.selectList(new LambdaQueryWrapper<SosAlert>()
                                .in(SosAlert::getTripId, tripIds))
                        .stream()
                        .collect(Collectors.toMap(SosAlert::getTripId, a -> a, (a, b) -> a));

        Map<String, Object> result = new HashMap<>();
        result.put("total", pg.getTotal());
        result.put("page", page);
        result.put("size", size);
        result.put("rows", pg.getRecords().stream().map(t -> {
            Map<String, Object> alert = new HashMap<>();
            alert.put("tripId", t.getId());
            alert.put("tripNo", t.getTripNo());
            alert.put("userId", t.getBlindUserId());
            User u = userMapper.selectById(t.getBlindUserId());
            alert.put("userName", u != null ? u.getRealName() : "—");
            alert.put("sosTime", t.getSosTime());
            alert.put("destName", t.getDestName());
            alert.put("status", t.getStatus());
            SosAlert sa = alertMap.get(t.getId());
            alert.put("hasAudio", sa != null && StringUtils.hasText(sa.getAudioUrl()));
            alert.put("audioUrl", sa != null ? sa.getAudioUrl() : null);
            alert.put("audioDuration", sa != null ? sa.getAudioDuration() : null);
            return alert;
        }).toList());
        return Result.ok(result);
    }

    // ============================================================
    // 投诉举报
    // ============================================================

    /**
     * 投诉列表
     */
    @GetMapping("/complaints")
    public Result<PageResult<Complaint>> complaints(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String status) {
        LambdaQueryWrapper<Complaint> qw = new LambdaQueryWrapper<>();
        if (status != null) qw.eq(Complaint::getStatus, status);
        qw.orderByDesc(Complaint::getCreatedAt);
        Page<Complaint> pg = complaintMapper.selectPage(new Page<>(page, size), qw);
        return Result.ok(PageResult.of(pg.getTotal(), page, size, pg.getRecords()));
    }

    /**
     * 处理投诉
     */
    @PutMapping("/complaints/{id}/handle")
    public Result<Void> handleComplaint(@PathVariable Long id,
                                         @RequestParam String result,
                                         @RequestParam(required = false, defaultValue = "") String remark) {
        Complaint complaint = complaintMapper.selectById(id);
        if (complaint == null) return Result.notFound("投诉不存在");

        complaint.setStatus("RESOLVED");
        complaint.setHandleResult(result);
        complaint.setHandleRemark(remark);
        complaint.setHandledAt(LocalDateTime.now());
        complaintMapper.updateById(complaint);

        // 通知投诉人
        notificationService.sendSystemNotification(complaint.getComplainantId(),
                "投诉处理结果", "您的投诉已处理，结果：" + toResultText(result) + "。" + remark,
                complaint.getId(), "COMPLAINT");

        return Result.ok();
    }

    /**
     * 审核志愿者（增强版：加通知）
     */
    @PutMapping("/volunteers/{profileId}/audit")
    public Result<Void> auditVolunteer(@PathVariable Long profileId,
                                        @Valid @RequestBody VolunteerAuditRequest request) {
        volunteerService.audit(profileId, request.getStatus(), request.getRemark());

        // 通知志愿者审核结果
        VolunteerProfile vp = volunteerProfileMapper.selectById(profileId);
        if (vp != null) {
            String title = "APPROVED".equals(request.getStatus()) ? "志愿者审核通过" : "志愿者审核未通过";
            String content = "APPROVED".equals(request.getStatus())
                    ? "恭喜！您的志愿者申请已通过审核，现在可以开始接单了。"
                    : "很遗憾，您的志愿者申请未通过审核。原因：" + request.getRemark();
            notificationService.sendSystemNotification(vp.getUserId(), title, content, profileId, "AUDIT");
        }

        return Result.ok();
    }

    private String toResultText(String result) {
        return switch (result) {
            case "WARNING" -> "警告";
            case "SUSPEND" -> "暂停服务";
            case "BAN" -> "封禁";
            case "CLOSE" -> "结案";
            default -> result;
        };
    }
}
