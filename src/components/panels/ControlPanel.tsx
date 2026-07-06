import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Settings2, Globe, Layers, ChevronLeft, ChevronRight,
  Camera, RotateCcw, ArrowUp, Navigation, Palette,
} from 'lucide-react'
import type { VisualTheme } from '@/core/visualThemes'

export interface SceneConfig {
  labels: boolean
  centerLat: number
  centerLng: number
  height: number
  pitch: number
  cameraAction: 'none' | 'home' | 'north' | 'goto'
  theme: VisualTheme
  earthReady: boolean
  flyInComplete: boolean
  showWeatherHeatmap: boolean
  showAssetLayer: boolean
  deviceFilter: 'all' | 'warning' | 'critical' | 'offline'
  pointRenderMode: 'raw' | 'cluster'
  showFlowLines: boolean
  showPulse: boolean
  clusterStrength: number
}

// export const REGION_COORDS = {
//   middle_east:   { lat: 24,  lng: 44  },
//   north_america: { lat: 39,  lng: -98 },
//   north_europe:  { lat: 60,  lng: 15  },
// }

interface Props {
  config: SceneConfig
  onChange: (patch: Partial<SceneConfig>) => void
}

export default function ControlPanel({ config, onChange }: Props) {
  const [open, setOpen] = useState(true)
  const [tab, setTab] = useState<'scene' | 'camera'>('scene')

  return (
    <div className="absolute left-4 top-20 z-10 flex items-start gap-1">
      <button
        onClick={() => setOpen((v) => !v)}
        className="mt-1 w-7 h-7 rounded-full bg-slate-900/85 border border-slate-700/60
          flex items-center justify-center text-slate-400 hover:text-cyan-400
          hover:border-cyan-700 transition-colors shadow-md"
      >
        {open ? <ChevronLeft size={14} /> : <ChevronRight size={14} />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.2 }}
            className="w-[236px] bg-slate-900/92 backdrop-blur-md border border-cyan-500/20
              rounded-xl flex flex-col shadow-xl shadow-black/50 overflow-hidden"
            style={{ padding: 12 }}
          >
            <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-700/50">
              <Settings2 size={13} className="text-cyan-400" />
              <span className="text-xs font-bold text-cyan-300 tracking-widest uppercase flex-1">Scene Control</span>
            </div>
            <div className="flex border-b border-slate-700/40">
              {([['scene', <Layers size={11} />, 'Scene'], ['camera', <Camera size={11} />, 'Camera']] as const).map(([key, icon, label]) => (
                <button key={key} onClick={() => setTab(key as 'scene' | 'camera')}
                  className={`flex-1 flex items-center justify-center gap-1 text-[11px] py-2.5 transition-colors
                    ${tab === key ? 'text-cyan-300 border-b-2 border-cyan-500 -mb-px' : 'text-slate-500 hover:text-slate-300'}`}>
                  {icon}{label}
                </button>
              ))}
            </div>

            <div className="p-4 flex flex-col gap-4 overflow-y-auto max-h-[calc(100vh-180px)]">

              {tab === 'scene' && <>
                <ThemeSelector value={config.theme} onChange={(v) => onChange({ theme: v })} />

                <Section icon={<Globe size={12} />} label="Scene Options">
                  <Toggle label="Labels" value={config.labels} onChange={(v) => onChange({ labels: v })} />
                  <Toggle label="Weather Heatmap" value={config.showWeatherHeatmap} onChange={(v) => onChange({ showWeatherHeatmap: v })} />
                </Section>

                <Section icon={<Layers size={12} />} label="Operational Overlay">
                  <Toggle
                    label="Transmission Network"
                    value={config.showAssetLayer}
                    onChange={(v) => onChange({
                      showAssetLayer: v,
                      showFlowLines: v,
                      showPulse: v,
                      pointRenderMode: 'raw',
                    })}
                  />
                  <p className="text-[10px] leading-snug text-slate-500">
                    Asset density, cross-region flow, and telemetry pulses are shown as one dispatch scene.
                  </p>
                </Section>

              </>}

              {tab === 'camera' && <>
                <Section icon={<Globe size={12} />} label="Center Point">
                  <div className="grid grid-cols-2 gap-2">
                    <LabeledNum label="Lat" value={config.centerLat} min={-90} max={90} step={1}
                      onChange={(v) => onChange({ centerLat: v })} />
                    <LabeledNum label="Lng" value={config.centerLng} min={-180} max={180} step={1}
                      onChange={(v) => onChange({ centerLng: v })} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 mt-1">
                    <LabeledNum label="Height km" value={Math.round(config.height / 1000)} min={50} max={20000} step={100}
                      onChange={(v) => onChange({ height: v * 1000 })} />
                    <LabeledNum label="Pitch °" value={config.pitch} min={-90} max={-5} step={5}
                      onChange={(v) => onChange({ pitch: v })} />
                  </div>
                  <button onClick={() => onChange({ cameraAction: 'goto' })}
                    className="mt-2 w-full text-xs py-1.5 rounded-lg bg-cyan-800/50 border border-cyan-600/50
                      text-cyan-300 hover:bg-cyan-700/50 transition-colors">
                    Fly to Position
                  </button>
                </Section>

                <Section icon={<Camera size={12} />} label="Quick Actions">
                  <div className="flex flex-col gap-1.5">
                    <CamBtn icon={<RotateCcw size={12} />} label="Home View"
                      onClick={() => onChange({ cameraAction: 'home' })} />
                    <CamBtn icon={<ArrowUp size={12} />} label="Face North"
                      onClick={() => onChange({ cameraAction: 'north' })} />
                  </div>
                  <p className="text-[10px] text-slate-600 mt-2">Dbl-click map to reset view</p>
                </Section>

                <Section icon={<Navigation size={12} />} label="Presets">
                  {([
                    ['Middle East',   24,  44],
                    ['North America', 39, -98],
                    ['North Europe',  60,  15],
                  ] as const).map(([label, lat, lng]) => (
                    <button key={label}
                      onClick={() => onChange({ centerLat: lat, centerLng: lng, cameraAction: 'goto' })}
                      className="w-full text-left text-xs px-3 py-1.5 rounded-lg border border-slate-700/40
                        text-slate-400 hover:text-cyan-300 hover:bg-slate-800/60 hover:border-cyan-700/40
                        transition-all mb-1">
                      {label}
                    </button>
                  ))}
                </Section>
              </>}


            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Section({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1.5">
        <span className="text-slate-500">{icon}</span>
        <span className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider">{label}</span>
      </div>
      {children}
    </div>
  )
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button onClick={() => onChange(!value)}
      className="flex items-center justify-between text-xs text-slate-300 hover:text-white transition-colors py-0.5">
      <span>{label}</span>
      <span className={`w-8 h-4 rounded-full transition-colors flex items-center px-0.5
        ${value ? 'bg-cyan-600' : 'bg-slate-700'}`}>
        <span className={`w-3 h-3 rounded-full bg-white transition-transform ${value ? 'translate-x-4' : ''}`} />
      </span>
    </button>
  )
}

