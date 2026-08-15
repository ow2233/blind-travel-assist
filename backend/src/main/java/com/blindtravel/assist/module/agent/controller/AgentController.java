package com.blindtravel.assist.module.agent.controller;

import com.blindtravel.assist.common.PageResult;
import com.blindtravel.assist.common.Result;
import com.blindtravel.assist.module.agent.dto.AgentCallLogResponse;
import com.blindtravel.assist.module.agent.dto.AgentCallRequest;
import com.blindtravel.assist.module.agent.dto.AgentCallResponse;
import com.blindtravel.assist.module.agent.dto.AgentPromptTemplateRequest;
import com.blindtravel.assist.module.agent.entity.AgentCallLog;
import com.blindtravel.assist.module.agent.entity.AgentPromptTemplate;
import com.blindtravel.assist.module.agent.service.AgentService;
import com.blindtravel.assist.module.auth.entity.User;
import com.blindtravel.assist.module.auth.repository.UserMapper;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Agent 管理接口（需要 ADMIN 角色）
 */
@RestController
@RequestMapping("/api/v1/admin/agent")
@RequiredArgsConstructor
public class AgentController {

    private final AgentService agentService;
    private final UserMapper userMapper;
    private final com.blindtravel.assist.module.agent.repository.AgentCallLogMapper callLogMapper;

    // ============================================================
    // 模板管理
    // ============================================================

    /**
     * 模板列表
     */
    @GetMapping("/templates")
    public Result<PageResult<AgentPromptTemplate>> listTemplates(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String agentType) {
        return Result.ok(agentService.listTemplates(page, size, agentType));
    }

    /**
     * 创建模板
     */
    @PostMapping("/templates")
    public Result<AgentPromptTemplate> createTemplate(@Valid @RequestBody AgentPromptTemplateRequest request) {
        return Result.ok(agentService.createTemplate(request));
    }

    /**
     * 更新模板（仅 DRAFT）
     */
    @PutMapping("/templates/{id}")
    public Result<AgentPromptTemplate> updateTemplate(@PathVariable Long id,
                                                       @Valid @RequestBody AgentPromptTemplateRequest request) {
        return Result.ok(agentService.updateTemplate(id, request));
    }

    /**
     * 激活模板
     */
    @PutMapping("/templates/{id}/activate")
    public Result<Void> activateTemplate(@PathVariable Long id) {
        agentService.activateTemplate(id);
        return Result.ok();
    }

    /**
     * 废弃模板
     */
    @PutMapping("/templates/{id}/deprecate")
    public Result<Void> deprecateTemplate(@PathVariable Long id) {
        agentService.deprecateTemplate(id);
        return Result.ok();
    }

    // ============================================================
    // 测试调用
    // ============================================================

    /**
     * 测试 Agent 调用（管理端调试用）
     */
    @PostMapping("/test")
    public Result<AgentCallResponse> testCall(@Valid @RequestBody AgentCallRequest request) {
        return Result.ok(agentService.callAgent(request));
    }

    // ============================================================
    // 调用日志
    // ============================================================

    /**
     * 调用日志列表
     */
    @GetMapping("/logs")
    public Result<PageResult<AgentCallLogResponse>> listLogs(
            @RequestParam(defaultValue = "1") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String agentType,
            @RequestParam(required = false) Long userId) {

        PageResult<AgentCallLog> logs = agentService.listCallLogs(page, size, agentType, userId);

        // 批量查用户名
        List<Long> userIds = logs.getRows().stream()
                .map(AgentCallLog::getUserId)
                .filter(id -> id != null)
                .distinct()
                .collect(Collectors.toList());
        Map<Long, String> nameMap = userIds.isEmpty() ? Map.of() :
                userMapper.selectBatchIds(userIds).stream()
                        .collect(Collectors.toMap(User::getId, User::getRealName, (a, b) -> a));

        List<AgentCallLogResponse> rows = logs.getRows().stream().map(log -> {
            AgentCallLogResponse resp = AgentCallLogResponse.builder()
                    .id(log.getId())
                    .agentType(log.getAgentType())
                    .promptVersion(log.getPromptVersion())
                    .userId(log.getUserId())
                    .userName(log.getUserId() != null ? nameMap.getOrDefault(log.getUserId(), "—") : "—")
                    .relatedType(log.getRelatedType())
                    .relatedId(log.getRelatedId())
                    .inputText(log.getInputText() != null && log.getInputText().length() > 200
                            ? log.getInputText().substring(0, 200) + "..." : log.getInputText())
                    .outputText(log.getOutputText() != null && log.getOutputText().length() > 200
                            ? log.getOutputText().substring(0, 200) + "..." : log.getOutputText())
                    .temperature(log.getTemperature())
                    .maxTokens(log.getMaxTokens())
                    .actualTokens(log.getActualTokens())
                    .latencyMs(log.getLatencyMs())
                    .callStatus(log.getCallStatus())
                    .errorMsg(log.getErrorMsg())
                    .feedback(log.getFeedback())
                    .createdAt(log.getCreatedAt())
                    .build();
            return resp;
        }).collect(Collectors.toList());

        return Result.ok(PageResult.of(logs.getTotal(), page, size, rows));
    }

    /**
     * 查看完整日志详情（含完整 input/output）
     */
    @GetMapping("/logs/{id}")
    public Result<AgentCallLog> logDetail(@PathVariable Long id) {
        return Result.ok(callLogMapper.selectById(id));
    }
}
