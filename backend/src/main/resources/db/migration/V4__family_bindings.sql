-- 亲友绑定表：一个亲友可绑定多位盲人，一对多唯一约束
CREATE TABLE IF NOT EXISTS family_bindings (
    id              BIGSERIAL PRIMARY KEY,
    family_user_id  BIGINT NOT NULL REFERENCES users(id),
    blind_user_id   BIGINT NOT NULL REFERENCES users(id),
    relation        VARCHAR(20),
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (family_user_id, blind_user_id)
);
CREATE INDEX IF NOT EXISTS idx_family_bindings_blind ON family_bindings(blind_user_id);
