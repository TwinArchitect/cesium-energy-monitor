/**
 * Supabase Realtime 订阅 Hooks
 * 用于实时获取 assets, weather_grid, simulator_state 更新
 */

import { useEffect, useState, useCallback, useRef } from 'react'
import { isSupabaseConfigured, supabase } from '@/lib/supabase'
import type { RealtimeChannel } from '@supabase/supabase-js'
import type { Asset, WeatherGrid, SimulatorState } from '@/lib/database.types'

interface InitialSnapshot {
  assets: Asset[]
  weatherGrid: WeatherGrid[]
  simulatorState: SimulatorState | null
}

let initialSnapshotCache: InitialSnapshot | null = null
let initialSnapshotPromise: Promise<InitialSnapshot> | null = null

async function fetchInitialSnapshot(): Promise<InitialSnapshot> {
  if (!supabase) return { assets: [], weatherGrid: [], simulatorState: null }
  if (initialSnapshotCache) return initialSnapshotCache
  if (initialSnapshotPromise) return initialSnapshotPromise

  initialSnapshotPromise = (async () => {
    const [
      { data: assetsData, error: assetsErr },
      { data: gridData, error: gridErr },
      { data: stateData, error: stateErr },
    ] = await Promise.all([
      supabase.from('assets').select('*').order('name'),
      supabase.from('weather_grid').select('*').order('id'),
      supabase.from('simulator_state').select('*').eq('id', 1).maybeSingle(),
    ])

    if (assetsErr) throw new Error(`assets: ${assetsErr.message}`)
    if (gridErr) throw new Error(`weather_grid: ${gridErr.message}`)
    if (stateErr && stateErr.code !== 'PGRST116') {
      throw new Error(`simulator_state: ${stateErr.message}`)
    }

    const snapshot: InitialSnapshot = {
      assets: assetsData ?? [],
      weatherGrid: gridData ?? [],
      simulatorState: stateData ?? null,
    }

    initialSnapshotCache = snapshot
    return snapshot
  })()

  try {
    return await initialSnapshotPromise
  } finally {
    initialSnapshotPromise = null
  }
}

interface RealtimeData {
  assets: Asset[]
  weatherGrid: WeatherGrid[]
  simulatorState: SimulatorState | null
  isConnected: boolean
  lastUpdate: Date | null
  error: string | null
}

/**
 * 主 hook：订阅所有实时数据表
 */
