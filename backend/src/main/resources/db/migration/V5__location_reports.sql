-- 实时位置上报表：盲人端周期性上报，亲友端拉取展示
CREATE TABLE IF NOT EXISTS location_reports (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL,
    trip_id     BIGINT,
    lng         DOUBLE PRECISION,
    lat         DOUBLE PRECISION,
    accuracy    DOUBLE PRECISION,
    location    geometry(Point, 4326),
    created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_location_reports_user_time ON location_reports (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_location_reports_trip ON location_reports (trip_id);
