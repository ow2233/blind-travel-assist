-- 亲友绑定需盲人确认后才生效。已有记录视为已确认。
ALTER TABLE family_bindings
    ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE';

UPDATE family_bindings SET status = 'ACTIVE' WHERE status IS NULL OR status = '';

CREATE INDEX IF NOT EXISTS idx_family_bindings_blind_status
    ON family_bindings (blind_user_id, status);
