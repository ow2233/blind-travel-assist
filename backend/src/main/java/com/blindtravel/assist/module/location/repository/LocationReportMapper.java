package com.blindtravel.assist.module.location.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blindtravel.assist.module.location.entity.LocationReport;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Update;

/**
 * 位置上报 Mapper。
 * location 几何列用原生 SQL 写（PostGIS ST_MakePoint）。
 */
@Mapper
public interface LocationReportMapper extends BaseMapper<LocationReport> {

    @Update("UPDATE location_reports SET location = ST_SetSRID(ST_MakePoint(#{lng}, #{lat}), 4326) WHERE id = #{id}")
    int updateGeometry(@Param("id") Long id, @Param("lng") double lng, @Param("lat") double lat);
}
