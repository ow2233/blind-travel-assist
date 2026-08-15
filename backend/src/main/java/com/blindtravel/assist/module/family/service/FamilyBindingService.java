package com.blindtravel.assist.module.family.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blindtravel.assist.common.PageResult;
import com.blindtravel.assist.common.exception.BusinessException;
import com.blindtravel.assist.module.auth.entity.User;
import com.blindtravel.assist.module.auth.repository.UserMapper;
import com.blindtravel.assist.module.family.dto.BindRequest;
import com.blindtravel.assist.module.family.dto.FamilyBindingVO;
import com.blindtravel.assist.module.family.dto.IncomingBindingVO;
import com.blindtravel.assist.module.family.entity.FamilyBinding;
import com.blindtravel.assist.module.family.repository.FamilyBindingMapper;
import com.blindtravel.assist.module.notification.service.NotificationService;
import com.blindtravel.assist.module.trip.dto.TripResponse;
import com.blindtravel.assist.module.trip.service.TripService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

/**
 * 亲友绑定服务。绑定需盲人确认后才生效（ACTIVE），待确认不能看位置/行程。
 */
@Service
@RequiredArgsConstructor
public class FamilyBindingService {

    private final FamilyBindingMapper familyBindingMapper;
    private final UserMapper userMapper;
    private final TripService tripService;
    private final NotificationService notificationService;

    /**
     * 亲友发起绑定（按手机号）。已生效则幂等返回；已拒绝可再次申请。
     */
    @Transactional
    public FamilyBindingVO bind(Long familyUserId, BindRequest request) {
        User family = userMapper.selectById(familyUserId);
        if (family == null) {
            throw new BusinessException("用户不存在");
        }
        User blind = userMapper.findByPhone(request.getBlindPhone());
        if (blind == null) {
            throw new BusinessException("该手机号未注册");
        }
        if (!"BLIND".equals(blind.getRole())) {
            throw new BusinessException("该账号不是盲人用户，无法绑定");
        }
        if (familyUserId.equals(blind.getId())) {
            throw new BusinessException("不能绑定自己");
        }
        FamilyBinding exist = familyBindingMapper.selectOne(new LambdaQueryWrapper<FamilyBinding>()
                .eq(FamilyBinding::getFamilyUserId, familyUserId)
                .eq(FamilyBinding::getBlindUserId, blind.getId()));
        if (exist != null && FamilyBinding.STATUS_ACTIVE.equals(exist.getStatus())) {
            return buildVO(exist, true);
        }
        if (exist != null && FamilyBinding.STATUS_PENDING.equals(exist.getStatus())) {
            return buildVO(exist, false);
        }

        FamilyBinding binding;
        if (exist != null) {
            exist.setRelation(request.getRelation());
            exist.setStatus(FamilyBinding.STATUS_PENDING);
            familyBindingMapper.updateById(exist);
            binding = exist;
        } else {
            binding = FamilyBinding.builder()
                    .familyUserId(familyUserId)
                    .blindUserId(blind.getId())
                    .relation(request.getRelation())
                    .status(FamilyBinding.STATUS_PENDING)
                    .build();
            familyBindingMapper.insert(binding);
        }

        String familyName = family.getRealName() != null ? family.getRealName() : "亲友";
        notificationService.sendSystemNotification(blind.getId(),
                "亲友绑定申请",
                familyName + "申请绑定为你的亲友，请在首页确认后对方才能查看你的行程和位置。",
                binding.getId(), "FAMILY_BIND");
        return buildVO(binding, false);
    }

    /**
     * 亲友侧绑定列表（含待确认，不含已拒绝）。待确认不带行程/SOS。
     */
    public List<FamilyBindingVO> listBindings(Long familyUserId) {
        List<FamilyBinding> list = familyBindingMapper.selectList(new LambdaQueryWrapper<FamilyBinding>()
                .eq(FamilyBinding::getFamilyUserId, familyUserId)
                .ne(FamilyBinding::getStatus, FamilyBinding.STATUS_REJECTED)
                .orderByDesc(FamilyBinding::getCreatedAt));
        return list.stream()
                .map(b -> buildVO(b, FamilyBinding.STATUS_ACTIVE.equals(b.getStatus())))
                .collect(Collectors.toList());
    }

    /**
     * 盲人侧待确认申请。
     */
    public List<IncomingBindingVO> listIncoming(Long blindUserId) {
        List<FamilyBinding> list = familyBindingMapper.selectList(new LambdaQueryWrapper<FamilyBinding>()
                .eq(FamilyBinding::getBlindUserId, blindUserId)
                .eq(FamilyBinding::getStatus, FamilyBinding.STATUS_PENDING)
                .orderByDesc(FamilyBinding::getCreatedAt));
        return list.stream().map(this::toIncoming).collect(Collectors.toList());
    }

