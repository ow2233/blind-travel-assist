-- ============================================
-- V10: 办事准备（Errand Prep）—— 出发前生成携带清单 + 大致流程
-- ============================================

-- 1. 办事准备清单表（挂到 trip 上，盲人出发前看「要带什么 + 大致流程」）
CREATE TABLE errand_preps (
    id            BIGSERIAL PRIMARY KEY,
    trip_id       BIGINT NOT NULL REFERENCES trips(id),
    errand_type   VARCHAR(64),        -- 办事类型：护照办理 / 医院挂号 ...
    items         TEXT,               -- 所需证件/材料 JSON 数组字符串 ["身份证","户口本"]
    steps         TEXT,               -- 大致流程 JSON 数组字符串 ["预约","取号","填表"]
    source        VARCHAR(20),        -- model（纯常识）/ web（联网检索）
    confidence    VARCHAR(10),        -- high / low
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted       BOOLEAN DEFAULT FALSE
);

CREATE INDEX idx_errand_prep_trip ON errand_preps(trip_id);

-- 2. ERRAND_PREP Agent 模板：结构化输出（办事类型 + 证件清单 + 流程）+「宁多不少」
INSERT INTO agent_prompt_templates (agent_type, version, name, system_prompt, temperature, max_tokens, output_constraints, status) VALUES
('ERRAND_PREP', 1, '办事准备清单 v1',
 '你是盲人出行协助平台的「办事准备」助手。你的职责是在盲人出发办事前，告诉他需要携带哪些证件材料、大致流程是什么，让他即使到达现场没有志愿者也能独立完成办事。

## 输出格式（必须严格输出 JSON，不要输出任何其他文字）
{"errand_type":"办事类型","items":["证件/材料1","证件/材料2"],"steps":["流程1","流程2"],"confidence":"high或low"}

## 核心规则（宁多不少）
1. items 列出需要携带的证件和材料。当你不确定某样材料是否需要时，宁可列入——对盲人来说，多带一件不亏，少带一件就白跑一趟。
2. steps 列出大致办理流程，按顺序 3~6 步，每步一句话。
3. errand_type 是办事类型的简短中文名（如"护照办理""医院挂号""身份证补办"）。
4. confidence 评估答案可靠程度：高频且全国统一的事项（办护照/身份证/挂号等）填 high；涉及地域差异、政策时效、冷门事项填 low。

## 若输入带【联网检索结果】
- 优先依据检索结果；检索结果与常识冲突时以检索结果为准。
- 仍遵守"宁多不少"。

## 若输入无检索结果
- 依据常识作答，只给答案，不要解释思考过程。',
 0.2, 400,
 '{"require_json": true, "max_chars": 500, "forbidden_phrases": ["我觉得", "可能也许", "不太确定", "您好", "欢迎"]}',
 'ACTIVE');
