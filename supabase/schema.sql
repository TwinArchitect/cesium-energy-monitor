-- ============================================
-- GGE Energy Operations - Supabase Schema
-- 能源资产与气象网格数据模型
-- ============================================

-- 1. 能源资产表 (assets)
-- 存储所有电站的物理位置与财务参数
CREATE TABLE IF NOT EXISTS assets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    lng FLOAT8 NOT NULL,           -- 经度
    lat FLOAT8 NOT NULL,           -- 纬度
    base_capacity FLOAT8 NOT NULL, -- 额定功率 (MW)
    current_power FLOAT8 NOT NULL DEFAULT 0, -- 当前实际功率 (MW)
    unit_price FLOAT8 NOT NULL DEFAULT 0.05, -- 实时电价 ($/kWh)
    status TEXT NOT NULL DEFAULT 'active',   -- active | warning | critical | offline
    asset_type TEXT NOT NULL DEFAULT 'solar', -- solar | wind | thermal
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. 气象网格表 (weather_grid)
-- 格点化气象数据，用于沙尘暴模拟
CREATE TABLE IF NOT EXISTS weather_grid (
    id BIGSERIAL PRIMARY KEY,
    grid_x INT NOT NULL,           -- 网格X坐标
    grid_y INT NOT NULL,           -- 网格Y坐标
    lng FLOAT8 NOT NULL,           -- 经度
    lat FLOAT8 NOT NULL,           -- 纬度
    irradiance FLOAT8 NOT NULL DEFAULT 800, -- 光照度 0-1000
    is_sandstorm BOOLEAN NOT NULL DEFAULT FALSE, -- 是否沙尘暴影响
    wind_speed FLOAT8 DEFAULT 0,   -- 风速 (km/h)
    temperature FLOAT8 DEFAULT 25, -- 温度 (°C)
    updated_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(grid_x, grid_y)
);

-- 3. 模拟器状态表 (simulator_state)
-- 存储沙尘暴中心位置等全局状态
CREATE TABLE IF NOT EXISTS simulator_state (
    id INT PRIMARY KEY DEFAULT 1,
    storm_center_lng FLOAT8 DEFAULT -10,  -- 沙尘暴中心经度
    storm_center_lat FLOAT8 DEFAULT 25,   -- 沙尘暴中心纬度
    storm_radius FLOAT8 DEFAULT 500,       -- 沙尘暴影响半径 (km)
    storm_speed FLOAT8 DEFAULT 50,         -- 沙尘暴移动速度 (km/h)
    storm_direction FLOAT8 DEFAULT 90,     -- 移动方向 (度，0=北，90=东)
    scenario_mode TEXT DEFAULT 'normal',   -- normal | sandstorm | rain
    is_running BOOLEAN DEFAULT TRUE,
    tick_interval_ms INT DEFAULT 5000,   -- 模拟器 tick 间隔
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 插入默认模拟器状态
INSERT INTO simulator_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 4. 财务指标表 (metrics)
-- 实时计算的财务指标
CREATE TABLE IF NOT EXISTS metrics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    asset_id UUID REFERENCES assets(id) ON DELETE CASCADE,
    timestamp TIMESTAMPTZ DEFAULT NOW(),
    
    -- 功率相关
    expected_power FLOAT8,         -- 理论应发功率 (MW)
    actual_power FLOAT8,           -- 实际发电功率 (MW)
    power_loss FLOAT8,             -- 功率损失 (MW)
    
    -- 财务相关
    revenue_loss FLOAT8,           -- 收入损失 ($/h)
    weather_impact_factor FLOAT8,  -- 天气影响系数 0-1
    
    -- 实时计算
    live_revenue FLOAT8            -- 实时收入 ($/h)
);

-- 创建索引优化查询
CREATE INDEX IF NOT EXISTS idx_assets_location ON assets(lng, lat);
CREATE INDEX IF NOT EXISTS idx_assets_status ON assets(status);
CREATE INDEX IF NOT EXISTS idx_weather_grid_location ON weather_grid(lng, lat);
CREATE INDEX IF NOT EXISTS idx_weather_grid_coords ON weather_grid(grid_x, grid_y);
CREATE INDEX IF NOT EXISTS idx_metrics_asset_time ON metrics(asset_id, timestamp DESC);

