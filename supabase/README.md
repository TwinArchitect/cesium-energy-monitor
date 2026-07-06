# Supabase + Cesium 能源监测系统架构

## 架构概览

```
┌─────────────────────────────────────────────────────────────┐
│                     前端 (React + Cesium)                    │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐       │
│  │ StationLayer │  │ WeatherAlert │  │ ControlPanel │       │
│  │   (3D渲染)    │  │   (告警面板)  │  │   (控制面板)  │       │
│  └──────────────┘  └──────────────┘  └──────────────┘       │
│                           │                                  │
│                    useSupabaseRealtime                       │
│                           │                                  │
│              Supabase Realtime WebSocket                     │
└───────────────────────────┬─────────────────────────────────┘
                            │
┌───────────────────────────▼─────────────────────────────────┐
│                      Supabase 后端                           │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │  assets  │  │ weather_ │  │ simulator│  │  metrics │   │
│  │  (电站)   │  │   grid   │  │  _state  │  │ (财务指标) │   │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘   │
│                            │                                │
│                    Realtime 订阅触发                          │
└────────────────────────────┬────────────────────────────────┘
                             │
┌────────────────────────────▼────────────────────────────────┐
│                   Node.js 模拟器 (独立进程)                   │
│                         simulator.js                         │
│  - 每 5 秒移动沙尘暴中心                                     │
│  - 计算每个网格的光照度                                      │
│  - 更新电站 current_power                                   │
└─────────────────────────────────────────────────────────────┘
```

## 快速启动

### 1. 配置 Supabase

1. 创建 Supabase 项目
2. 在 SQL Editor 中执行 `schema.sql`
3. 获取两种 Key：
   - **Publishable key** (anon/public)：给前端用，只读权限
   - **Secret (Service Role) key**：给后端模拟器用，完整读写权限

4. 前端配置（根目录 `.env`）：

```
VITE_SUPABASE_URL=https://xxxx.supabase.co
VITE_SUPABASE_KEY=eyJ...  # Publishable key (anon)

VITE_CESIUM_ION_TOKEN=eyJ...
```

5. 后端配置（`server/.env`）：

```
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_SERVICE_KEY=eyJ...  # Secret key (Service Role)
```

> ⚠️ **安全提示**: Service Key 拥有完整数据库权限，**绝不能**暴露到前端或 Git！

### 2. 安装依赖

```bash
# 前端依赖
pnpm install

# 后端依赖
cd server && pnpm install
```

### 3. 启动服务

```bash
# 终端 1: 启动模拟器 (必须先启动，否则前端无数据)
cd server && pnpm simulator

# 终端 2: 启动前端
pnpm dev
```

## 数据流

1. **模拟器 tick (5s)**:
   - 沙尘暴中心位置更新 (storm_center_lng, storm_center_lat)
   - 计算每个 weather_grid 格点的 irradiance 和 is_sandstorm
   - 根据最近的天气格点更新每个 asset 的 current_power
   - 随机波动 unit_price
   - 批量写入 Supabase

2. **Realtime 推送**:
   - Supabase 检测表变更
   - 通过 WebSocket 推送到所有连接的客户端

3. **前端渲染**:
   - useSupabaseRealtime hook 接收更新
   - StationLayer 重新渲染柱体 (高度=current_power, 直径=unit_price)
   - 天气网格显示为半透明矩形 (沙尘暴=橙色, 正常=蓝色)
   - WeatherAlertPanel 计算收入损失并显示告警

## 表结构

### assets (能源资产)
- `current_power`: 实时功率 (受天气影响)
- `base_capacity`: 额定功率
- `unit_price`: 实时电价
- `status`: active/warning/critical/offline

### weather_grid (气象网格)
- 10x10 网格覆盖 -20°~70°E, 5°~45°N
- `is_sandstorm`: 是否在沙尘暴范围内
- `irradiance`: 光照度 0-1000

### simulator_state (模拟器状态)
- 沙尘暴中心位置和移动参数
- 可通过控制面板修改

### metrics (财务指标)
- 每次 tick 计算的 revenue_loss 和 live_revenue
- 用于告警面板显示

## 视觉参数计算

```typescript
// 柱体高度 (对数处理，确保大小电站都能看清)
height = Log10(current_power + 1) * multiplier * 1000  // Cesium 单位

// 柱体直径 (反映电价)
diameter = Log10(unit_price * 100) * multiplier * 100

// 天气网格颜色
is_sandstorm = true  → 橙色, alpha=0.7
irradiance < 300     → 蓝色, alpha=0.5
irradiance > 600     → 透明/浅蓝
```

## 控制接口

模拟器暴露以下控制函数：

```javascript
// server/src/simulator.js
pause()           // 暂停模拟
resume()          // 恢复模拟
resetStorm()      // 重置沙尘暴到西侧
setScenario(mode) // 切换场景: 'normal' | 'sandstorm' | 'rain'
```

可通过 API 或控制面板调用。
