import { useState } from 'react'
import type { EnergyStation } from '@/types/station'

export interface UseEnergyStationsResult {
  stations:  EnergyStation[]
  connected: boolean
  error:     string | null
}

/**
 * 旧 SSE 接口已废弃，返回空占位
 */
export function useEnergyStations(): UseEnergyStationsResult {
  const [stations]  = useState<EnergyStation[]>([])
  return { stations, connected: false, error: null }
}
