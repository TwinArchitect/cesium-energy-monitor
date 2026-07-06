import { BrainCircuit, CheckCircle2, ChevronDown, Gauge, ListChecks, Route, ShieldAlert, Sparkles } from 'lucide-react'
import type { ReactNode } from 'react'
import type { DemoBriefingMetrics } from '@/components/panels/DemoBriefingPanel'

type DemoScenario = 'normal' | 'sandstorm' | 'night' | 'price-risk'

interface AICopilotPanelProps {
  scenario: DemoScenario
  metrics: DemoBriefingMetrics
  collapsed: boolean
  onToggleCollapsed: () => void
}

const COPILOT_COPY: Record<DemoScenario, {
  rootCause: string
  action: string
  nextStep: string
  strategy: string
  controlMode: string
  queue: string[]
}> = {
  normal: {
    rootCause: 'Stable irradiance and balanced asset utilization across the portfolio.',
    action: 'Maintain baseline dispatch and monitor forecast drift.',
    nextStep: 'Keep reserves in standby and use this state as the tour baseline.',
    strategy: 'Baseline Monitoring',
    controlMode: 'Observe',
    queue: ['Watch forecast drift', 'Keep reserves on standby', 'Maintain baseline dispatch'],
  },
  sandstorm: {
    rootCause: 'Dust-front attenuation is reducing solar output in exposed high-capacity clusters.',
    action: 'Shift dispatch toward unaffected wind and thermal assets while reserving storage for evening ramp.',
    nextStep: 'Prioritize Sahara and Saudi solar assets for operator review.',
    strategy: 'Weather-aware Redispatch',
    controlMode: 'Mitigate',
    queue: ['Identify exposed solar clusters', 'Shift dispatch to unaffected assets', 'Reserve storage for evening ramp'],
  },
  night: {
    rootCause: 'Low irradiance is creating portfolio-wide renewable intermittency.',
    action: 'Pre-position storage and dispatchable backup for the next demand window.',
    nextStep: 'Run a night reserve schedule and protect critical load corridors.',
    strategy: 'Reserve Scheduling',
    controlMode: 'Stabilize',
    queue: ['Pre-position battery storage', 'Schedule dispatchable backup', 'Protect critical load corridors'],
  },
  'price-risk': {
    rootCause: 'Scarcity pricing is rising while utilization remains low across revenue-sensitive assets.',
    action: 'Hedge price exposure and prioritize high-margin assets before reliability degrades.',
    nextStep: 'Trigger market-risk review for Saudi, UAE, and South Europe clusters.',
    strategy: 'Revenue-risk Optimization',
    controlMode: 'Optimize',
    queue: ['Detect scarcity price signal', 'Prioritize high-margin assets', 'Run hedge and revenue exposure review'],
  },
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function getRiskLevel(score: number) {
  if (score >= 78) return { label: 'Low', tone: 'text-emerald-300', border: 'border-emerald-400/30' }
  if (score >= 50) return { label: 'Elevated', tone: 'text-amber-300', border: 'border-amber-400/30' }
  return { label: 'Critical', tone: 'text-rose-300', border: 'border-rose-400/30' }
}

function formatMoney(value: number) {
  if (value >= 1000000) return `$${(value / 1000000).toFixed(2)}M/h`
  return `$${(value / 1000).toFixed(1)}k/h`
}

export default function AICopilotPanel({
  scenario,
  metrics,
  collapsed,
  onToggleCollapsed,
}: AICopilotPanelProps) {
  const copy = COPILOT_COPY[scenario]
  const risk = getRiskLevel(metrics.resilienceScore)
  const urgency = clamp(
    Math.round(
      (100 - metrics.resilienceScore) * 0.58 +
      Math.max(0, -metrics.outputDeltaGw) * 0.85 +
      Math.max(0, metrics.priceDelta) * 130,
    ),
    8,
    98,
  )
  const confidence = clamp(
    Math.round(94 - metrics.riskCells * 0.12 - Math.max(0, metrics.priceDelta) * 18),
    72,
    96,
  )
  const avoidedLoss = metrics.estimatedLossPerHour * (
    scenario === 'normal' ? 0.08 :
    scenario === 'night' ? 0.22 :
    scenario === 'sandstorm' ? 0.31 :
    0.38
  )
  const afterScore = clamp(Math.round(metrics.resilienceScore + urgency * 0.18), metrics.resilienceScore, 96)
  const residualLoss = Math.max(0, metrics.estimatedLossPerHour - avoidedLoss)

  return (
    <aside
      className="absolute right-4 bottom-5 z-20 w-[320px] overflow-hidden rounded-xl border border-cyan-400/20 bg-slate-950/88 text-slate-200 shadow-2xl shadow-cyan-950/25 backdrop-blur-md"
      style={{ padding: 14 }}
    >
      <div className={`flex items-start justify-between ${collapsed ? '' : 'border-b border-white/10'}`} style={{ gap: 16, paddingBottom: collapsed ? 0 : 14 }}>
        <div className="min-w-0">
          <div className="flex items-center" style={{ gap: 9 }}>
            <BrainCircuit size={16} className="text-cyan-300" />
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-cyan-200">
              AI Grid Copilot
            </span>
          </div>
          <p className="mt-1 text-[10px] uppercase tracking-[0.14em] text-slate-500">
            Decision intelligence layer
          </p>
        </div>
        <div className="flex shrink-0 items-start" style={{ gap: 8 }}>
          <div className={`min-w-[66px] rounded-lg border text-right ${risk.border}`} style={{ padding: '7px 9px' }}>
            <div className="text-[9px] uppercase tracking-[0.12em] text-slate-500">Risk</div>
            <div className={`mt-1 text-xs font-bold leading-none ${risk.tone}`}>{risk.label}</div>
          </div>
          <button
            type="button"
            onClick={onToggleCollapsed}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-slate-400 transition hover:border-cyan-300/30 hover:text-cyan-100"
            aria-label={collapsed ? 'Expand AI Copilot' : 'Collapse AI Copilot'}
            title={collapsed ? 'Expand AI Copilot' : 'Collapse AI Copilot'}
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
        <div className="mt-3 flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.035]" style={{ padding: '9px 10px' }}>
          <span className="text-[10px] uppercase tracking-[0.12em] text-slate-500">AI Score</span>
          <span className={`font-mono text-sm font-bold ${risk.tone}`}>{metrics.resilienceScore}</span>
          <span className="text-[10px] uppercase tracking-[0.12em] text-slate-500">Urgency</span>
          <span className="font-mono text-sm font-bold text-cyan-200">{urgency}%</span>
        </div>
      )}

      {!collapsed && (
        <>
      <div className="grid grid-cols-3" style={{ gap: 9, marginTop: 12, marginBottom: 12 }}>
        <MiniMetric icon={<Gauge size={13} />} label="AI Score" value={`${metrics.resilienceScore}`} tone={risk.tone} />
        <MiniMetric icon={<ShieldAlert size={13} />} label="Urgency" value={`${urgency}%`} tone={urgency > 70 ? 'text-rose-300' : urgency > 42 ? 'text-amber-300' : 'text-emerald-300'} />
        <MiniMetric icon={<CheckCircle2 size={13} />} label="Confidence" value={`${confidence}%`} tone="text-cyan-200" />
      </div>

      <div className="space-y-2.5">
        <InsightRow icon={<Sparkles size={13} />} label="Root Cause" value={copy.rootCause} />
        <InsightRow icon={<Route size={13} />} label="Recommended Action" value={copy.action} accent />
      </div>

      <div className="rounded-lg border border-white/10 bg-white/[0.04]" style={{ marginTop: 12, padding: 11 }}>
        <div className="flex items-center justify-between" style={{ gap: 16 }}>
          <div>
            <div className="text-[9px] uppercase tracking-[0.13em] text-slate-500">Control Mode</div>
            <div className="mt-1 text-xs font-semibold text-white">{copy.controlMode}</div>
          </div>
          <div className="text-right">
            <div className="text-[9px] uppercase tracking-[0.13em] text-slate-500">Avoided Loss</div>
            <div className="mt-1 font-mono text-xs font-bold text-emerald-300">{formatMoney(avoidedLoss)}</div>
          </div>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-cyan-300 via-emerald-300 to-amber-300"
            style={{ width: `${clamp(100 - urgency * 0.45, 42, 92)}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2" style={{ gap: 9, marginTop: 10 }}>
        <CompareCard label="Before AI" score={metrics.resilienceScore} exposure={metrics.estimatedLossPerHour} tone="text-rose-300" />
        <CompareCard label="After AI" score={afterScore} exposure={residualLoss} tone="text-emerald-300" />
      </div>

      <div className="rounded-lg border border-white/10 bg-white/[0.035]" style={{ marginTop: 10, padding: 11 }}>
        <div className="flex items-center gap-2 text-[9px] uppercase tracking-[0.12em] text-slate-500">
          <ListChecks size={13} className="text-cyan-300/80" />
          AI Action Queue
        </div>
        <div className="mt-2.5 space-y-1.5">
          {copy.queue.map((item, index) => (
            <div key={item} className="flex items-start text-[10px] leading-4 text-slate-300" style={{ gap: 7 }}>
              <span className="mt-[3px] h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300/80" />
              <span>{index + 1}. {item}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-white/10" style={{ marginTop: 12, paddingTop: 12 }}>
        <div className="text-[9px] uppercase tracking-[0.13em] text-slate-500">AI Suggested Strategy</div>
        <div className="mt-1 text-xs font-semibold text-cyan-100">{copy.strategy}</div>
        <p className="mt-2 text-[11px] leading-4 text-slate-400">{copy.nextStep}</p>
      </div>
        </>
      )}
    </aside>
  )
}

function MiniMetric({
  icon,
  label,
  value,
  tone,
}: {
  icon: ReactNode
  label: string
  value: string
  tone: string
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.035]" style={{ padding: '9px 8px' }}>
      <div className="flex items-center text-[9px] uppercase tracking-[0.1em] text-slate-500" style={{ gap: 5 }}>
        <span className="text-cyan-300/80">{icon}</span>
        {label}
      </div>
      <div className={`mt-1.5 font-mono text-sm font-bold leading-none ${tone}`}>{value}</div>
    </div>
  )
}

function CompareCard({
  label,
  score,
  exposure,
  tone,
}: {
  label: string
  score: number
  exposure: number
  tone: string
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.035]" style={{ padding: 10 }}>
      <div className="text-[9px] uppercase tracking-[0.12em] text-slate-500">{label}</div>
      <div className="mt-2 flex items-end justify-between" style={{ gap: 8 }}>
        <div>
          <div className="text-[8px] uppercase tracking-[0.1em] text-slate-600">Score</div>
          <div className={`mt-1 font-mono text-sm font-bold leading-none ${tone}`}>{score}</div>
        </div>
        <div className="text-right">
          <div className="text-[8px] uppercase tracking-[0.1em] text-slate-600">Exposure</div>
          <div className={`mt-1 font-mono text-[10px] font-bold leading-none ${tone}`}>{formatMoney(exposure)}</div>
        </div>
      </div>
    </div>
  )
}

function InsightRow({
  icon,
  label,
  value,
  accent,
}: {
  icon: ReactNode
  label: string
  value: string
  accent?: boolean
}) {
  return (
    <div className={`rounded-lg border ${accent ? 'border-cyan-400/20 bg-cyan-400/[0.06]' : 'border-white/10 bg-white/[0.035]'}`} style={{ padding: 11 }}>
      <div className="flex items-center text-[9px] uppercase tracking-[0.12em] text-slate-500" style={{ gap: 7 }}>
        <span className={accent ? 'text-cyan-300' : 'text-slate-400'}>{icon}</span>
        {label}
      </div>
      <p className="mt-2 text-[11px] leading-4 text-slate-300">{value}</p>
    </div>
  )
}
