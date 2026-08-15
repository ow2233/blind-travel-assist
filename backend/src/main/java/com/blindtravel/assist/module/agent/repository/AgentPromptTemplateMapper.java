package com.blindtravel.assist.module.agent.repository;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import com.blindtravel.assist.module.agent.entity.AgentPromptTemplate;
import org.apache.ibatis.annotations.Mapper;

/**
 * Agent Prompt 模板 Mapper
 */
@Mapper
public interface AgentPromptTemplateMapper extends BaseMapper<AgentPromptTemplate> {
}
