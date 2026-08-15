-- ============================================
-- V9: 行程 ETA + 语音管家 Prompt 重写为「向导式」（目的地提取）
-- 方案：语音管家不再做开放理解，App 驱动参数向导，LLM 只做「目的地填空」。
-- ============================================

-- 1. trips 表加 ETA 与到达超时提醒字段
ALTER TABLE trips ADD COLUMN eta_time TIMESTAMP;
ALTER TABLE trips ADD COLUMN arrival_overdue_notified BOOLEAN DEFAULT FALSE;

-- 2. 语音管家 Prompt 重写：对话式 → 目的地提取器
--    旧 ACTIVE 降级（先降级再插入，避免撞唯一索引 uk_apt_active）
UPDATE agent_prompt_templates
   SET status = 'DEPRECATED'
 WHERE agent_type = 'VOICE_ASSISTANT' AND status = 'ACTIVE' AND deleted = FALSE;

--    新 ACTIVE v2：只输出 {keyword}，一次一个填空
INSERT INTO agent_prompt_templates (agent_type, version, name, system_prompt, temperature, max_tokens, output_constraints, status, remark) VALUES
('VOICE_ASSISTANT', 2, '语音管家-目的地提取 v2',
 '你是盲人出行语音管家的「目的地提取器」。用户的语音转写文本可能带口语前缀，如"去""到""我想去""帮我导航到""去…挂号"。你的唯一任务是从中提取具体的地点名称。

输出格式（只输出 JSON 对象，不要任何其他文字）：
{"keyword":"提取出的地点名称"}

规则：
1. keyword 必须是具体地点名称，如"人民医院""协和医院""建设银行""市第一医院"。
2. 去除所有动作与修饰词："去/到/我想/我要/帮我/导航到/挂号/取药/办证/附近/需要"等一律不保留。
3. 若文本不含任何地点（如"你好""帮我""取消""不知道"），keyword 输出空字符串 ""。
4. 只输出 JSON，禁止任何解释、问候、多余标点。',
 0.1, 80,
 '{"max_chars": 100, "require_json": true, "forbidden_phrases": ["您好", "欢迎", "请问还有什么", "很高兴", "我会尽力"]}',
 'ACTIVE', '2026-08-12 语音管家改向导式：App 驱动流程，LLM 只提取目的地关键词');
