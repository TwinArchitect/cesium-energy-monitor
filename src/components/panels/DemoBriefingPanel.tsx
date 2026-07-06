import { Activity, AlertTriangle, BarChart3, ChevronDown, Gauge, Pause, Play, Zap } from 'lucide-react'
import type { ReactNode } from 'react'

export interface DemoBriefingScenario {
  label: string
  shortLabel: string
  detail: string
  narrativeTitle: string
  narrative: string
  decision: string
}

export interface DemoBriefingMetrics {
  affectedStations: number
  stationCount: number
  riskCells: number
  gridCells: number
  avgIrradiance: number
  outputDeltaGw: number
  priceDelta: number
  resilienceScore: number
  estimatedLossPerHour: number
}

interface DemoBriefingPanelProps {
  scenario: DemoBriefingScenario
  metrics: DemoBriefingMetrics
  isPlaying: boolean
  progressPercent: number
  stepIndex: number
  stepCount: number
  nextLabel: string
  collapsed: boolean
  onTogglePlayback: () => void
  onToggleCollapsed: () => void
}

function signedGw(value: number) {
  const sign = value > 0 ? '+' : ''
  return `${sign}${value.toFixed(1)} GW`
}

function signedPrice(value: number) {
  const sign = value > 0 ? '+' : ''
  return `${sign}$${value.toFixed(3)}/kWh`
}

function scoreTone(score: number) {
  if (score >= 82) return 'text-emerald-300'
  if (score >= 58) return 'text-amber-300'
  return 'text-rose-300'
}