function LabeledNum({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] text-slate-500">{label}</span>
      <input type="number" value={value} min={min} max={max} step={step}
        onChange={(e) => onChange(parseFloat(e.target.value) || min)}
        className="w-full text-xs text-center bg-slate-800/80 border border-slate-700/50
          rounded px-2 py-1.5 text-slate-300 focus:outline-none focus:border-cyan-600" />
    </div>
  )
}

function CamBtn({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className="flex items-center gap-2 text-xs text-slate-400 hover:text-cyan-300
        bg-slate-800/60 hover:bg-slate-700/60 border border-slate-700/40
        hover:border-cyan-700/50 rounded-lg px-3 py-2 transition-all w-full">
      <span className="text-cyan-500">{icon}</span>
      {label}
    </button>
  )
}

function ThemeSelector({ value, onChange }: { value: VisualTheme; onChange: (v: VisualTheme) => void }) {
  const themes: { key: VisualTheme; name: string; desc: string; color: string }[] = [
    { key: 'minimal-tech', name: 'Minimal Tech', desc: 'Dark basemap + glowing assets', color: 'from-cyan-500 to-blue-600' },
    { key: 'dramatic', name: 'Dramatic', desc: 'Strong lighting + atmospheric depth', color: 'from-purple-500 to-pink-600' },
    { key: 'clean-light', name: 'Clean Analysis', desc: 'Clear map with minimal effects', color: 'from-slate-400 to-slate-600' },
  ]

  return (
    <Section icon={<Palette size={12} />} label="Visual Theme">
      <div className="flex flex-col gap-2">
        {themes.map((t) => (
          <button
            key={t.key}
            onClick={() => onChange(t.key)}
            className={`relative overflow-hidden text-left px-3 py-2.5 rounded-lg border transition-all
              ${value === t.key
                ? 'bg-gradient-to-r ' + t.color + ' border-transparent text-white'
                : 'border-slate-700/50 text-slate-400 hover:text-slate-200 hover:border-slate-600/50 bg-slate-800/40'
              }`}
          >
            <div className="relative z-10" style={{padding:"4px 8px"}}>
              <div className="text-xs font-medium">{t.name}</div>
              <div className={`text-[10px] ${value === t.key ? 'text-white/80' : 'text-slate-500'}`}>
                {t.desc}
              </div>
            </div>
            {value === t.key && (
              <div className="absolute right-2 top-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white/80" />
            )}
          </button>
        ))}
      </div>
    </Section>
  )
}
