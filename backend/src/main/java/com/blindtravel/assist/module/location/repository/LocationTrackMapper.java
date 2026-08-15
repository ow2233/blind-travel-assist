package com.blindtravel.assist.module.location.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blindtravel.assist.module.location.entity.LocationTrack;
import org.apache.ibatis.annotations.Insert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Select;

import java.util.List;

/**
 * GPS 轨迹 Mapper。
 * location 列 NOT NULL，必须用单条原生 INSERT 直接写 geometry（PostGIS ST_MakePoint）。
 */
@Mapper
public interface LocationTrackMapper extends BaseMapper<LocationTrack> {

    @Insert("""
            INSERT INTO location_tracks (trip_id, user_id, user_type, location, speed, bearing, altitude, accuracy)
            VALUES (#{tripId}, #{userId}, #{userType},
                    ST_SetSRID(ST_MakePoint(#{lng}, #{lat}), 4326),
                    #{speed}, #{bearing}, #{altitude}, #{accuracy})
            """)
    int insertTrack(LocationTrack track);

    /**
     * 按行程查轨迹点，时间升序。ST_X/ST_Y 别名映射到 lng/lat。
     */
    @Select("""
            SELECT id, trip_id AS tripId, user_id AS userId, user_type AS userType,
                   ST_X(location) AS lng, ST_Y(location) AS lat,
                   speed, bearing, altitude, accuracy, recorded_at AS recordedAt
            FROM location_tracks
            WHERE trip_id = #{tripId}
            ORDER BY recorded_at ASC, id ASC
            """)
    List<LocationTrack> listByTrip(@Param("tripId") Long tripId);
}
