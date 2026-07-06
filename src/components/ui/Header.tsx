import type { Asset } from '@/lib/database.types'

interface HeaderProps {
  assets: Asset[]
  isConnected: boolean
  demoMode?: boolean
  totalPower?: number
  avgPrice?: number
  dataTimestamp?: string
}

function getUtilTier(a: Asset): 'high' | 'mid' | 'low' | 'offline' {
  if (a.status === 'offline' || a.current_power <= 0) return 'offline'
  const util = a.base_capacity > 0 ? a.current_power / a.base_capacity : 0
  if (util >= 0.75) return 'high'
  if (util >= 0.40) return 'mid'
  return 'low'
}

function getDataMode(timestamp: string | undefined, isConnected: boolean, demoMode?: boolean): { label: string; color: string; blink: boolean } {
  if (!isConnected || !timestamp) return { label: 'Offline', color: 'bg-slate-500', blink: false }
  if (demoMode) return { label: 'Online', color: 'bg-cyan-400', blink: true }
  const t = new Date(timestamp)
  const now = new Date()
  const diffMin = (now.getTime() - t.getTime()) / 60000
  if (Math.abs(diffMin) < 5) return { label: 'Online', color: 'bg-cyan-400', blink: true }
  if (diffMin > 0) return { label: 'History', color: 'bg-amber-400', blink: false }
  return { label: 'Forecast', color: 'bg-violet-400', blink: false }
}

export default function Header({ assets, isConnected, demoMode, totalPower, avgPrice, dataTimestamp }: HeaderProps) {
  const high    = assets.filter((a) => getUtilTier(a) === 'high').length
  const mid     = assets.filter((a) => getUtilTier(a) === 'mid').length
  const low     = assets.filter((a) => getUtilTier(a) === 'low').length
  const offline = assets.filter((a) => getUtilTier(a) === 'offline').length

  const totalMw = totalPower ?? assets.reduce((sum, a) => sum + a.current_power, 0)

  const weightedPrice = avgPrice ?? (() => {
    const onlineAssets = assets.filter((a) => a.current_power > 0)
    return onlineAssets.length > 0
      ? onlineAssets.reduce((sum, a) => sum + a.unit_price * a.current_power, 0) /
        onlineAssets.reduce((sum, a) => sum + a.current_power, 0)
      : 0
  })()

  const mode = getDataMode(dataTimestamp, isConnected, demoMode)

  return (
    <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10
      bg-slate-900/85 backdrop-blur-md border border-cyan-900/60
      rounded-full px-5 py-2 flex items-center gap-4 shadow-lg shadow-cyan-950/30"
         style={{ padding: 12 }}
    >
      <div className="flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5">
          <span className={`${mode.blink ? 'animate-ping' : ''} absolute inline-flex h-full w-full rounded-full ${mode.color} opacity-75`} />
          <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${mode.color}`} />
        </span>
          <span className={`text-xs font-bold tracking-widest uppercase ${
          mode.label === 'Online' ? 'text-cyan-300' :
          mode.label === 'History' ? 'text-amber-300' :
          mode.label === 'Forecast' ? 'text-violet-300' :
          'text-slate-400'
        }`}>
          {mode.label}
        </span>
      </div>

      <div className="w-px h-4 bg-slate-700" />

      <span className="text-white text-sm font-semibold tracking-wide whitespace-nowrap">
        GGE Energy Operations
      </span>

      <div className="w-px h-4 bg-slate-700" />

      <div className="flex items-center gap-3 text-xs">
        <Dot hexColor="#00f5d4" label={`${high}`}    title="High" />
        <Dot hexColor="#818cf8" label={`${mid}`}     title="Mid" />
        <Dot hexColor="#fbbf24" label={`${low}`}     title="Low" />
        <Dot hexColor="#ef4444" label={`${offline}`} title="Offline" pulse />
      </div>

      <div className="w-px h-4 bg-slate-700" />

      <div className="flex items-center gap-1.5 text-xs">
        <span className="text-slate-400">Output</span>
        <span className="text-cyan-300 font-mono font-bold">
          {totalMw >= 1000
            ? `${(totalMw / 1000).toFixed(1)} GW`
            : `${totalMw.toFixed(0)} MW`}
        </span>
      </div>

      <div className="w-px h-4 bg-slate-700" />

      <div className="flex items-center gap-1.5 text-xs">
        <span className="text-slate-400">Avg Price</span>
        <span className="text-amber-300 font-mono font-bold">
          ${weightedPrice.toFixed(3)}/kWh
        </span>
      </div>

      <div className="w-px h-4 bg-slate-700" />
      <span className="text-slate-400 text-xs">{assets.length} Stations</span>
    </div>
  )
}

function Dot({ hexColor, label, title, pulse }: { hexColor: string; label: string; title: string; pulse?: boolean }) {
  return (
    <div className="flex items-center gap-1.5 text-slate-300" title={title}>
      <span
        className={`relative w-2 h-2 rounded-full ${pulse ? 'animate-pulse' : ''}`}
        style={{ background: hexColor }}
      />
      <span className="font-mono font-semibold">{label}</span>
      <span className="text-slate-500">{title}</span>
    </div>
  )
}
