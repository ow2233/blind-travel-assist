package com.blindtravel.assist.module.agent.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blindtravel.assist.module.agent.entity.AgentMessage;
import org.apache.ibatis.annotations.Mapper;

/**
 * Agent 会话消息 Mapper
 */
@Mapper
public interface AgentMessageMapper extends BaseMapper<AgentMessage> {
}
