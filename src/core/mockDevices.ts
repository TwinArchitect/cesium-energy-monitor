import type { Device, DeviceStatus } from '@/types'

function rand(min: number, max: number) {
  return Math.random() * (max - min) + min
}

/**
 * 中东混合能源电网—•20 个固定节点
 * 链路：wind/solar(发电源) → substation(汇聚挤纽) → pipeline(输送干线)
 * 局部：山地风机场区(NW) + 沙漠光伏场区(SE) + 共两个变电站中心
 */
const FIXED_DEVICES: Omit<Device, 'updatedAt'>[] = [
  // ── 风机场：西北高地 ────────────────
  { id: 'wt-1', name: 'Wind Farm α', type: 'wind_turbine', lat: 26.8, lng: 42.2, status: 'normal',   power: 4.2, temperature: 32 },
  { id: 'wt-2', name: 'Wind Farm β', type: 'wind_turbine', lat: 27.5, lng: 43.8, status: 'warning',  power: 2.8, temperature: 45 },
  { id: 'wt-3', name: 'Wind Farm γ', type: 'wind_turbine', lat: 25.9, lng: 41.5, status: 'normal',   power: 3.6, temperature: 35 },
  { id: 'wt-4', name: 'Wind Farm δ', type: 'wind_turbine', lat: 28.1, lng: 44.5, status: 'critical', power: 4.8, temperature: 71 },
  { id: 'wt-5', name: 'Wind Farm ε', type: 'wind_turbine', lat: 26.2, lng: 40.8, status: 'normal',   power: 3.1, temperature: 38 },
  // ── 光伏场：东南沙漠 ────────────────
  { id: 'sp-1', name: 'Solar Array A', type: 'solar_panel', lat: 23.5, lng: 46.8, status: 'normal',   power: 3.9, temperature: 58 },
  { id: 'sp-2', name: 'Solar Array B', type: 'solar_panel', lat: 22.8, lng: 48.2, status: 'normal',   power: 4.5, temperature: 62 },
  { id: 'sp-3', name: 'Solar Array C', type: 'solar_panel', lat: 24.2, lng: 47.6, status: 'warning',  power: 2.1, temperature: 67 },
  { id: 'sp-4', name: 'Solar Array D', type: 'solar_panel', lat: 22.1, lng: 46.3, status: 'critical', power: 1.4, temperature: 79 },
  // ── 变电站：中心汇聚枚纽 ───────────
  { id: 'ss-1', name: 'Substation RIYADH',  type: 'substation', lat: 24.7, lng: 46.7, status: 'normal',  power: 9.8, temperature: 41 },
  { id: 'ss-2', name: 'Substation MECCA',   type: 'substation', lat: 21.4, lng: 39.8, status: 'normal',  power: 8.2, temperature: 44 },
  { id: 'ss-3', name: 'Substation MEDINA',  type: 'substation', lat: 24.5, lng: 39.6, status: 'warning', power: 6.5, temperature: 53 },
  { id: 'ss-4', name: 'Substation DAMMAM',  type: 'substation', lat: 26.4, lng: 50.1, status: 'normal',  power: 7.8, temperature: 46 },
  { id: 'ss-5', name: 'Substation JEDDAH',  type: 'substation', lat: 21.5, lng: 39.2, status: 'normal',  power: 8.9, temperature: 42 },
  { id: 'ss-6', name: 'Substation TAIF',    type: 'substation', lat: 21.3, lng: 40.4, status: 'normal',  power: 5.4, temperature: 38 },
  // ── 输送干线 ───────────────────────
  { id: 'pl-1', name: 'Pipeline NORTH',  type: 'pipeline', lat: 28.0, lng: 46.0, status: 'normal',  power: 6.2, temperature: 36, pressure: 5.8 },
  { id: 'pl-2', name: 'Pipeline EAST',   type: 'pipeline', lat: 25.5, lng: 49.8, status: 'normal',  power: 5.8, temperature: 39, pressure: 6.1 },
  { id: 'pl-3', name: 'Pipeline SOUTH',  type: 'pipeline', lat: 20.5, lng: 44.8, status: 'warning', power: 3.9, temperature: 47, pressure: 4.2 },
  { id: 'pl-4', name: 'Pipeline WEST',   type: 'pipeline', lat: 23.8, lng: 38.2, status: 'normal',  power: 4.7, temperature: 41, pressure: 5.3 },
  { id: 'pl-5', name: 'Pipeline EXPORT', type: 'pipeline', lat: 27.2, lng: 49.2, status: 'offline', power: 0,   temperature: 28, pressure: 0 },
]

