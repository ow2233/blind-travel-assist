-- App 版本管理表：发布版本 + 更新策略（可选补丁 / 强制重装 / 维护态）
CREATE TABLE IF NOT EXISTS app_versions (
    id            BIGSERIAL PRIMARY KEY,
    version       VARCHAR(20)  NOT NULL,
    update_type   VARCHAR(20)  NOT NULL DEFAULT 'optional', -- optional=可选补丁 / required=强制重装 / maintenance=维护态
    min_version   VARCHAR(20),                              -- 最低可运行版本（低于则强制更新）
    release_notes TEXT,
    download_url  VARCHAR(500),
    status        VARCHAR(20)  NOT NULL DEFAULT 'inactive', -- active / inactive（同一时刻仅一个 active）
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uk_app_versions_version ON app_versions (version);
CREATE INDEX IF NOT EXISTS idx_app_versions_status ON app_versions (status);

-- 种子：当前 App 版本 1.0.0（与 app.json version 对齐）
INSERT INTO app_versions (version, update_type, min_version, release_notes, download_url, status)
SELECT '1.0.0', 'optional', '1.0.0',
       '首个可测试版本：语音叫车、亲友实时跟随、志愿者陪护、AI 出行管家。',
       '', 'active'
WHERE NOT EXISTS (SELECT 1 FROM app_versions WHERE version = '1.0.0');
