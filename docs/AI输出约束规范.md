# AI 输出约束规范

> **适用于：** 盲人出行协助平台所有 Agent（VoiceAssistant / ExceptionHandler / SecurityMonitor / Dispatch）  
> **基于：** Claude API + Prompt Engineering（非模型训练）  
> **参考：** VIA-Agent 论文（港理工 2025），任务时间缩短 39.9%

---

## 一、总体原则

盲人用户的每一次 Agent 交互都通过 TTS 语音播报。这意味着：

1. **输出 = 语音**：每多一个字就是多一秒等待。极简是第一原则。
2. **不可扫读**：盲人无法像明眼人一样跳读，必须线性听完。信息密度要高。
3. **错误代价大**：语音播报的错误比屏幕上的错误更令人困惑。宁可少说，不可乱说。

---

## 二、全局约束（所有 Agent 强制遵守）

### 2.1 长度限制

| Agent | 最大字数 | 说明 |
|-------|----------|------|
| VOICE_ASSISTANT | **≤30 字** | 目的地槽位提取（DEST_EXTRACT），只输出 `{"keyword":...}` 一个字段 |
| EXCEPTION_HANDLER | **300 字** | JSON 输出，不含用户通知文案 |
| SECURITY_MONITOR | **300 字** | JSON 输出，内部分析 |
| DISPATCH | **200 字** | JSON 输出，匹配结果 |

### 2.2 禁止短语（全局黑名单）

任何 Agent 的输出中不得出现以下短语：

```
您好、你好、欢迎使用
请问还有什么可以帮助您的
很高兴为您服务
感谢您的使用
我会尽力帮助您
好的，我理解了您的问题
让我来帮您分析一下
根据您的需求
请稍等
希望我的回答对您有帮助
如果您还有其他问题
不客气
再见
```

### 2.3 句式要求

- ✅ 用短句，每句一行
- ✅ 先给结论，后给原因（如需解释）
- ✅ 行动指令用祈使句（"请等待志愿者"而不是"您可以等待志愿者"）
- ❌ 不用设问句（"您需要我帮您...吗？"）
- ❌ 不用填充词（"嗯"、"那么"、"就是说"）

### 2.4 温度参数

| 场景 | temperature | 理由 |
|------|-------------|------|
| 目的地槽位提取（DEST_EXTRACT） | **0.1** | 提取类，一致性优先；2026-08-12 从多轮对话 0.3 降为 0.1 |
| 异常判定 | 0.1 | 决策类，一致性优先 |
| 安全监控 | 0.1 | 减少误报，稳定输出 |
| 调度匹配 | 0.2 | 需综合多因素，略微放开 |

---

## 三、各 Agent 专属约束

### 3.1 语音出行管家（VOICE_ASSISTANT）

**工作模式：目的地槽位提取（DEST_EXTRACT）——不再多轮开放对话（2026-08-12 重构）**

> 重构根因：真机测 ASR+LLM 无法可靠理解开放式需求（"去人民医院，最好打车"这类自然语言多轮不可控）。语音助手改为**确定性向导状态机**（App 端 `agent.tsx` 逐项问参数：常用地点→目的地→出行方式→确认），LLM 只做「填空」——从用户一句话里抠出目的地关键词，由 `/api/v1/agent/dest` 交给高德 POI 搜索出候选，App 语音播报让盲人选。

输出 JSON（唯一形式，不加任何其他内容）：
```json
{"keyword": "目的地关键词"}
```

规则：
- 只返回一个 JSON 对象，无解释、无问候、无标点外的废话
- 用户："去人民医院" → `{"keyword":"人民医院"}`
- 用户："人民医院东区" → `{"keyword":"人民医院东区"}`
- 无目的地（如"今天天气""随便"）→ `{"keyword":""}`，由 App 重新询问
- 不猜测地点类型、不推荐方案、不追问出行方式——那些归 App 状态机管
- 温度用 **0.1**（提取类任务，一致性优先，勿发散）

