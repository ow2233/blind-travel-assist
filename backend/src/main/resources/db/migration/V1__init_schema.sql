-- ============================================
-- V1: 盲人出行协助平台 初始数据库结构
-- PostgreSQL + PostGIS
-- ============================================

-- 启用 PostGIS 扩展
CREATE EXTENSION IF NOT EXISTS postgis;

-- ============================================
-- 1. 用户表
-- ============================================
CREATE TABLE users (
    id              BIGSERIAL PRIMARY KEY,
    username        VARCHAR(64)  NOT NULL,
    password        VARCHAR(256) NOT NULL,
    phone           VARCHAR(20)  NOT NULL,
    real_name       VARCHAR(64)  NOT NULL,
    role            VARCHAR(20)  NOT NULL CHECK (role IN ('BLIND', 'VOLUNTEER', 'ADMIN', 'FAMILY')),
    avatar          VARCHAR(512),
    gender          SMALLINT,           -- 0:未知 1:男 2:女
    disability_type VARCHAR(20),        -- 盲人专属: STICK(拄拐) WHEELCHAIR(轮椅) GUIDE_DOG(导盲犬)
    id_card         VARCHAR(18),        -- 身份证号(加密存储)
    verified        BOOLEAN   DEFAULT FALSE,  -- 是否已实名认证
    status          SMALLINT  DEFAULT 1, -- 1:正常 0:冻结
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted         BOOLEAN   DEFAULT FALSE
);

-- 索引
CREATE UNIQUE INDEX uk_users_username ON users(username) WHERE deleted = FALSE;
CREATE UNIQUE INDEX uk_users_phone    ON users(phone)    WHERE deleted = FALSE;
CREATE INDEX idx_users_role           ON users(role);
CREATE INDEX idx_users_status         ON users(status);

-- ============================================
-- 2. 志愿者资料表
-- ============================================
CREATE TABLE volunteer_profiles (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id),
    volunteer_level VARCHAR(10) NOT NULL CHECK (volunteer_level IN ('GREEN', 'YELLOW', 'RED')),
    -- GREEN: 官方志愿者(医院导医/地铁站务) 工作证验证
    -- YELLOW: 场所固定志愿者(退休人员/学生) 实名+人脸+GPS
    -- RED: 社会流动志愿者 最高管控(Phase 3)
    workplace       VARCHAR(128),       -- 工作单位(官方志愿者)
    work_cert_url   VARCHAR(512),       -- 工作证照片URL
    face_verified   BOOLEAN DEFAULT FALSE,
    credit_score    INTEGER DEFAULT 100,
    total_trips     INTEGER DEFAULT 0,
    completed_trips INTEGER DEFAULT 0,
    avg_rating      DECIMAL(2,1) DEFAULT 5.0,
    audit_status    VARCHAR(10) DEFAULT 'PENDING' CHECK (audit_status IN ('PENDING', 'APPROVED', 'REJECTED')),
    audit_remark    VARCHAR(512),
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted         BOOLEAN DEFAULT FALSE
);

CREATE INDEX idx_vp_user_id  ON volunteer_profiles(user_id);
CREATE INDEX idx_vp_level    ON volunteer_profiles(volunteer_level);
CREATE INDEX idx_vp_audit    ON volunteer_profiles(audit_status);

-- ============================================
-- 3. 场所表（医院/银行/药店等）
-- ============================================
CREATE TABLE places (
    id              BIGSERIAL PRIMARY KEY,
    name            VARCHAR(128) NOT NULL,
    category        VARCHAR(30)  NOT NULL,  -- HOSPITAL/BANK/PHARMACY/SUPERMARKET/CIVIL_AFFAIRS/COMMUNITY/POST/TELECOM/STATION/PARK
    address         VARCHAR(256),
    location        geometry(Point, 4326),   -- PostGIS 地理坐标点
    phone           VARCHAR(20),
    opening_hours   VARCHAR(128),
    ble_uuid        VARCHAR(64),             -- BLE信标UUID
    guide_dog_friendly BOOLEAN DEFAULT FALSE,
    wheelchair_accessible BOOLEAN DEFAULT FALSE,
    priority        SMALLINT DEFAULT 0,      -- 优先级: P0=2 P1=1 P2=0
    status          SMALLINT DEFAULT 1,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted         BOOLEAN DEFAULT FALSE
);

CREATE INDEX idx_places_category ON places(category);
CREATE INDEX idx_places_location ON places USING GIST(location);

-- ============================================
-- 4. 志愿者-场所绑定表
-- ============================================
CREATE TABLE volunteer_places (
    id              BIGSERIAL PRIMARY KEY,
    volunteer_id    BIGINT NOT NULL REFERENCES users(id),
    place_id        BIGINT NOT NULL REFERENCES places(id),
    status          SMALLINT DEFAULT 1,  -- 1:有效 0:已解绑
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(volunteer_id, place_id)
);