    @Transactional
    public void confirm(Long blindUserId, Long bindingId) {
        FamilyBinding binding = requireIncoming(blindUserId, bindingId);
        binding.setStatus(FamilyBinding.STATUS_ACTIVE);
        familyBindingMapper.updateById(binding);
        notificationService.sendSystemNotification(binding.getFamilyUserId(),
                "绑定已通过",
                "家人已同意你的绑定申请，现在可以查看行程和位置。",
                binding.getId(), "FAMILY_BIND");
    }

    @Transactional
    public void reject(Long blindUserId, Long bindingId) {
        FamilyBinding binding = requireIncoming(blindUserId, bindingId);
        binding.setStatus(FamilyBinding.STATUS_REJECTED);
        familyBindingMapper.updateById(binding);
        notificationService.sendSystemNotification(binding.getFamilyUserId(),
                "绑定未通过",
                "家人拒绝了你的绑定申请。",
                binding.getId(), "FAMILY_BIND");
    }

    /**
     * 解除绑定（亲友撤回申请或解除已生效绑定）
     */
    @Transactional
    public void unbind(Long familyUserId, Long blindUserId) {
        familyBindingMapper.delete(new LambdaQueryWrapper<FamilyBinding>()
                .eq(FamilyBinding::getFamilyUserId, familyUserId)
                .eq(FamilyBinding::getBlindUserId, blindUserId));
    }

    /**
     * 查看某盲人的行程（仅已确认绑定）
     */
    public PageResult<TripResponse> listBlindTrips(Long familyUserId, Long blindUserId, int page, int size) {
        if (!isBound(familyUserId, blindUserId)) {
            throw new BusinessException(403, "未绑定该盲人，无法查看");
        }
        return tripService.listByBlindUser(blindUserId, page, size);
    }

    public boolean isBound(Long familyUserId, Long blindUserId) {
        return familyBindingMapper.selectCount(new LambdaQueryWrapper<FamilyBinding>()
                .eq(FamilyBinding::getFamilyUserId, familyUserId)
                .eq(FamilyBinding::getBlindUserId, blindUserId)
                .eq(FamilyBinding::getStatus, FamilyBinding.STATUS_ACTIVE)) > 0;
    }

    /**
     * 查某个盲人被哪些已确认亲友绑定（SOS 多联系人通知等场景）
     */
    public List<Long> listBlindFamilyMembers(Long blindUserId) {
        List<FamilyBinding> list = familyBindingMapper.selectList(new LambdaQueryWrapper<FamilyBinding>()
                .eq(FamilyBinding::getBlindUserId, blindUserId)
                .eq(FamilyBinding::getStatus, FamilyBinding.STATUS_ACTIVE));
        return list.stream()
                .map(FamilyBinding::getFamilyUserId)
                .filter(id -> id != null)
                .distinct()
                .collect(Collectors.toList());
    }

    private FamilyBinding requireIncoming(Long blindUserId, Long bindingId) {
        FamilyBinding binding = familyBindingMapper.selectById(bindingId);
        if (binding == null) {
            throw new BusinessException("绑定申请不存在");
        }
        if (!blindUserId.equals(binding.getBlindUserId())) {
            throw new BusinessException(403, "无权处理该申请");
        }
        if (!FamilyBinding.STATUS_PENDING.equals(binding.getStatus())) {
            throw new BusinessException("该申请已处理");
        }
        return binding;
    }

    private IncomingBindingVO toIncoming(FamilyBinding b) {
        User family = userMapper.selectById(b.getFamilyUserId());
        return IncomingBindingVO.builder()
                .id(b.getId())
                .familyUserId(b.getFamilyUserId())
                .familyRealName(family != null ? family.getRealName() : "")
                .familyPhone(family != null ? family.getPhone() : "")
                .relation(b.getRelation())
                .status(b.getStatus())
                .createdAt(b.getCreatedAt())
                .build();
    }

    private FamilyBindingVO buildVO(FamilyBinding binding, boolean includeSensitive) {
        User blind = userMapper.selectById(binding.getBlindUserId());
        FamilyBindingVO.FamilyBindingVOBuilder builder = FamilyBindingVO.builder()
                .id(binding.getId())
                .blindUserId(binding.getBlindUserId())
                .realName(blind != null ? blind.getRealName() : "")
                .phone(blind != null ? blind.getPhone() : "")
                .disabilityType(blind != null ? blind.getDisabilityType() : null)
                .relation(binding.getRelation())
                .status(binding.getStatus());
        if (includeSensitive) {
            builder.activeTrip(tripService.getActiveTrip(binding.getBlindUserId()))
                    .sosActive(tripService.isSosActive(binding.getBlindUserId()));
        } else {
            builder.activeTrip(null).sosActive(false);
        }
        return builder.build();
    }
}
