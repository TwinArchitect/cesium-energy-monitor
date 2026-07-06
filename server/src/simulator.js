/**
 * GGE Energy Simulator
 * 离散天气状态机 + 天文公式光照计算
 * 后端为唯一计算源，前端只读
 */

import { createClient } from '@supabase/supabase-js'
import { haversineDistance } from './utils/geo.js'

// ── 环境变量 ──────────────────────────────
const SUPABASE_URL = process.env.SUPABASE_URL || ''
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_KEY || ''

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error('❌ Missing SUPABASE_URL or SUPABASE_SERVICE_KEY')
  process.exit(1)
}

const supabase = createClient(SUPABASE_URL, SUPABASE_KEY)

const POWER_PRICE_MIN = 0.02
const POWER_PRICE_MAX = 0.28

// ── 天气状态机 ────────────────────────────
const WEATHER_MACHINE = {
  sunny: {
    coeffRange: [0.85, 1.00],
    next: { sunny: 0.90, cloudy: 0.08, rain: 0.02 },
  },
  cloudy: {
    coeffRange: [0.40, 0.70],
    next: { sunny: 0.20, cloudy: 0.60, rain: 0.20 },
  },
  rain: {
    coeffRange: [0.15, 0.35],
    next: { cloudy: 0.30, rain: 0.50, sandstorm: 0.20 },
  },
  sandstorm: {
    coeffRange: [0.05, 0.20],
    next: { rain: 0.10, sandstorm: 0.70, sunny: 0.20 },
  },
}

// ── 纯计算函数（可独立测试）────────────────

/** 太阳赤纬简化近似（度），dayOfYear=172 约夏至 */
function solarDeclination(dayOfYear) {
  return 23.45 * Math.sin((360 * (284 + dayOfYear) / 365) * Math.PI / 180)
}

/** 太阳高度角（度），altitude>0 表示白天 */
function solarAltitude(lat, _lng, hourOfDay, dayOfYear = 172) {
  const decRad = solarDeclination(dayOfYear) * Math.PI / 180
  const latRad = lat * Math.PI / 180
  const hourAngle = 15 * (hourOfDay - 12) * Math.PI / 180
  const sinAlt = Math.sin(latRad) * Math.sin(decRad) +
    Math.cos(latRad) * Math.cos(decRad) * Math.cos(hourAngle)
  return Math.asin(Math.max(-1, Math.min(1, sinAlt))) * 180 / Math.PI
}

/** 天文辐照度（0~1000），基于纬度+时间 */
function astronomicalIrradiance(lat, lng, hourOfDay, dayOfYear = 172) {
  const alt = solarAltitude(lat, lng, hourOfDay, dayOfYear)
  if (alt <= 0) return 0
  // 正午赤道夏至约 1000 W/m²，用 sin(高度角) 近似
  return Math.min(1000, 1000 * Math.sin(alt * Math.PI / 180))
}

/** 空间微扰噪声（0.6~1.4），让相邻 cell 有差异 */
function spatialNoise(lng, lat) {
  return 0.6 + 0.8 * (
    Math.sin(lng * 0.31 + lat * 0.47) * 0.40 +
    Math.sin(lng * 0.73 - lat * 0.19) * 0.30 +
    Math.sin(lng * 0.13 + lat * 0.83) * 0.20 +
    Math.cos(lng * 0.57 + lat * 0.61) * 0.10 +
    0.5
  )
}

/** 天气状态转移：按概率随机抽下一个状态 */
function nextWeatherState(current) {
  const probs = WEATHER_MACHINE[current].next
  const roll = Math.random()
  let cum = 0
  for (const [state, p] of Object.entries(probs)) {
    cum += p
    if (roll < cum) return state
  }
  return current
}

/** 确定性天气系数：同一天同一天气返回固定值，避免抖动 */
function seededCoeff(weatherType, dateSeed) {
  const [min, max] = WEATHER_MACHINE[weatherType].coeffRange
  // 用日期做简单确定性 hash
  let h = 2166136261
  const str = `${weatherType}-${dateSeed}`
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)
  }
  const t = ((h >>> 0) % 10000) / 10000
  return min + t * (max - min)
}

/** 计算单格点有效辐照度（timestamp 用于确定性天气系数） */
function effectiveIrradiance(lng, lat, hourOfDay, weatherType, dayOfYear = 172, timestamp) {
  const astro = astronomicalIrradiance(lat, lng, hourOfDay, dayOfYear)
  const dateSeed = new Date(timestamp).toISOString().slice(0, 10) // YYYY-MM-DD
  const coeff = seededCoeff(weatherType, dateSeed)
  const noise = spatialNoise(lng, lat)
  return Math.max(0, Math.min(1000, astro * coeff * noise))
}