-- ============================================
-- 5. 出行任务表
-- ============================================
CREATE TABLE trips (
    id                  BIGSERIAL PRIMARY KEY,
    trip_no             VARCHAR(32)  NOT NULL,    -- 任务编号
    blind_user_id       BIGINT NOT NULL REFERENCES users(id),
    volunteer_id        BIGINT REFERENCES users(id),
    family_user_id      BIGINT REFERENCES users(id),  -- 关联的亲友
    -- 行程信息
    origin_name         VARCHAR(256) NOT NULL,    -- 起点名称
    origin_location     geometry(Point, 4326),    -- 起点坐标
    dest_name           VARCHAR(256) NOT NULL,    -- 目的地名称
    dest_location       geometry(Point, 4326),    -- 目的地坐标
    place_id            BIGINT REFERENCES places(id), -- 目的地场所ID
    purpose             VARCHAR(30)  NOT NULL,    -- 出行目的: ERRAND(办事) LEISURE(休闲) COMMUTE(通勤)
    transport_type      VARCHAR(20)  NOT NULL,    -- 出行方式: TAXI BUS SUBWAY WALK
    -- 四段进度
    segment_departure   SMALLINT DEFAULT 0,       -- 出发段: 0未开始 1进行中 2完成
    segment_transit     SMALLINT DEFAULT 0,       -- 路程段
    segment_arrival     SMALLINT DEFAULT 0,       -- 到达段
    segment_service     SMALLINT DEFAULT 0,       -- 办事段
    -- 状态
    status              VARCHAR(20) DEFAULT 'PENDING',  -- PENDING→MATCHED→IN_PROGRESS→COMPLETED→CANCELLED
    scheduled_time      TIMESTAMP,                -- 计划出发时间
    start_time          TIMESTAMP,                -- 实际出发时间
    end_time            TIMESTAMP,                -- 完成时间
    cancel_reason       VARCHAR(512),
    -- 评价
    volunteer_rating    SMALLINT,                 -- 对志愿者评分 1-5
    volunteer_feedback  VARCHAR(512),
    blind_rating        SMALLINT,                 -- 对盲人评分(志愿者评)
    blind_feedback      VARCHAR(512),
    -- 安全
    sos_triggered       BOOLEAN DEFAULT FALSE,
    sos_time            TIMESTAMP,
    sos_location        geometry(Point, 4326),
    -- 记录
    created_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at          TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    deleted             BOOLEAN DEFAULT FALSE
);

CREATE UNIQUE INDEX uk_trips_trip_no ON trips(trip_no);
CREATE INDEX idx_trips_blind       ON trips(blind_user_id);
CREATE INDEX idx_trips_volunteer   ON trips(volunteer_id);
CREATE INDEX idx_trips_status      ON trips(status);
CREATE INDEX idx_trips_place       ON trips(place_id);
CREATE INDEX idx_trips_time        ON trips(scheduled_time);

-- ============================================
-- 6. 四段记录明细表
-- ============================================
CREATE TABLE trip_segments (
    id              BIGSERIAL PRIMARY KEY,
    trip_id         BIGINT NOT NULL REFERENCES trips(id),
    segment_type    VARCHAR(15) NOT NULL CHECK (segment_type IN ('DEPARTURE', 'TRANSIT', 'ARRIVAL', 'SERVICE')),
    status          VARCHAR(15) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'SKIPPED')),
    start_time      TIMESTAMP,
    end_time        TIMESTAMP,
    helper_type     VARCHAR(20),       -- APP / STAFF / VOLUNTEER
    helper_id       BIGINT REFERENCES users(id),
    remark          VARCHAR(512),
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_seg_trip ON trip_segments(trip_id);

-- ============================================
-- 7. GPS 轨迹记录表
-- ============================================
CREATE TABLE location_tracks (
    id              BIGSERIAL PRIMARY KEY,
    trip_id         BIGINT NOT NULL REFERENCES trips(id),
    user_id         BIGINT NOT NULL REFERENCES users(id),
    user_type       VARCHAR(10) NOT NULL CHECK (user_type IN ('BLIND', 'VOLUNTEER')),
    location        geometry(Point, 4326) NOT NULL,
    speed           DECIMAL(8,2),
    bearing         DECIMAL(5,2),
    altitude        DECIMAL(8,2),
    accuracy        DECIMAL(8,2),
    recorded_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_loc_trip ON location_tracks(trip_id);
CREATE INDEX idx_loc_time ON location_tracks(recorded_at);
CREATE INDEX idx_loc_geom ON location_tracks USING GIST(location);

-- ============================================
-- 8. SOS 告警表
-- ============================================
CREATE TABLE sos_alerts (
    id              BIGSERIAL PRIMARY KEY,
    trip_id         BIGINT REFERENCES trips(id),
    user_id         BIGINT NOT NULL REFERENCES users(id),
    location        geometry(Point, 4326),
    status          VARCHAR(15) DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'HANDLING', 'RESOLVED')),
    handler_id      BIGINT REFERENCES users(id),
    handle_remark   VARCHAR(512),
    handled_at      TIMESTAMP,
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_sos_user ON sos_alerts(user_id);
CREATE INDEX idx_sos_status ON sos_alerts(status);

