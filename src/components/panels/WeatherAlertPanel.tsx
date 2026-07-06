/**
 * 极端天气告警面板
 * 显示沙尘暴警报和收入损失估算
 */

import { useEffect, useState } from 'react'
import { AlertTriangle, ChevronDown, DollarSign, Wind, ZapOff } from 'lucide-react'
import { calculateRevenueLoss } from '@/hooks/useSupabaseRealtime'
import type { Asset, SimulatorState, WeatherGrid } from '@/lib/database.types'

interface WeatherAlertPanelProps {
  assets: Asset[]
  weatherGrid: WeatherGrid[]
  simulatorState: SimulatorState | null
  isConnected: boolean
  error: string | null
  collapsed: boolean
  onToggleCollapsed: () => void
}

export default function WeatherAlertPanel({
  assets,
  weatherGrid,
  simulatorState,
  isConnected,
  error,
  collapsed,
  onToggleCollapsed,
}: WeatherAlertPanelProps) {
  const [totalLoss, setTotalLoss] = useState(0)
  const [affectedAssets, setAffectedAssets] = useState(0)
  const [showAlert, setShowAlert] = useState(false)

  useEffect(() => {
    // 计算总收入损失
    let loss = 0
    let affected = 0

    for (const asset of assets) {
      if (asset.status === 'critical' || asset.status === 'warning') {
        loss += calculateRevenueLoss(asset.base_capacity, asset.current_power, asset.unit_price)
        affected++
      }
    }

    setTotalLoss(loss)
    setAffectedAssets(affected)
    
    // 如果有受影响资产，显示告警
    setShowAlert(affected > 0 && loss > 1000)
  }, [assets])

  // 数据库表未创建的错误
  if (error?.includes('Failed to load')) {
    return (
      <div className="absolute right-4 top-20 z-10 w-80">
        <div className="bg-red-950/90 border border-red-600/50 rounded-xl p-4 text-red-200 text-sm">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle size={16} className="text-red-400" />
            <span className="font-semibold">Database Not Ready</span>
          </div>
          <p className="text-xs text-red-300/80 mb-3">
            Supabase tables not found. Please run schema.sql in your Supabase SQL Editor.
          </p>
          <code className="block bg-red-900/30 rounded px-2 py-1 text-[10px] font-mono text-red-400">
            supabase/schema.sql
          </code>
        </div>
      </div>
    )
  }

  if (!isConnected) {
    return (
      <div className="absolute right-4 top-20 z-10 bg-slate-900/90 border border-slate-700 rounded-lg p-3 text-slate-400 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-slate-600 animate-pulse" />
          Preparing operational data...
        </div>
      </div>
    )
  }

  const stormCellCount = weatherGrid.filter(g => g.is_sandstorm).length
  const riskCellCount = weatherGrid.filter(g => g.is_sandstorm || g.irradiance < 220).length
  const avgIrradiance = weatherGrid.length > 0 
    ? weatherGrid.reduce((sum, g) => sum + g.irradiance, 0) / weatherGrid.length 
    : 0
  const alertSubtitle = stormCellCount > 0 ? 'Sandstorm Detected' : 'Production Loss Detected'

  return (
    <>
      {/* 连接状态指示器 */}
      <div className="absolute right-4 top-20 z-10 flex items-center gap-2 bg-slate-900/80 border border-slate-700/50 rounded-full px-3 py-1.5">
        <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-red-500'} animate-pulse`} />
        <span className="text-[10px] text-slate-400 uppercase tracking-wider">
          {isConnected ? 'Live Data' : 'Disconnected'}
        </span>
      </div>

      {/* 沙尘暴警报 */}
      {showAlert && (
        <div className="absolute right-4 top-32 z-10 w-72">
          <div className="bg-slate-950/88 border border-amber-500/35 rounded-xl overflow-hidden shadow-2xl backdrop-blur-md animate-in slide-in-from-right duration-300" style={{ padding: 12 }}>
            {/* 头部 */}
            <div className={`flex items-center justify-between ${collapsed ? '' : 'border-b border-white/10'}`} style={{ gap: 12, paddingBottom: collapsed ? 0 : 10 }}>
              <div className="flex min-w-0 items-center gap-3">
              <div className="w-8 h-8 rounded-full bg-amber-600/20 flex items-center justify-center">
                <AlertTriangle size={16} className="text-amber-400" />
              </div>
              <div>
                <div className="text-amber-300 font-semibold text-sm">AI Risk Signal</div>
                <div className="text-amber-500/70 text-[10px] uppercase tracking-wider">{alertSubtitle}</div>
              </div>
              </div>
              <button
                type="button"
                onClick={onToggleCollapsed}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-400 transition hover:border-amber-300/35 hover:text-amber-100"
                aria-label={collapsed ? 'Expand risk signal' : 'Collapse risk signal'}
                title={collapsed ? 'Expand risk signal' : 'Collapse risk signal'}
              >
                <ChevronDown
                  size={15}
                  className="transition-transform duration-200"
                  style={{ transform: collapsed ? 'rotate(180deg)' : 'rotate(0deg)' }}
                />
              </button>
            </div>

            {collapsed && (
              <div className="mt-3 flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.035]" style={{ padding: '8px 10px' }}>
                <span className="text-[10px] uppercase tracking-[0.12em] text-slate-500">Affected</span>
                <span className="font-mono text-xs font-bold text-amber-300">{affectedAssets}/{assets.length}</span>
                <span className="text-[10px] uppercase tracking-[0.12em] text-slate-500">Loss</span>
                <span className="font-mono text-xs font-bold text-red-300">${(totalLoss / 1000).toFixed(1)}k/h</span>
              </div>
            )}

            {!collapsed && (
              <>
            {/* 统计 */}
            <div className="space-y-3" style={{ marginTop: 12 }}>
              {/* 受影响电站 */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-slate-300">
                  <Wind size={14} className="text-amber-400" />
                  <span className="text-xs">Affected Stations</span>
                </div>
                <span className="text-amber-300 font-bold text-sm">
                  {affectedAssets} / {assets.length}
                </span>
              </div>

              {/* 沙尘暴覆盖网格 */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-slate-300">
                  <ZapOff size={14} className="text-orange-400" />
                  <span className="text-xs">Weather Risk Cells</span>
                </div>
                <span className="text-orange-300 font-bold text-sm">
                  {riskCellCount} / {weatherGrid.length}
                </span>
              </div>

              {/* 平均光照 */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-slate-300">
                  <span className="text-[10px] text-slate-400 uppercase">Avg Irradiance</span>
                </div>
                <span className={`font-bold text-sm ${avgIrradiance < 300 ? 'text-red-400' : avgIrradiance < 600 ? 'text-amber-400' : 'text-emerald-400'}`}>
                  {avgIrradiance.toFixed(0)}
                </span>
              </div>

              {/* 分隔线 */}
              <div className="h-px bg-gradient-to-r from-transparent via-amber-600/30 to-transparent" />

              {/* 收入损失 */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <DollarSign size={14} className="text-red-400" />
                  <span className="text-xs text-red-300 font-medium">Loss Signal</span>
                </div>
                <span className="text-red-400 font-bold text-base animate-pulse">
                  ${(totalLoss / 1000).toFixed(1)}k/h
                </span>
              </div>
            </div>

            {/* 沙尘暴位置 */}
            {simulatorState && (
              <div className="px-4 py-2 bg-slate-950/50 border-t border-amber-700/20">
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span>Storm Center</span>
                  <span className="font-mono text-amber-400/80">
                    {simulatorState.storm_center_lng.toFixed(2)}°, {simulatorState.storm_center_lat.toFixed(2)}°
                  </span>
                </div>
              </div>
            )}
              </>
            )}
          </div>
        </div>
      )}

      {/* 正常状态指示器 */}
      {!showAlert && isConnected && (
        <div className="absolute right-4 top-32 z-10">
          <div className="bg-slate-900/80 border border-slate-700/50 rounded-lg px-3 py-2 flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="text-xs text-slate-300">All Systems Normal</span>
          </div>
        </div>
      )}
    </>
  )
}
