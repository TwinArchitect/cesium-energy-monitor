export type StationStatus = 'full' | 'high' | 'low' | 'offline'
export type StationType = 'solar' | 'wind'

/** 对数归一化后的视觉字段（由 server 计算） */
export interface StationVisual {
  barHeight: number   // 柱形图高度（像素），对数映射 power_mw [1,2100] → [8,120]
  barRadius: number   // 柱形图半径（像素），对数映射 price [0.01,1.0] → [4,20]
}

export interface EnergyStation {
  id:              string
  name:            string
  type:            StationType
  lat:             number
  lng:             number
  capacity_mw:     number        // 装机容量 MW
  power_mw:        number        // 当前出力 MW
  price_usd_kwh:   number        // 上网电价 USD/kWh
  status:          StationStatus
  visual:          StationVisual
  updatedAt:       number
}

/** SSE 推送消息体 */
export type SseMessage =
  | { type: 'init';  stations: EnergyStation[] }
  | { type: 'tick';  updated: Pick<EnergyStation, 'id' | 'status' | 'power_mw' | 'price_usd_kwh' | 'visual' | 'updatedAt'>[] }
