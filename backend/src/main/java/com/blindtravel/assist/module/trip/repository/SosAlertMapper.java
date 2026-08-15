package com.blindtravel.assist.module.trip.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blindtravel.assist.module.trip.entity.SosAlert;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;
import org.apache.ibatis.annotations.Update;

/**
 * SOS 告警 Mapper
 */
@Mapper
public interface SosAlertMapper extends BaseMapper<SosAlert> {

    /**
     * 写入告警位置（PostGIS geometry 列）。
     * lng/lat 按 WGS-84 传入，入库为 SRID 4326 点。
     */
    @Update("UPDATE sos_alerts SET location = ST_SetSRID(ST_MakePoint(#{lng}, #{lat}), 4326) WHERE id = #{id}")
    int updateLocation(@Param("id") Long id, @Param("lng") double lng, @Param("lat") double lat);

    /**
     * 写入录音存证信息
     */
    @Update("UPDATE sos_alerts SET audio_url = #{audioUrl}, audio_duration = #{audioDuration} WHERE id = #{id}")
    int updateAudioInfo(@Param("id") Long id, @Param("audioUrl") String audioUrl, @Param("audioDuration") Integer audioDuration);
}
