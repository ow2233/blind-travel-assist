package com.blindtravel.assist.module.trip.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blindtravel.assist.module.trip.entity.Trip;
import org.apache.ibatis.annotations.Mapper;

@Mapper
public interface TripMapper extends BaseMapper<Trip> {
}