-- 启用 Realtime 功能（忽略已加入的表）
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE assets;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE weather_grid;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE simulator_state;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE metrics;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 创建更新触发器自动更新 updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_assets_updated_at BEFORE UPDATE ON assets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_weather_grid_updated_at BEFORE UPDATE ON weather_grid
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_simulator_state_updated_at BEFORE UPDATE ON simulator_state
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 5. 初始化网格数据 (10x10 网格覆盖 -20°~70°E, 5°~45°N)
-- 北非、中东、地中海区域
DO $$
DECLARE
    x INT;
    y INT;
    lng_step FLOAT8 := 9.0;  -- (-20 to 70) / 10 = 9 degree per cell
    lat_step FLOAT8 := 4.0;  -- (5 to 45) / 10 = 4 degree per cell
    start_lng FLOAT8 := -20;
    start_lat FLOAT8 := 5;
    target_lng FLOAT8;
    target_lat FLOAT8;
BEGIN
    -- 清空旧网格数据
    DELETE FROM weather_grid;
    
    FOR x IN 0..9 LOOP
        FOR y IN 0..9 LOOP
            target_lng := start_lng + x * lng_step + lng_step / 2;
            target_lat := start_lat + y * lat_step + lat_step / 2;
            
            INSERT INTO weather_grid (grid_x, grid_y, lng, lat, irradiance, is_sandstorm)
            VALUES (
                x, y, target_lng, target_lat,
                -- 光照分 5 档：沙漠高光>深海夜晚低光，50~950
                CASE
                    WHEN x <= 1 AND y <= 2 THEN (50  + random() * 150)::INT   -- 西非低光带
                    WHEN x >= 8            THEN (600 + random() * 350)::INT   -- 中亚/南亚强光
                    WHEN y >= 7            THEN (200 + random() * 250)::INT   -- 南欧多云
                    WHEN x BETWEEN 4 AND 7 AND y BETWEEN 3 AND 6
                                           THEN (750 + random() * 200)::INT   -- 中东核心高光
                    ELSE                        (300 + random() * 400)::INT   -- 其余随机中段
                END,
                FALSE
            )
            ON CONFLICT (grid_x, grid_y) DO UPDATE SET
                lng = EXCLUDED.lng,
                lat = EXCLUDED.lat,
                irradiance = EXCLUDED.irradiance;
        END LOOP;
    END LOOP;
END $$;

