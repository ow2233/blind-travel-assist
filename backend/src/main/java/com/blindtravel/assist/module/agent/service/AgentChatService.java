package com.blindtravel.assist.module.agent.service;

import com.baomidou.mybatisplus.core.conditions.query.LambdaQueryWrapper;
import com.blindtravel.assist.common.exception.BusinessException;
import com.blindtravel.assist.module.agent.dto.*;
import com.blindtravel.assist.module.agent.entity.AgentConversation;
import com.blindtravel.assist.module.agent.entity.AgentMessage;
import com.blindtravel.assist.module.agent.repository.AgentConversationMapper;
import com.blindtravel.assist.module.agent.repository.AgentMessageMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;

/**
 * 盲人端 Agent 多轮对话服务。
 * 多轮历史存后端会话表（agent_conversations + agent_messages），
 * 调 AgentService 获取回复，空闲超时自动关旧开新。
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AgentChatService {

    /** 拼上下文时保留的最近历史消息条数 */
    private static final int MAX_HISTORY = 20;

    private final AgentConversationMapper conversationMapper;
    private final AgentMessageMapper messageMapper;
    private final AgentService agentService;

    /** 会话空闲超时（分钟），超过自动关闭旧会话并新建 */
    @Value("${agent.session-idle-minutes:30}")
    private long sessionIdleMinutes;

    /**
     * 发起一轮对话（无 sessionId 则新建会话）
     */
    @Transactional
    public AgentChatResponse chat(Long userId, AgentChatRequest req) {
        // 1. 解析或新建会话
        AgentConversation conv;
        if (req.getSessionId() == null) {
            conv = createSession(userId, "VOICE_ASSISTANT", req.getRelatedId());
        } else {
            conv = conversationMapper.selectById(req.getSessionId());
            if (conv == null || !conv.getUserId().equals(userId)) {
                throw new BusinessException("会话不存在或无权访问");
            }
            if (!"OPEN".equals(conv.getStatus())) {
                throw new BusinessException("会话已关闭，请开启新会话");
            }
            // 空闲超时：关闭旧会话并新建
            if (conv.getLastActiveAt() == null
                    || conv.getLastActiveAt().isBefore(LocalDateTime.now().minusMinutes(sessionIdleMinutes))) {
                closeSession(userId, conv.getId());
                conv = createSession(userId, "VOICE_ASSISTANT", req.getRelatedId());
            }
        }

        // 2. 拼多轮上下文（最近 MAX_HISTORY 条，不含当前输入）
        List<AgentMessage> history = messageMapper.selectList(
                new LambdaQueryWrapper<AgentMessage>()
                        .eq(AgentMessage::getSessionId, conv.getId())
                        .orderByAsc(AgentMessage::getCreatedAt)
                        .last("LIMIT " + MAX_HISTORY));
        StringBuilder ctx = new StringBuilder();
        for (AgentMessage m : history) {
            ctx.append("USER".equals(m.getRole()) ? "用户" : "助手")
               .append("：").append(m.getContent() == null ? "" : m.getContent()).append("\n");
        }

        // 3. 写入用户消息
        AgentMessage userMsg = AgentMessage.builder()
                .sessionId(conv.getId())
                .role("USER")
                .content(req.getInputText())
                .build();
        messageMapper.insert(userMsg);

        // 4. 调用 Agent（复用 AgentService 的统一入口与日志）
        AgentCallRequest callReq = new AgentCallRequest();
        callReq.setAgentType("VOICE_ASSISTANT");
        callReq.setInputText(req.getInputText());
        callReq.setRelatedType(req.getRelatedType());
        callReq.setRelatedId(req.getRelatedId());
        if (ctx.length() > 0) {
            callReq.setConversationContext(ctx.toString());
        }
        AgentCallResponse resp = agentService.callAgent(callReq, userId);

        // 5. 写入助手消息
        AgentMessage assistantMsg = AgentMessage.builder()
                .sessionId(conv.getId())
                .role("ASSISTANT")
                .content(resp.getOutputText())
                .callLogId(resp.getLogId())
                .build();
        messageMapper.insert(assistantMsg);

        // 6. 刷新活跃时间
        conv.setLastActiveAt(LocalDateTime.now());
        conversationMapper.updateById(conv);

        // 7. 组装响应（历史 + 本轮两条）
        List<AgentMessageVO> historyVO = history.stream()
                .map(m -> toVO(m))
                .collect(Collectors.toList());
        historyVO.add(toVO(userMsg));
        historyVO.add(toVO(assistantMsg));

        return AgentChatResponse.builder()
                .sessionId(conv.getId())
                .messageId(assistantMsg.getId())
                .replyText(resp.getOutputText())
                .callStatus(resp.getCallStatus())
                .sessionStatus(conv.getStatus())
                .history(historyVO)
                .build();
    }

    /**
     * 显式开启新会话
     */
    public AgentSessionVO openSession(Long userId) {
        AgentConversation conv = createSession(userId, "VOICE_ASSISTANT", null);
        return toSessionVO(conv);
    }

    /**
     * 查询用户最近一个活跃会话（前端恢复对话用）
     */
    public AgentSessionVO latestSession(Long userId) {
        AgentConversation conv = conversationMapper.selectOne(
                new LambdaQueryWrapper<AgentConversation>()
                        .eq(AgentConversation::getUserId, userId)
                        .eq(AgentConversation::getStatus, "OPEN")
                        .orderByDesc(AgentConversation::getLastActiveAt)
                        .last("LIMIT 1"));
        return conv == null ? null : toSessionVO(conv);
    }

    /**
     * 关闭会话（仅本人）
     */
    public void closeSession(Long userId, Long sessionId) {
        AgentConversation conv = conversationMapper.selectById(sessionId);
        if (conv == null || !conv.getUserId().equals(userId)) {
            throw new BusinessException("会话不存在或无权访问");
        }
        conv.setStatus("CLOSED");
        conversationMapper.updateById(conv);
        log.info("Agent 会话关闭: id={} userId={}", sessionId, userId);
    }

    /**
     * 会话历史消息列表（仅本人）
     */
    public List<AgentMessageVO> listHistory(Long userId, Long sessionId) {
        AgentConversation conv = conversationMapper.selectById(sessionId);
        if (conv == null || !conv.getUserId().equals(userId)) {
            throw new BusinessException("会话不存在或无权访问");
        }
        List<AgentMessage> list = messageMapper.selectList(
                new LambdaQueryWrapper<AgentMessage>()
                        .eq(AgentMessage::getSessionId, sessionId)
                        .orderByAsc(AgentMessage::getCreatedAt));
        return list.stream().map(m -> toVO(m)).collect(Collectors.toList());
    }

    // ============================================================
    // 私有方法
    // ============================================================

    private AgentConversation createSession(Long userId, String agentType, Long tripId) {
        String sessionNo = "AC" + DateTimeFormatter.ofPattern("yyyyMMddHHmmss").format(LocalDateTime.now())
                + String.format("%04d", ThreadLocalRandom.current().nextInt(10000));
        AgentConversation conv = AgentConversation.builder()
                .userId(userId)
                .sessionNo(sessionNo)
                .agentType(agentType)
                .tripId(tripId)
                .status("OPEN")
                .lastActiveAt(LocalDateTime.now())
                .build();
        conversationMapper.insert(conv);
        log.info("Agent 会话新建: id={} userId={} sessionNo={}", conv.getId(), userId, sessionNo);
        return conv;
    }

    private AgentMessageVO toVO(AgentMessage m) {
        return AgentMessageVO.builder()
                .id(m.getId())
                .role(m.getRole())
                .content(m.getContent())
                .createdAt(m.getCreatedAt())
                .build();
    }

    private AgentSessionVO toSessionVO(AgentConversation conv) {
        return AgentSessionVO.builder()
                .sessionId(conv.getId())
                .sessionNo(conv.getSessionNo())
                .status(conv.getStatus())
                .tripId(conv.getTripId())
                .lastActiveAt(conv.getLastActiveAt())
                .build();
    }
}
