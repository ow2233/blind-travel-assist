-- ============================================
-- V7: Agent 多轮会话 — 会话表 + 消息表
-- 语音出行管家等 Agent 的多轮历史存后端会话表
-- ============================================

-- ============================================
-- 1. Agent 会话表
-- ============================================
CREATE TABLE agent_conversations (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id),   -- 会话归属用户（盲人）
    session_no      VARCHAR(32) NOT NULL,                   -- 会话编号，如 AC202608061200000123
    agent_type      VARCHAR(30) DEFAULT 'VOICE_ASSISTANT',  -- VOICE_ASSISTANT / EXCEPTION_HANDLER / ...
    trip_id         BIGINT REFERENCES trips(id),            -- 可关联一次出行（可为空）
    status          VARCHAR(15) DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED')),
    last_active_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,    -- 最近一次交互时间（超时自动关旧开新）
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 索引：按用户查活跃会话；按活跃时间查超时会话
CREATE INDEX idx_aconv_user_status ON agent_conversations(user_id, status);
CREATE INDEX idx_aconv_active ON agent_conversations(last_active_at);

-- ============================================
-- 2. Agent 消息表
-- ============================================
CREATE TABLE agent_messages (
    id              BIGSERIAL PRIMARY KEY,
    session_id      BIGINT NOT NULL REFERENCES agent_conversations(id),  -- 所属会话
    role            VARCHAR(10) NOT NULL CHECK (role IN ('USER', 'ASSISTANT')),
    content         TEXT,                              -- 消息文本
    call_log_id     BIGINT REFERENCES agent_call_logs(id),  -- 调试回溯：对应一次 Agent 调用
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 索引：按会话顺序拉取历史
CREATE INDEX idx_amesg_session ON agent_messages(session_id, created_at);