-- ============================================
-- 9. 通知记录表
-- ============================================
CREATE TABLE notifications (
    id              BIGSERIAL PRIMARY KEY,
    user_id         BIGINT NOT NULL REFERENCES users(id),
    type            VARCHAR(20) NOT NULL,  -- SMS PUSH SYSTEM
    title           VARCHAR(128),
    content         VARCHAR(1024),
    related_id      BIGINT,               -- 关联的任务/告警ID
    related_type    VARCHAR(20),          -- TRIP/SOS/AUDIT
    is_read         BOOLEAN DEFAULT FALSE,
    sent_at         TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    read_at         TIMESTAMP
);

CREATE INDEX idx_notif_user ON notifications(user_id);
CREATE INDEX idx_notif_read ON notifications(is_read);

-- ============================================
-- 10. 交接确认记录表
-- ============================================
CREATE TABLE handover_records (
    id              BIGSERIAL PRIMARY KEY,
    trip_id         BIGINT NOT NULL REFERENCES trips(id),
    segment_type    VARCHAR(15) NOT NULL,
    from_type       VARCHAR(20) NOT NULL,  -- STAFF DRIVER VOLUNTEER
    from_id         BIGINT REFERENCES users(id),
    to_type         VARCHAR(20) NOT NULL,
    to_id           BIGINT REFERENCES users(id),
    location        geometry(Point, 4326),
    confirmed_by    BIGINT NOT NULL REFERENCES users(id),  -- 谁确认的
    created_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- 插入测试数据
-- ============================================

-- 管理员
INSERT INTO users (username, password, phone, real_name, role, verified, status)
VALUES ('admin', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
        '13800000000', '系统管理员', 'ADMIN', TRUE, 1);
-- 密码: admin123

-- 测试盲人用户
INSERT INTO users (username, password, phone, real_name, role, disability_type, verified, status)
VALUES ('blind_test', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
        '13800000001', '张明', 'BLIND', 'STICK', TRUE, 1);

-- 测试志愿者
INSERT INTO users (username, password, phone, real_name, role, verified, status)
VALUES ('volunteer_test', '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy',
        '13800000002', '李华', 'VOLUNTEER', TRUE, 1);

-- 志愿者资料
INSERT INTO volunteer_profiles (user_id, volunteer_level, credit_score, audit_status)
VALUES (3, 'YELLOW', 100, 'APPROVED');

-- 场所数据（北京部分地区，使用近似坐标）
INSERT INTO places (name, category, address, location, priority, guide_dog_friendly) VALUES
('北京协和医院',   'HOSPITAL',       '北京市东城区东华门街道帅府园1号',             ST_SetSRID(ST_MakePoint(116.4094, 39.9120), 4326), 2, TRUE),
('北京同仁医院',   'HOSPITAL',       '北京市东城区东交民巷1号',                    ST_SetSRID(ST_MakePoint(116.4125, 39.9032), 4326), 2, TRUE),
('中国工商银行(东城支行)', 'BANK',   '北京市东城区东长安街12号',                    ST_SetSRID(ST_MakePoint(116.4206, 39.9087), 4326), 2, FALSE),
('金象大药房(王府井店)', 'PHARMACY', '北京市东城区王府井大街218号',                  ST_SetSRID(ST_MakePoint(116.4156, 39.9160), 4326), 2, FALSE),
('北京市东城区民政局', 'CIVIL_AFFAIRS', '北京市东城区金宝街52号',                   ST_SetSRID(ST_MakePoint(116.4257, 39.9178), 4326), 1, FALSE),
('永辉超市(东城店)', 'SUPERMARKET',  '北京市东城区东直门外大街42号',                ST_SetSRID(ST_MakePoint(116.4408, 39.9420), 4326), 1, TRUE),
('东华门社区服务中心', 'COMMUNITY',  '北京市东城区灯市口西街34号',                  ST_SetSRID(ST_MakePoint(116.4131, 39.9179), 4326), 1, FALSE),
('北京站',         'STATION',       '北京市东城区毛家湾胡同甲13号',                 ST_SetSRID(ST_MakePoint(116.4282, 39.9047), 4326), 1, TRUE),
('天坛公园',       'PARK',          '北京市东城区天坛内东里7号',                    ST_SetSRID(ST_MakePoint(116.4173, 39.8822), 4326), 1, TRUE);

-- 志愿者绑定场所
INSERT INTO volunteer_places (volunteer_id, place_id) VALUES (3, 1), (3, 2), (3, 3);
