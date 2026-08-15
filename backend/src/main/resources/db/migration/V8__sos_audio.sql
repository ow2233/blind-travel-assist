-- ============================================
-- V8: SOS 录音存证 — sos_alerts 增加录音字段
-- ============================================
ALTER TABLE sos_alerts
    ADD COLUMN IF NOT EXISTS audio_url      VARCHAR(512),  -- 录音文件相对路径（如 sos/12/uuid.m4a）
    ADD COLUMN IF NOT EXISTS audio_duration INTEGER;       -- 录音时长（毫秒）
