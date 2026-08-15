package com.blindtravel.assist.module.agent.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.baomidou.mybatisplus.extension.plugins.pagination.Page;
import com.blindtravel.assist.common.PageResult;
import com.blindtravel.assist.module.agent.dto.*;
import com.blindtravel.assist.module.agent.entity.AgentCallLog;
import com.blindtravel.assist.module.agent.entity.AgentPromptTemplate;
import com.blindtravel.assist.module.agent.repository.AgentCallLogMapper;
import com.blindtravel.assist.module.agent.repository.AgentPromptTemplateMapper;
import com.blindtravel.assist.module.auth.entity.User;
import com.blindtravel.assist.module.auth.repository.UserMapper;
import com.blindtravel.assist.infrastructure.llm.LlmProvider;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/**
 * Agent 核心服务
 * 负责 Prompt 模板管理 + LLM 调用（可插拔：claude / deepseek）+ 日志记录
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AgentService {

    private final AgentPromptTemplateMapper templateMapper;
    private final AgentCallLogMapper callLogMapper;
    private final UserMapper userMapper;
    private final LlmProvider llmProvider;
    private final ObjectMapper objectMapper;

    // ============================================================
    // 模板管理
    // ============================================================

    /**
     * 获取所有模板（管理端列表）
     */
    public PageResult<AgentPromptTemplate> listTemplates(int page, int size, String agentType) {
        LambdaQueryWrapper<AgentPromptTemplate> qw = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(agentType)) {
            qw.eq(AgentPromptTemplate::getAgentType, agentType);
        }
        qw.orderByDesc(AgentPromptTemplate::getAgentType)
          .orderByDesc(AgentPromptTemplate::getVersion);
        Page<AgentPromptTemplate> pg = templateMapper.selectPage(new Page<>(page, size), qw);
        return PageResult.of(pg.getTotal(), page, size, pg.getRecords());
    }

    /**
     * 创建新模板（version 自动递增，默认 DRAFT）
     */
    @Transactional
    public AgentPromptTemplate createTemplate(AgentPromptTemplateRequest request) {
        // 计算下一个版本号
        LambdaQueryWrapper<AgentPromptTemplate> qw = new LambdaQueryWrapper<>();
        qw.eq(AgentPromptTemplate::getAgentType, request.getAgentType());
        long count = templateMapper.selectCount(qw);
        int nextVersion = (int) count + 1;

        AgentPromptTemplate template = AgentPromptTemplate.builder()
                .agentType(request.getAgentType())
                .version(nextVersion)
                .name(request.getName())
                .systemPrompt(request.getSystemPrompt())
                .temperature(request.getTemperature())
                .maxTokens(request.getMaxTokens())
                .outputConstraints(request.getOutputConstraints())
                .status("DRAFT")
                .remark(request.getRemark())
                .build();

        templateMapper.insert(template);
        log.info("Agent 模板创建: type={} version={} name={}", template.getAgentType(), template.getVersion(), template.getName());
        return template;
    }

    /**
     * 更新模板（仅 DRAFT 可编辑）
     */
    @Transactional
    public AgentPromptTemplate updateTemplate(Long id, AgentPromptTemplateRequest request) {
        AgentPromptTemplate template = templateMapper.selectById(id);
        if (template == null) {
            throw new IllegalArgumentException("模板不存在: " + id);
        }
        if (!"DRAFT".equals(template.getStatus())) {
            throw new IllegalStateException("仅 DRAFT 状态的模板可编辑");
        }

        template.setName(request.getName());
        template.setSystemPrompt(request.getSystemPrompt());
        template.setTemperature(request.getTemperature());
        template.setMaxTokens(request.getMaxTokens());
        template.setOutputConstraints(request.getOutputConstraints());
        template.setRemark(request.getRemark());
        templateMapper.updateById(template);

        log.info("Agent 模板更新: id={} name={}", id, template.getName());
        return template;
    }

    /**
     * 激活模板（将同 agent_type 的原 ACTIVE 降为 DEPRECATED，将此设为 ACTIVE）
     */
    @Transactional
    public void activateTemplate(Long id) {
        AgentPromptTemplate template = templateMapper.selectById(id);
        if (template == null) {
            throw new IllegalArgumentException("模板不存在: " + id);
        }

        // 把当前 ACTIVE 降级
        LambdaQueryWrapper<AgentPromptTemplate> qw = new LambdaQueryWrapper<>();
        qw.eq(AgentPromptTemplate::getAgentType, template.getAgentType())
          .eq(AgentPromptTemplate::getStatus, "ACTIVE");
        AgentPromptTemplate active = templateMapper.selectOne(qw);
        if (active != null && !active.getId().equals(id)) {
            active.setStatus("DEPRECATED");
            templateMapper.updateById(active);
        }

        // 激活目标
        template.setStatus("ACTIVE");
        templateMapper.updateById(template);

        log.info("Agent 模板激活: type={} version={} name={}", template.getAgentType(), template.getVersion(), template.getName());
    }

    /**
     * 废弃模板
     */
    @Transactional
    public void deprecateTemplate(Long id) {
        AgentPromptTemplate template = templateMapper.selectById(id);
        if (template == null) {
            throw new IllegalArgumentException("模板不存在: " + id);
        }
        template.setStatus("DEPRECATED");
        templateMapper.updateById(template);
    }

    // ============================================================
    // Agent 调用
    // ============================================================

    /**
     * 调用 Agent（主动获取当前登录用户）
     */
    public AgentCallResponse callAgent(AgentCallRequest request) {
        Long userId = getCurrentUserId();
        return callAgent(request, userId);
    }

    /**
     * 调用 Agent（指定用户，用于系统触发的场景）
     */
    public AgentCallResponse callAgent(AgentCallRequest request, Long userId) {
        long startTime = System.currentTimeMillis();

        // 0. 未配置 API Key 时直接返回友好提示（不写日志，避免 call_status CHECK 约束冲突）
        if (!llmProvider.isConfigured()) {
            return AgentCallResponse.builder()
                    .callStatus("ERROR")
                    .outputText("语音管家暂不可用：AI 服务尚未配置（" + llmProvider.name()
                            + " API Key 为空），请联系管理员启用。")
                    .build();
        }

        // 1. 查找 ACTIVE 模板
        LambdaQueryWrapper<AgentPromptTemplate> qw = new LambdaQueryWrapper<>();
        qw.eq(AgentPromptTemplate::getAgentType, request.getAgentType())
          .eq(AgentPromptTemplate::getStatus, "ACTIVE");
        AgentPromptTemplate template = templateMapper.selectOne(qw);

        if (template == null) {
            return AgentCallResponse.builder()
                    .callStatus("ERROR")
                    .outputText("错误：未找到活跃的 Agent 模板: " + request.getAgentType())
                    .build();
        }

        // 2. 构建消息内容
        String userMessage = buildUserMessage(request);

        // 3. 调用 LLM（供应商由 llm.provider 决定）
        double temperature = request.getTemperatureOverride() != null
                ? request.getTemperatureOverride()
                : template.getTemperature();
        int maxTokens = request.getMaxTokensOverride() != null
                ? request.getMaxTokensOverride()
                : template.getMaxTokens();

        String outputText;
        String callStatus;
        String errorMsg = null;
        int latencyMs = 0;

        try {
            outputText = llmProvider.generate(
                    buildEffectiveSystemPrompt(template),
                    userMessage,
                    temperature,
                    maxTokens
            );
            callStatus = "SUCCESS";
            latencyMs = (int) (System.currentTimeMillis() - startTime);
        } catch (Exception e) {
            log.error("LLM 调用失败: provider={} agentType={} error={}",
                    llmProvider.name(), request.getAgentType(), e.getMessage());
            outputText = "AI 服务暂时不可用，请稍后重试。";
            callStatus = "TIMEOUT";
            errorMsg = e.getMessage();
            latencyMs = (int) (System.currentTimeMillis() - startTime);
        }

        // 4. 记录日志
        AgentCallLog logEntry = AgentCallLog.builder()
                .templateId(template.getId())
                .agentType(request.getAgentType())
                .promptVersion(template.getVersion())
                .userId(userId)
                .relatedType(request.getRelatedType())
                .relatedId(request.getRelatedId())
                .inputText(userMessage)
                .outputText(outputText)
                .temperature(temperature)
                .maxTokens(maxTokens)
                .actualTokens(null) // LLM 响应里可以取 usage 字段，暂未解析
                .latencyMs(latencyMs)
                .callStatus(callStatus)
                .errorMsg(errorMsg)
                .createdAt(LocalDateTime.now())
                .build();
        callLogMapper.insert(logEntry);

        return AgentCallResponse.builder()
                .logId(logEntry.getId())
                .outputText(outputText)
                .actualTokens(logEntry.getActualTokens())
                .latencyMs(latencyMs)
                .callStatus(callStatus)
                .build();
    }

    // ============================================================
    // 调用日志
    // ============================================================

    /**
     * 查看调用日志（管理端）
     */
    public PageResult<AgentCallLog> listCallLogs(int page, int size, String agentType, Long userId) {
        LambdaQueryWrapper<AgentCallLog> qw = new LambdaQueryWrapper<>();
        if (StringUtils.hasText(agentType)) {
            qw.eq(AgentCallLog::getAgentType, agentType);
        }
        if (userId != null) {
            qw.eq(AgentCallLog::getUserId, userId);
        }
        qw.orderByDesc(AgentCallLog::getCreatedAt);
        Page<AgentCallLog> pg = callLogMapper.selectPage(new Page<>(page, size), qw);
        return PageResult.of(pg.getTotal(), page, size, pg.getRecords());
    }

    /**
     * 提交用户反馈
     */
    public void submitFeedback(Long logId, String feedback) {
        AgentCallLog logEntry = callLogMapper.selectById(logId);
        if (logEntry != null) {
            logEntry.setFeedback(feedback);
            callLogMapper.updateById(logEntry);
        }
    }

    // ============================================================
    // 私有方法
    // ============================================================

    /**
     * 构建生效的系统提示词：在模板 system_prompt 基础上，把 outputConstraints JSON
     * 程序化注入为「输出硬性约束」（字数上限 / 禁止短语 / 是否必须 JSON）。
     * 未配置或解析失败时原样返回 systemPrompt。
     */
    private String buildEffectiveSystemPrompt(AgentPromptTemplate template) {
        String base = template.getSystemPrompt();
        String constraintsJson = template.getOutputConstraints();
        if (!StringUtils.hasText(constraintsJson)) {
            return base;
        }
        try {
            JsonNode node = objectMapper.readTree(constraintsJson);
            StringBuilder sb = new StringBuilder(base == null ? "" : base);
            sb.append("\n\n## 输出硬性约束（必须遵守）\n");

            JsonNode maxChars = node.get("max_chars");
            if (maxChars != null && maxChars.isNumber()) {
                sb.append("- 回复长度不超过 ").append(maxChars.asInt()).append(" 字。\n");
            }
            JsonNode forbidden = node.get("forbidden_phrases");
            if (forbidden != null && forbidden.isArray() && !forbidden.isEmpty()) {
                List<String> phrases = new ArrayList<>();
                for (JsonNode p : forbidden) {
                    phrases.add(p.asText());
                }
                sb.append("- 禁止出现以下词语或句式：").append(String.join("、", phrases)).append("。\n");
            }
            boolean requireJson = (node.get("require_json") != null && node.get("require_json").asBoolean())
                    || (node.get("require_structured") != null && node.get("require_structured").asBoolean());
            if (requireJson) {
                sb.append("- 必须输出合法 JSON。\n");
            }
            return sb.toString();
        } catch (Exception e) {
            log.warn("outputConstraints 解析失败，使用原始 systemPrompt: {}", e.getMessage());
            return base;
        }
    }

    /**
     * 构建发给 LLM 的用户消息
     */
    private String buildUserMessage(AgentCallRequest request) {
        if (StringUtils.hasText(request.getConversationContext())) {
            return "【对话历史】\n" + request.getConversationContext()
                    + "\n\n【当前输入】\n" + request.getInputText();
        }
        return request.getInputText();
    }

    /**
     * 从 SecurityContext 获取当前用户 ID
     */
    private Long getCurrentUserId() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof Long userId) {
            return userId;
        }
        return null;
    }
}