export function useSupabaseRealtime(): RealtimeData {
  const [assets, setAssets] = useState<Asset[]>([])
  const [weatherGrid, setWeatherGrid] = useState<WeatherGrid[]>([])
  const [simulatorState, setSimulatorState] = useState<SimulatorState | null>(null)
  const [isConnected, setIsConnected] = useState(false)
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null)
  const [error, setError] = useState<string | null>(null)
  
  // 存储 channel 引用以便 cleanup
  const channelsRef = useRef<RealtimeChannel[]>([])
  // 每个 hook 实例使用唯一 channel 名称，避免多组件复用同名 channel 冲突
  const channelIdRef = useRef(`ch-${Math.random().toString(36).slice(2, 10)}`)

  // Batch buffer：逐条 Realtime 消息先累积，200ms 后一次性 flush，避免高频 re-render
  const assetBatchRef   = useRef<Map<string, Asset>>(new Map())
  const gridBatchRef    = useRef<Map<number, WeatherGrid>>(new Map())
  const assetTimerRef   = useRef<ReturnType<typeof setTimeout> | null>(null)
  const gridTimerRef    = useRef<ReturnType<typeof setTimeout> | null>(null)
  const BATCH_FLUSH_MS  = 200

  const flushAssetBatch = useCallback(() => {
    const batch = assetBatchRef.current
    if (batch.size === 0) return
    assetBatchRef.current = new Map()
    assetTimerRef.current = null
    setAssets(prev => {
      if (batch.size === 0) return prev
      const next = [...prev]
      for (const [id, a] of batch) {
        const idx = next.findIndex(x => x.id === id)
        if (idx >= 0) next[idx] = a
        else next.push(a)
      }
      return next
    })
    setLastUpdate(new Date())
  }, [])

  const flushGridBatch = useCallback(() => {
    const batch = gridBatchRef.current
    if (batch.size === 0) return
    gridBatchRef.current = new Map()
    gridTimerRef.current = null
    setWeatherGrid(prev => {
      if (batch.size === 0) return prev
      const next = [...prev]
      for (const [id, g] of batch) {
        const idx = next.findIndex(x => x.id === id)
        if (idx >= 0) next[idx] = g
        else next.push(g)
      }
      return next.sort((a, b) => a.id - b.id)
    })
    setLastUpdate(new Date())
  }, [])

  // 初始加载数据
  const loadInitialData = useCallback(async () => {
    try {
      const snapshot = await fetchInitialSnapshot()
      setAssets(snapshot.assets)
      setWeatherGrid(snapshot.weatherGrid)
      setSimulatorState(snapshot.simulatorState)
      setError(null)

      if (snapshot.assets.length === 0 || snapshot.weatherGrid.length === 0) {
        console.warn(
          '[Supabase] 初始查询返回空数组。请确认：1) VITE_SUPABASE_URL/VITE_SUPABASE_KEY 指向正确项目；2) RLS policy 允许 anon select。'
        )
      }
    } catch (err) {
      console.error('Failed to load initial data:', err)
      setError(err instanceof Error ? err.message : 'Unknown error')
    }
  }, [])

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setIsConnected(false)
      setError(null)
      return
    }
    const client = supabase

    // 如果已有 channel，不再创建（防止 StrictMode 双重执行）
    if (channelsRef.current.length > 0) return

    loadInitialData()

    try {
      // 订阅 assets 表（batch 缓冲）
      const assetsChannel = client
        .channel(`assets-changes-${channelIdRef.current}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'assets' },
          (payload) => {
            if (payload.eventType === 'UPDATE') {
              assetBatchRef.current.set((payload.new as Asset).id, payload.new as Asset)
              if (!assetTimerRef.current) {
                assetTimerRef.current = setTimeout(flushAssetBatch, BATCH_FLUSH_MS)
              }
            } else if (payload.eventType === 'INSERT') {
              assetBatchRef.current.set((payload.new as Asset).id, payload.new as Asset)
              if (!assetTimerRef.current) {
                assetTimerRef.current = setTimeout(flushAssetBatch, BATCH_FLUSH_MS)
              }
            }
          }
        )
        .subscribe((status) => {
          console.log('Assets channel status:', status)
          if (status === 'SUBSCRIBED') setIsConnected(true)
          if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            setIsConnected(false)
          }
        })

      // 订阅 weather_grid 表（batch 缓冲）
      const gridChannel = client
        .channel(`weather-grid-changes-${channelIdRef.current}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'weather_grid' },
          (payload) => {
            if (payload.eventType === 'UPDATE') {
              gridBatchRef.current.set((payload.new as WeatherGrid).id, payload.new as WeatherGrid)
              if (!gridTimerRef.current) {
                gridTimerRef.current = setTimeout(flushGridBatch, BATCH_FLUSH_MS)
              }
            } else if (payload.eventType === 'INSERT') {
              gridBatchRef.current.set((payload.new as WeatherGrid).id, payload.new as WeatherGrid)
              if (!gridTimerRef.current) {
                gridTimerRef.current = setTimeout(flushGridBatch, BATCH_FLUSH_MS)
              }
            }
          }
        )
        .subscribe()

      // 订阅 simulator_state 表（单条，量小，直接 set）
      const stateChannel = client
        .channel(`simulator-state-changes-${channelIdRef.current}`)
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'simulator_state' },
          (payload) => {
            if (payload.eventType === 'UPDATE' || payload.eventType === 'INSERT') {
              setSimulatorState(payload.new as SimulatorState)
              setLastUpdate(new Date())
            }
          }
        )
        .subscribe()

      // 存储 channel 引用
      channelsRef.current = [assetsChannel, gridChannel, stateChannel]
    } catch (err) {
      console.error('Failed to subscribe to channels:', err)
      setError(err instanceof Error ? err.message : 'Subscription failed')
    }

    return () => {
      // 清理所有 channel
      channelsRef.current.forEach((ch) => {
        client.removeChannel(ch)
      })
      channelsRef.current = []
      if (assetTimerRef.current) clearTimeout(assetTimerRef.current)
      if (gridTimerRef.current) clearTimeout(gridTimerRef.current)
    }
  }, [loadInitialData])

  return {
    assets,
    weatherGrid,
    simulatorState,
    isConnected,
    lastUpdate,
    error,
  }
}

/**
 * 计算视觉参数（高度/直径）
 * 对数处理确保大范围数值在 3D 场景中视觉合理
 */
export function calculateVisualParams(
  currentPower: number,
  unitPrice: number,
  multiplier: number = 50
) {
  // 高度 = Log10(current_power + 1) * multiplier
  const height = Math.log10(currentPower + 1) * multiplier
  
  // 直径 = Log10(unit_price * 100) * multiplier
  // 确保价格有视觉区分度
  const priceFactor = Math.max(1, unitPrice * 100)
  const diameter = Math.log10(priceFactor) * (multiplier * 0.6)

  return {
    height: Math.max(10, height),
    diameter: Math.max(5, diameter),
  }
}

/**
 * 计算财务损失
 */
export function calculateRevenueLoss(
  baseCapacity: number,
  currentPower: number,
  unitPrice: number
): number {
  const powerLoss = Math.max(0, baseCapacity - currentPower)
  return powerLoss * unitPrice * 1000 // $/h
}

/**
 * 获取天气影响颜色
 */
export function getWeatherColor(
  isSandstorm: boolean,
  irradiance: number
): { color: string; alpha: number } {
  if (isSandstorm) {
    // 沙尘暴：橙黄色，高不透明
    return { color: '#F59E0B', alpha: 0.7 }
  }
  
  if (irradiance < 300) {
    // 低光照：深蓝色
    return { color: '#3B82F6', alpha: 0.5 }
  }
  
  if (irradiance < 600) {
    // 中等光照：浅蓝
    return { color: '#93C5FD', alpha: 0.3 }
  }
  
  // 高光照：几乎透明
  return { color: '#E0F2FE', alpha: 0.1 }
}