-- 6. 初始化资产数据 (100 个电站，覆盖北非/中东/南欧/东非/中亚)
-- 功率范围: 20~2000 MW（100倍差距）
-- 电价范围: 0.02~0.28 $/kWh（14倍差距）
-- 利用率: offline/critical/warning/low/mid/high 全档覆盖
INSERT INTO assets (name, lng, lat, base_capacity, current_power, unit_price, status, asset_type) VALUES
-- 北非 (20) — 混合高低功率
('Sahara Solar Alpha',    10.5,  25.3, 2000, 1850, 0.03, 'active',   'solar'),
('Niger Wind Farm',        8.2,  16.5,   80,   18,  0.22, 'warning',  'wind'),
('Mali Solar Complex',    -5.8,  14.2,  120,    0,  0.05, 'offline',  'solar'),
('Algeria Thermal A',      3.1,  27.8, 1500, 1320, 0.03, 'active',   'thermal'),
('Libya Solar Belt',      18.5,  28.5,  900,  810, 0.04, 'active',   'solar'),
('Egypt Wind Delta',      30.8,  29.9,   40,   12,  0.26, 'critical', 'wind'),
('Tunisia Solar H',       10.2,  34.0,  350,  280, 0.06, 'active',   'solar'),
('Morocco Wind G',        -6.8,  32.0,  500,  195, 0.09, 'warning',  'wind'),
('Algeria Solar B',        2.5,  30.5,  800,  720, 0.04, 'active',   'solar'),
('Libya Wind Coast',      13.2,  32.8,   30,    0,  0.05, 'offline',  'wind'),
('Egypt Solar Aswan',     32.9,  24.1, 1800, 1640, 0.03, 'active',   'solar'),
('Sudan Wind Khartoum',   32.5,  15.6,   60,   22,  0.20, 'warning',  'wind'),
('Chad Solar Central',    17.0,  15.0,  200,   70, 0.12, 'warning',  'solar'),
('Niger Thermal South',    8.0,  13.5,  400,  360, 0.04, 'active',   'thermal'),
('Mauritania Wind',      -11.0,  20.0,   20,    0,  0.05, 'offline',  'wind'),
('Mali Thermal North',    -2.0,  18.0,  600,  540, 0.04, 'active',   'thermal'),
('Egypt Wind Sinai',      33.5,  29.0,  450,  400, 0.05, 'active',   'wind'),
('Libya Thermal Benghazi',20.1,  32.1, 1200, 1050, 0.03, 'active',   'thermal'),
('Algeria Wind Oran',     -0.6,  35.7,  100,   38,  0.18, 'warning',  'wind'),
('Morocco Solar Agadir',  -9.6,  30.4,  700,  630, 0.04, 'active',   'solar'),
-- 中东 (25) — 巨型+袖珍并存
('Saudi Solar One',       42.3,  25.0, 2000, 1900, 0.02, 'active',   'solar'),
('UAE Thermal Hub',       54.4,  24.4, 1800, 1620, 0.03, 'active',   'thermal'),
('Oman Wind Park',        57.0,  23.6,  500,  460, 0.05, 'active',   'wind'),
('Yemen Solar Site',      48.5,  15.3,   50,   14,  0.25, 'critical', 'solar'),
('Turkey Wind North',     35.2,  39.9,  800,  720, 0.04, 'active',   'wind'),
('Iran Solar East',       55.8,  32.5,  900,  810, 0.04, 'active',   'solar'),
('Iraq Thermal B',        44.4,  33.3, 1200, 1080, 0.03, 'active',   'thermal'),
('Syria Solar C',         38.0,  35.2,   25,    0,  0.05, 'offline',  'solar'),
('Jordan Wind A',         36.0,  31.0,  300,  115, 0.14, 'warning',  'wind'),
('Israel Solar D',        34.8,  31.5,  600,  545, 0.05, 'active',   'solar'),
('Lebanon Wind E',        35.8,  33.9,   20,    5,  0.28, 'critical', 'wind'),
('Cyprus Solar F',        33.4,  35.2,  150,  130, 0.06, 'active',   'solar'),
('Kuwait Solar Bay',      47.8,  29.3,  700,  630, 0.04, 'active',   'solar'),
('Qatar Wind Peninsula',  51.2,  25.3,  450,  405, 0.05, 'active',   'wind'),
('Bahrain Solar Island',  50.5,  26.2,   80,   65, 0.07, 'active',   'solar'),
('Saudi Wind Tabuk',      36.5,  28.4, 1500, 1350, 0.03, 'active',   'wind'),
('UAE Solar Abu Dhabi',   54.0,  24.5, 2000, 1800, 0.02, 'active',   'solar'),
('Oman Thermal Sohar',    56.7,  24.3,  800,  720, 0.04, 'active',   'thermal'),
('Iran Wind Zahedan',     60.8,  29.5,  350,  130, 0.15, 'warning',  'wind'),
('Turkey Solar Konya',    32.5,  37.9,  600,  540, 0.04, 'active',   'solar'),
('Turkey Thermal Ankara', 32.8,  39.9, 1000,  900, 0.03, 'active',   'thermal'),
('Iraq Solar Basra',      47.8,  30.5,  550,  495, 0.05, 'active',   'solar'),
('Saudi Thermal Riyadh',  46.7,  24.7, 2000, 1800, 0.02, 'active',   'thermal'),
('Yemen Wind Aden',       45.1,  12.8,   30,    0,  0.05, 'offline',  'wind'),
('Iran Solar Isfahan',    51.7,  32.7,  700,  630, 0.04, 'active',   'solar'),
-- 南欧 (15) — 电价最高区
('Spain Solar Seville',   -5.9,  37.4, 1000,  900, 0.07, 'active',   'solar'),
('Portugal Wind Lisbon',  -9.1,  38.7,  400,  155, 0.18, 'warning',  'wind'),
('Greece Solar Athens',   23.7,  38.0,  350,  310, 0.08, 'active',   'solar'),
('Italy Wind Sicily',     14.3,  37.5,   60,   22,  0.22, 'critical', 'wind'),
('Spain Wind Zaragoza',   -0.9,  41.7,  700,  630, 0.06, 'active',   'wind'),
('Turkey Wind Izmir',     27.1,  38.4,  500,  450, 0.05, 'active',   'wind'),
('Greece Wind Crete',     25.1,  35.3,  200,   76, 0.16, 'warning',  'wind'),
('Italy Solar Naples',    14.2,  40.8,  300,  270, 0.07, 'active',   'solar'),
('Spain Thermal Madrid',  -3.7,  40.4, 1200, 1080, 0.06, 'active',   'thermal'),
('Portugal Solar Porto',  -8.6,  41.2,  500,  450, 0.07, 'active',   'solar'),
('Malta Solar Island',    14.5,  35.9,   20,   15,  0.24, 'active',   'solar'),
('Cyprus Wind Nicosia',   33.3,  35.2,   40,    0,  0.05, 'offline',  'wind'),
('Greece Thermal Thessaloniki', 22.9, 40.6, 800, 720, 0.06, 'active', 'thermal'),
('Italy Wind Sardinia',    9.1,  40.1,  250,   95, 0.17, 'warning',  'wind'),
('Spain Solar Granada',   -3.6,  37.2, 1500, 1350, 0.07, 'active',   'solar')
ON CONFLICT DO NOTHING;