/**
 * 生成输电网络支援层数据。
 * 这里更偏演示叙事：少量关键资产点 + 枢纽 + 输电线，比纯海量点更可读。
 */
export function generateMassiveDevices(count: number = 420): Device[] {
  const devices: Device[] = []
  const types: Device['type'][] = ['wind_turbine', 'solar_panel', 'solar_panel', 'substation', 'pipeline']
  const statuses: DeviceStatus[] = ['normal', 'warning', 'critical', 'offline']
  const weights = [0.95, 0.04, 0.008, 0.002]

  // Match the geospatial twin theatre: North Africa, Middle East, and South Europe.
  const regions = [
    { name: 'SaharaSolar', lat: 25.5, lng: 10.5, radius: 7.5 },
    { name: 'SaudiSolar', lat: 24.7, lng: 45.8, radius: 6.5 },
    { name: 'UAESolar', lat: 24.3, lng: 54.5, radius: 3.8 },
    { name: 'EgyptWind', lat: 27.4, lng: 32.7, radius: 4.6 },
    { name: 'TurkeyWind', lat: 38.5, lng: 32.8, radius: 5.4 },
    { name: 'SouthEuropeGrid', lat: 38.4, lng: -4.5, radius: 5.8 },
  ]

  for (let i = 0; i < count; i++) {
    const region = regions[Math.floor(Math.random() * regions.length)]
    const angle = Math.random() * Math.PI * 2
    const distance = Math.sqrt(Math.random()) * region.radius
    const lat = region.lat + Math.sin(angle) * distance
    const lng = region.lng + Math.cos(angle) * distance * 0.8 // 压缩经度避免变形

    // 按权重随机选择状态
    const statusRoll = Math.random()
    let status: DeviceStatus = 'normal'
    let cumsum = 0
    for (let j = 0; j < statuses.length; j++) {
      cumsum += weights[j]
      if (statusRoll < cumsum) {
        status = statuses[j]
        break
      }
    }

    const type = types[Math.floor(Math.random() * types.length)]
    const isPipeline = type === 'pipeline'

    devices.push({
      id: `dev-${i.toString().padStart(6, '0')}`,
      name: `${type}-${region.name}-${i}`,
      type,
      lat,
      lng,
      status,
      power: isPipeline ? rand(2.5, 9) : rand(0.8, 8),
      temperature: status === 'critical' ? rand(62, 86) : rand(20, 58),
      pressure: isPipeline ? rand(2, 8) : undefined,
      updatedAt: Date.now(),
    })
  }

  return devices
}

export function generateDevices(): Device[] {
  // 默认返回 300 个设备（保留原有行为）
  return FIXED_DEVICES.map((d) => ({ ...d, updatedAt: Date.now() }))
}

/** 每秒小幅度游走设备数据，模拟实时传感器 */
export function tickDevices(devices: Device[]): Device[] {
  return devices.map((d) => {
    if (d.status === 'offline') return d
    return {
      ...d,
      power:       Math.max(0, d.power + rand(-0.08, 0.08)),
      temperature: Math.max(10, Math.min(100, d.temperature + rand(-0.3, 0.3))),
      pressure:    d.pressure != null
        ? Math.max(1, Math.min(10, d.pressure + rand(-0.03, 0.03)))
        : undefined,
      updatedAt: Date.now(),
    }
  })
}