/** 计算单电站实际功率和状态 */
function calcAssetFromCell(asset, cell) {
  const irrFactor = cell.irradiance / 1000
  const efficiency = asset.asset_type === 'solar' ? 0.95 : 0.85
  const newPower = asset.base_capacity * irrFactor * efficiency

  // 电价：供给少时价格高（反向关系）
  const basePrice = 0.05 + (asset.base_capacity > 500 ? -0.02 : 0.03)
  const scarcity = Math.max(0, 1 - irrFactor)
  const newPrice = Math.max(POWER_PRICE_MIN,
    Math.min(POWER_PRICE_MAX, basePrice + scarcity * 0.15 + (Math.random() - 0.5) * 0.02))

  // 状态
  const lossRatio = asset.base_capacity > 0
    ? (asset.base_capacity - newPower) / asset.base_capacity
    : 0
  let newStatus = 'active'
  if (newPower <= 0) newStatus = 'offline'
  else if (lossRatio > 0.5) newStatus = 'critical'
  else if (lossRatio > 0.25 || cell.is_sandstorm) newStatus = 'warning'

  return {
    current_power: Math.round(newPower * 10) / 10,
    unit_price: Math.round(newPrice * 1000) / 1000,
    status: newStatus,
  }
}

// ── Supabase 读写 ─────────────────────────

async function readGrid() {
  const { data } = await supabase.from('weather_grid').select('*')
  return data || []
}

async function readAssets() {
  const { data } = await supabase.from('assets').select('*')
  return data || []
}

async function readSimState() {
  const { data } = await supabase.from('simulator_state').select('*').eq('id', 1).single()
  return data
}

// ── 请求级计算（不写入 DB）───────────────

/** 为给定 UTC 时间 + 天气类型计算全量数据 */
export async function calculateForTime(timestamp, weatherType = 'auto') {
  const t = new Date(timestamp)
  const hourOfDay = t.getUTCHours() + t.getUTCMinutes() / 60
  const dayOfYear = Math.floor((t - new Date(t.getUTCFullYear(), 0, 0)) / 86400000)
  const dateSeed = t.toISOString().slice(0, 10)

  // 加载静态数据
  const [grid, assets] = await Promise.all([readGrid(), readAssets()])

  // 确定天气
  let wt = weatherType
  if (wt === 'auto') {
    // 基于日期 seed 从 sunny 开始做一次马尔可夫转移，每天固定天气
    // 简化：用日期 hash 映射到天气
    let h = 0
    for (let i = 0; i < dateSeed.length; i++) {
      h = (h * 31 + dateSeed.charCodeAt(i)) & 0xffffffff
    }
    const keys = Object.keys(WEATHER_MACHINE)
    wt = keys[Math.abs(h) % keys.length]
  }
  if (!WEATHER_MACHINE[wt]) wt = 'sunny'

  const coeff = seededCoeff(wt, dateSeed)

  // 计算 grid
  const simGrid = grid.map(cell => ({
    ...cell,
    irradiance: Math.round(Math.max(0, Math.min(1000,
      effectiveIrradiance(cell.lng, cell.lat, hourOfDay, wt, dayOfYear, timestamp)
    ))),
    is_sandstorm: wt === 'sandstorm',
  }))

  // 计算 assets
  const simAssets = assets.map(asset => {
    let nearest = grid[0]
    let minDist = Infinity
    for (const cell of simGrid) {
      const d = haversineDistance(asset.lat, asset.lng, cell.lat, cell.lng)
      if (d < minDist) { minDist = d; nearest = cell }
    }
    const { current_power, unit_price, status } = calcAssetFromCell(asset, nearest)
    return {
      ...asset,
      current_power,
      unit_price,
      status,
    }
  })

  const totalPower = simAssets.reduce((s, a) => s + (a.current_power || 0), 0)
  const avgPrice = simAssets.length
    ? simAssets.reduce((s, a) => s + (a.unit_price || 0), 0) / simAssets.length
    : 0

  return {
    timestamp: t.toISOString(),
    weatherType: wt,
    weatherCoeff: coeff,
    hourOfDay,
    grid: simGrid,
    assets: simAssets,
    totalPower: Math.round(totalPower * 10) / 10,
    avgPrice: Math.round(avgPrice * 1000) / 1000,
  }
}

/** 计算 24h 预览序列（每 30 分钟一帧） */
export async function calculateDayPreview(startTimestamp) {
  const start = new Date(startTimestamp)
  const frames = []
  for (let i = 0; i < 48; i++) {
    const t = new Date(start.getTime() + i * 30 * 60000)
    frames.push(await calculateForTime(t.toISOString(), 'auto'))
  }
  return frames
}
