package com.blindtravel.assist.module.place.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blindtravel.assist.module.place.entity.Place;
import com.blindtravel.assist.module.place.repository.PlaceMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

/**
 * 场所服务
 */
@Service
@RequiredArgsConstructor
public class PlaceService {

    private final PlaceMapper placeMapper;

    /**
     * 按类别查询场所
     */
    public List<Place> listByCategory(String category) {
        LambdaQueryWrapper<Place> qw = new LambdaQueryWrapper<Place>()
                .eq(category != null, Place::getCategory, category)
                .eq(Place::getStatus, 1)
                .orderByDesc(Place::getPriority);
        return placeMapper.selectList(qw);
    }

    /**
     * 查询附近场所（PostGIS 地理查询）
     */
    public List<Place> findNearby(double lng, double lat, int limit) {
        return placeMapper.findNearby(lng, lat, limit);
    }

    /**
     * 获取所有场所
     */
    public List<Place> listAll() {
        return placeMapper.selectList(
                new LambdaQueryWrapper<Place>().eq(Place::getStatus, 1).orderByDesc(Place::getPriority));
    }

    /**
     * 场所详情
     */
    public Place getById(Long id) {
        return placeMapper.selectById(id);
    }
}
