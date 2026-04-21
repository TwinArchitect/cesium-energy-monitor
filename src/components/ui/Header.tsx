import { useStore } from '@/store/useStore'

export default function Header() {
  const devices = useStore((s) => s.devices)
  const normal   = devices.filter((d) => d.status === 'normal').length
  const warning  = devices.filter((d) => d.status === 'warning').length
  const critical = devices.filter((d) => d.status === 'critical').length
  const offline  = devices.filter((d) => d.status === 'offline').length

  return (
    <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10
      bg-slate-900/85 backdrop-blur-md border border-cyan-900/60
      rounded-full px-5 py-2 flex items-center gap-4 shadow-lg shadow-cyan-950/30"
         style={{padding:12}}
    >

      {/* Live 脉冲指示器 */}
      <div className="flex items-center gap-2">
        <span className="relative flex h-2.5 w-2.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-cyan-400" />
        </span>
        <span className="text-cyan-300 text-xs font-bold tracking-widest uppercase">Live</span>
      </div>

      <div className="w-px h-4 bg-slate-700" />

      <span className="text-white text-sm font-semibold tracking-wide">
        Smart Grid Geospatial Twin
      </span>

      <div className="w-px h-4 bg-slate-700" />

      <div className="flex items-center gap-3 text-xs">
        <Dot color="bg-green-400" label={`${normal}`} title="Normal" />
        <Dot color="bg-orange-400" label={`${warning}`} title="Warn" />
        <Dot color="bg-red-500" label={`${critical}`} title="Critical" pulse />
        <Dot color="bg-slate-500" label={`${offline}`} title="Offline" />
      </div>

      <div className="w-px h-4 bg-slate-700" />
      <span className="text-slate-400 text-xs">{devices.length} Devices</span>
    </div>
  )
}

function Dot({ color, label, title, pulse }: { color: string; label: string; title: string; pulse?: boolean }) {
  return (
    <div className="flex items-center gap-1.5 text-slate-300" title={title}>
      <span className={`relative w-2 h-2 rounded-full ${color} ${pulse ? 'animate-pulse' : ''}`} />
      <span className="font-mono font-semibold">{label}</span>
      <span className="text-slate-500">{title}</span>
    </div>
  )
}
