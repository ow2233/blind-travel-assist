package com.blindtravel.assist.module.agent.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blindtravel.assist.module.agent.entity.AgentCallLog;
import org.apache.ibatis.annotations.Mapper;

/**
 * Agent 调用日志 Mapper
 */
@Mapper
public interface AgentCallLogMapper extends BaseMapper<AgentCallLog> {
}
