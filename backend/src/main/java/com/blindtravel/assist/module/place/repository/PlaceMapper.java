package com.blindtravel.assist.module.place.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blindtravel.assist.module.place.entity.Place;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;
import java.util.Map;

@Mapper
public interface PlaceMapper extends BaseMapper<Place> {

    /** 查找指定坐标附近的场所（PostGIS 地理查询） */
    @Select("""
        SELECT *, ST_Distance(location::geography, ST_SetSRID(ST_MakePoint(#{lng}, #{lat}), 4326)::geography) AS distance_m
        FROM places WHERE deleted = FALSE AND status = 1
        ORDER BY distance_m LIMIT #{limit}
    """)
    List<Place> findNearby(@Param("lng") double lng, @Param("lat") double lat, @Param("limit") int limit);

    /** 取场所坐标（WGS-84），返回 {lng, lat}，无则 null */
    @Select("SELECT ST_X(location) AS lng, ST_Y(location) AS lat FROM places WHERE id = #{id} AND deleted = FALSE")
    Map<String, Object> selectLocation(@Param("id") Long id);
}