### 3.2 异常处理 Agent（EXCEPTION_HANDLER）

**工作模式：接收异常数据，返回 JSON 判定**

输出 JSON 结构：
```json
{
  "has_anomaly": true,
  "type": "VOLUNTEER_CANCEL | TRANSIT_DELAY | WEATHER_ALERT | ROUTE_DEVIATION | LONG_STOP | SOS",
  "severity": "LOW | MEDIUM | HIGH | CRITICAL",
  "action": "处理建议（≤50字）",
  "notify_users": ["BLIND", "VOLUNTEER", "ADMIN"],
  "message": "给用户的通知文案（≤50字）"
}
```

### 3.3 安全监控 Agent（SECURITY_MONITOR）

**工作模式：接收轨迹数据，返回风险评估 JSON**

输出 JSON 结构：
```json
{
  "risk_level": "NORMAL | LOW | MEDIUM | HIGH | CRITICAL",
  "risk_type": "NONE | ROUTE_DEVIATION | LONG_STOP | SOS_PATTERN | UNUSUAL_SPEED",
  "probability": 0.85,
  "reason": "判定依据（≤50字）",
  "action_required": true,
  "recommended_action": "建议操作"
}
```

### 3.4 志愿者调度 Agent（DISPATCH）

**工作模式：接收候选池数据，返回匹配结果 JSON**

输出 JSON 结构：
```json
{
  "selected_volunteer_id": 123,
  "alternatives": [456, 789],
  "match_score": 85.5,
  "match_reason": "场所匹配+距离近（≤50字）"
}
```

---

## 四、调试流程

### 4.1 单 Agent 调试

每个 Agent 独立调试，不依赖其他模块：

1. 准备 **15-20 条测试用例**（覆盖正常/边界/极端输入）
2. 调用 `POST /api/v1/admin/agent/test` 逐条跑
3. 在 `agent_call_logs` 表查看每次调用的输入/输出/latency
4. 人工评分：输出长度 ✅ / 格式正确 ✅ / 信息完整性 ✅
5. 修改模板 → 创建新版本 → 激活 → 重新测试

### 4.2 端到端调试

App 语音场景的完整测试：

1. 从 App 发起真实语音输入 → 后端调 Agent → TTS 播报
2. 测试维度：延迟（<3秒）、连贯性（多轮不跑偏）、极端输入（方言/长停顿/重复）
3. 根据日志中的 feedback（👍/👎）迭代 prompt

### 4.3 持续迭代

- 管理端日志列表可筛选 `agent_type` / `call_status` / `feedback`
- 异常调用（TIMEOUT / 输出过长 / feedback=DISLIKE）标记为待优化
- 每次迭代创建新版本，激活后旧版本自动降为 DEPRECATED
- 对比新旧版本的调用成功率、平均延迟、用户满意度

---

## 五、版本管理

```
每个 agent_type 同时只有一个 ACTIVE 版本：

agent_prompt_templates 表：
| agent_type      | version | status     |
| VOICE_ASSISTANT | 1       | DEPRECATED |
| VOICE_ASSISTANT | 2       | ACTIVE     |
| VOICE_ASSISTANT | 3       | DRAFT      |

激活流程：
DRAFT → 编辑测试 → 确认无误 → 激活(ACTIVE) → 旧 ACTIVE 自动降为 DEPRECATED
不直接删除历史版本，保留回滚能力。
```

---

## 六、关键指标

| 指标 | 目标值 | 监控方式 |
|------|--------|----------|
| 平均响应延迟 | < 2秒 | `agent_call_logs.latency_ms` |
| 输出长度合规率 | > 95% | 脚本检查 output_text 字数 |
| 格式正确率（JSON Agent） | > 98% | JSON parse 成功率 |
| 首次指令理解率 | > 85% | 需要多轮澄清的比例 |
| 用户满意度 | > 80% | feedback = LIKE 占比 |
| API 调用成功率 | > 99% | call_status = SUCCESS 占比 |
