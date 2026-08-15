-- ============================================
-- V3: 投诉举报表
-- ============================================

CREATE TABLE complaints (
    id              BIGSERIAL PRIMARY KEY,
    complainant_id  BIGINT NOT NULL REFERENCES users(id),   -- 投诉人
    target_type     VARCHAR(15) NOT NULL,                   -- VOLUNTEER / TRIP / OTHER
    target_id       BIGINT,                                 -- 被投诉对象 ID
    trip_id         BIGINT REFERENCES trips(id),            -- 关联出行
    category        VARCHAR(20) NOT NULL,                   -- ATTITUDE / NO_SHOW / SAFETY / PRIVACY / OTHER
    description     VARCHAR(1024) NOT NULL,                 -- 投诉描述
    evidence_urls   TEXT,                                   -- 证据图片URL（JSON数组）
    status          VARCHAR(15) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'INVESTIGATING', 'RESOLVED', 'DISMISSED')),
    handler_id      BIGINT REFERENCES users(id),            -- 处理人
    handle_remark   VARCHAR(512),                           -- 处理备注
    handle_result   VARCHAR(20),                            -- WARNING / SUSPEND / BAN / CLOSE
    handled_at      TIMESTAMP,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_cmpl_complainant ON complaints(complainant_id);
CREATE INDEX idx_cmpl_target      ON complaints(target_type, target_id);
CREATE INDEX idx_cmpl_status      ON complaints(status);
CREATE INDEX idx_cmpl_trip        ON complaints(trip_id);
