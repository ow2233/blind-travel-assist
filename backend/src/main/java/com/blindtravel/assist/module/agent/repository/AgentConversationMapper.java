package com.blindtravel.assist.module.agent.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blindtravel.assist.module.agent.entity.AgentConversation;
import org.apache.ibatis.annotations.Mapper;

/**
 * Agent 会话 Mapper
 */
@Mapper
public interface AgentConversationMapper extends BaseMapper<AgentConversation> {
}