export default function DemoBriefingPanel({
  scenario,
  metrics,
  isPlaying,
  progressPercent,
  stepIndex,
  stepCount,
  nextLabel,
  collapsed,
  onTogglePlayback,
  onToggleCollapsed,
}: DemoBriefingPanelProps) {
  const affectedRatio = metrics.stationCount > 0 ? metrics.affectedStations / metrics.stationCount : 0
  const riskRatio = metrics.gridCells > 0 ? metrics.riskCells / metrics.gridCells : 0

  return (
    <section
      className="absolute left-1/2 bottom-5 z-20 -translate-x-1/2"
      style={{ width: 'min(700px, calc(100vw - 360px))' }}
    >
      <div
        className="overflow-hidden rounded-xl border border-cyan-400/25 shadow-2xl shadow-cyan-950/25 backdrop-blur-md"
        style={{ padding: 12, background: 'rgba(2, 6, 23, 0.84)' }}
      >
        <div
          className={`flex items-start justify-between ${collapsed ? '' : 'border-b border-white/10'}`}
          style={{ gap: 18, paddingBottom: collapsed ? 0 : 10 }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <span className="rounded-md border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-1 text-[10px] font-bold uppercase leading-none tracking-[0.18em] text-cyan-200">
                Scenario Brief
              </span>
              <span className="text-xs text-slate-500">
                Step {stepIndex + 1}/{stepCount} · {scenario.shortLabel}
              </span>
            </div>
            <h2 className="mt-1.5 truncate text-base font-semibold leading-5 tracking-wide text-white">
              {scenario.narrativeTitle}
            </h2>
          </div>

          <div className="flex shrink-0 items-center" style={{ gap: 8 }}>
            <button
              onClick={onTogglePlayback}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs font-semibold text-slate-200 transition hover:border-cyan-300/35 hover:text-cyan-100"
              style={{ background: 'rgba(255, 255, 255, 0.07)' }}
            >
              {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              {isPlaying ? 'Pause Tour' : 'Play Tour'}
            </button>
            <button
              onClick={onToggleCollapsed}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 text-slate-400 transition hover:border-cyan-300/35 hover:text-cyan-100"
              style={{ background: 'rgba(255, 255, 255, 0.07)' }}
              aria-label={collapsed ? 'Expand scenario brief' : 'Collapse scenario brief'}
              title={collapsed ? 'Expand scenario brief' : 'Collapse scenario brief'}
            >
              <ChevronDown
                size={15}
                className="transition-transform duration-200"
                style={{ transform: collapsed ? 'rotate(180deg)' : 'rotate(0deg)' }}
              />
            </button>
          </div>
        </div>

        {collapsed && (
          <div className="mt-3 grid items-center" style={{ gridTemplateColumns: '1fr auto auto', gap: 12 }}>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-amber-300 to-rose-400 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <span className="text-[9px] uppercase tracking-[0.14em] text-slate-500">Next {nextLabel}</span>
            <span className="text-[9px] uppercase tracking-[0.14em] text-rose-300">
              Loss ${(metrics.estimatedLossPerHour / 1000).toFixed(1)}k/h
            </span>
          </div>
        )}

        {!collapsed && (
          <>
        <div
          className="grid"
          style={{
            gridTemplateColumns: 'minmax(0, 1fr) 260px',
            gap: 14,
            paddingTop: 12,
            paddingBottom: 10,
          }}
        >
          <div className="min-w-0">
            <p className="text-xs text-slate-300" style={{ maxWidth: '46ch', lineHeight: 1.55 }}>{scenario.narrative}</p>
            <div
              className="flex items-start rounded-lg border border-amber-400/20"
              style={{
                gap: 9,
                marginTop: 10,
                padding: '8px 10px',
                background: 'rgba(251, 191, 36, 0.08)',
              }}
            >
              <Zap size={13} className="mt-0.5 shrink-0 text-amber-300" />
              <p className="text-[11px] leading-4 text-amber-100/90">{scenario.decision}</p>
            </div>
          </div>

          <div className="grid grid-cols-2" style={{ gap: 8 }}>
            <MetricCard
              icon={<Activity size={15} />}
              label="Output Delta"
              value={signedGw(metrics.outputDeltaGw)}
              tone={metrics.outputDeltaGw < -10 ? 'text-rose-300' : metrics.outputDeltaGw < 0 ? 'text-amber-300' : 'text-emerald-300'}
            />
            <MetricCard
              icon={<BarChart3 size={15} />}
              label="Price Delta"
              value={signedPrice(metrics.priceDelta)}
              tone={metrics.priceDelta > 0.12 ? 'text-rose-300' : metrics.priceDelta > 0.04 ? 'text-amber-300' : 'text-emerald-300'}
            />
            <MetricCard
              icon={<AlertTriangle size={15} />}
              label="Affected"
              value={`${metrics.affectedStations}/${metrics.stationCount}`}
              subValue={`${Math.round(affectedRatio * 100)}% stations`}
              tone={affectedRatio > 0.65 ? 'text-rose-300' : affectedRatio > 0.25 ? 'text-amber-300' : 'text-emerald-300'}
            />
            <MetricCard
              icon={<Gauge size={15} />}
              label="Resilience"
              value={`${metrics.resilienceScore}`}
              subValue={`${metrics.riskCells}/${metrics.gridCells} risk cells`}
              tone={scoreTone(metrics.resilienceScore)}
            />
          </div>
        </div>

        <div
          className="grid items-center border-t border-white/10"
          style={{ gridTemplateColumns: '1fr auto auto auto', gap: 14, paddingTop: 9 }}
        >
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-amber-300 to-rose-400 transition-all duration-500"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="text-[9px] uppercase tracking-[0.14em] text-slate-500">
            Next {nextLabel}
          </span>
          <span className="text-[9px] uppercase tracking-[0.14em] text-slate-500">
            Irradiance {metrics.avgIrradiance.toFixed(0)}
          </span>
          <span className="text-[9px] uppercase tracking-[0.14em] text-rose-300">
            Loss ${(metrics.estimatedLossPerHour / 1000).toFixed(1)}k/h
          </span>
        </div>
          </>
        )}
      </div>
    </section>
  )
}

function MetricCard({
  icon,
  label,
  value,
  subValue,
  tone,
}: {
  icon: ReactNode
  label: string
  value: string
  subValue?: string
  tone: string
}) {
  return (
    <div
      className="rounded-lg border border-white/10 px-3 py-2.5"
      style={{ minHeight: 62, background: 'rgba(255,255,255,0.045)' }}
    >
      <div className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.12em] text-slate-500" style={{ minHeight: 14 }}>
        <span className="text-cyan-300/80">{icon}</span>
        {label}
      </div>
      <div className={`font-mono text-base font-bold leading-none ${tone}`} style={{ marginTop: 7 }}>{value}</div>
      {subValue && <div className="text-[10px] leading-none text-slate-500" style={{ marginTop: 6 }}>{subValue}</div>}
    </div>
  )
}
