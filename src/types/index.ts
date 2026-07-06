import type { EnergyStation } from './station'
export type { EnergyStation, StationStatus } from './station'

export type DeviceStatus = 'normal' | 'warning' | 'critical' | 'offline'

export interface Device {
  id: string
  name: string
  type: 'wind_turbine' | 'solar_panel' | 'substation' | 'pipeline'
  lat: number
  lng: number
  clusterCount?: number
  status: DeviceStatus
  power: number       // MW
  temperature: number // °C
  pressure?: number   // bar（管道专用）
  updatedAt: number
}

export interface AlertEntry {
  id: string
  deviceId: string
  deviceName: string
  severity: 'warning' | 'critical'
  message: string
  timestamp: number
}

export interface AppState {
  devices: Device[]
  alerts: AlertEntry[]
  selectedDeviceId: string | null
  isLoaded: boolean
  flyInComplete: boolean
  isPointStreaming: boolean
  pointStreamingProgress: number
  // 绿能电站（SSE 实时）
  stations: EnergyStation[]
  sseConnected: boolean
  setDevices: (devices: Device[]) => void
  updateDevice: (id: string, patch: Partial<Device>) => void
  pushAlert: (alert: AlertEntry) => void
  dismissAlert: (id: string) => void
  setSelectedDevice: (id: string | null) => void
  setLoaded: (v: boolean) => void
  setFlyInComplete: (v: boolean) => void
  setPointStreaming: (v: boolean) => void
  setPointStreamingProgress: (v: number) => void
  setStations: (stations: EnergyStation[]) => void
  setSseConnected: (v: boolean) => void
}
