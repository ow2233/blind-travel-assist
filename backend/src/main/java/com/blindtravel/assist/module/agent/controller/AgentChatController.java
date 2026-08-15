package com.blindtravel.assist.module.agent.controller;

import com.blindtravel.assist.common.Result;
import com.blindtravel.assist.module.agent.dto.AgentChatRequest;
import com.blindtravel.assist.module.agent.dto.AgentChatResponse;
import com.blindtravel.assist.module.agent.dto.AgentMessageVO;
import com.blindtravel.assist.module.agent.dto.AgentSessionVO;
import com.blindtravel.assist.module.agent.dto.DestExtractRequest;
import com.blindtravel.assist.module.agent.dto.DestExtractResponse;
import com.blindtravel.assist.module.agent.service.AgentChatService;
import com.blindtravel.assist.module.agent.service.AgentDestinationService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import jakarta.servlet.http.HttpServletRequest;
import java.util.List;

/**
 * 盲人端 Agent 对话接口（BLIND / ADMIN 可访问）
 * 语音出行管家等多轮会话入口
 */
@RestController
@RequestMapping("/api/v1/agent")
@RequiredArgsConstructor
public class AgentChatController {

    private final AgentChatService agentChatService;
    private final AgentDestinationService agentDestinationService;

    /**
     * 发起一轮对话（无 sessionId 自动新建会话）
     */
    @PostMapping("/chat")
    public Result<AgentChatResponse> chat(Authentication auth, @Valid @RequestBody AgentChatRequest request) {
        Long userId = (Long) auth.getPrincipal();
        return Result.ok(agentChatService.chat(userId, request));
    }

    /**
     * 语音向导「目的地提取」：LLM 抠地点关键词 → POI 搜索候选（语音确认用）
     */
    @PostMapping("/dest")
    public Result<DestExtractResponse> extractDest(Authentication auth, HttpServletRequest http,
                                                   @Valid @RequestBody DestExtractRequest request) {
        Long userId = (Long) auth.getPrincipal();
        return Result.ok(agentDestinationService.extract(userId, request, clientIp(http)));
    }

    /**
     * 显式开启新会话
     */
    @PostMapping("/sessions")
    public Result<AgentSessionVO> openSession(Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        return Result.ok(agentChatService.openSession(userId));
    }

    /**
     * 查询最近一个活跃会话（前端恢复对话）
     */
    @GetMapping("/sessions/latest")
    public Result<AgentSessionVO> latestSession(Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        return Result.ok(agentChatService.latestSession(userId));
    }

    /**
     * 关闭会话
     */
    @PutMapping("/sessions/{sessionId}/close")
    public Result<Void> closeSession(Authentication auth, @PathVariable Long sessionId) {
        Long userId = (Long) auth.getPrincipal();
        agentChatService.closeSession(userId, sessionId);
        return Result.ok();
    }

    /**
     * 会话历史消息列表
     */
    @GetMapping("/sessions/{sessionId}/messages")
    public Result<List<AgentMessageVO>> listHistory(Authentication auth, @PathVariable Long sessionId) {
        Long userId = (Long) auth.getPrincipal();
        return Result.ok(agentChatService.listHistory(userId, sessionId));
    }

    private static String clientIp(HttpServletRequest req) {
        String xff = req.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        String real = req.getHeader("X-Real-IP");
        if (real != null && !real.isBlank()) {
            return real.trim();
        }
        return req.getRemoteAddr();
    }
}
