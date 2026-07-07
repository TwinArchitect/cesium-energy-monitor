import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Calendar, Clock, Sun, Moon, Wind, ChevronDown, Sparkles, TrendingUp } from 'lucide-react'
import type * as CesiumType from 'cesium'
import CesiumViewer from '@/components/viewer/CesiumViewer'
import StationLayer from '@/components/viewer/StationLayer'
import AlertPanel from '@/components/panels/AlertPanel'
import AICopilotPanel from '@/components/panels/AICopilotPanel'
import DemoBriefingPanel, { type DemoBriefingMetrics } from '@/components/panels/DemoBriefingPanel'
import WeatherAlertPanel from '@/components/panels/WeatherAlertPanel'
import DevicePanel from '@/components/panels/DevicePanel'
import Header from '@/components/ui/Header'
import WeatherHeatmap from '@/components/viewer/WeatherHeatmap'
import ControlPanel, { type SceneConfig } from '@/components/panels/ControlPanel'
import { PerformancePanel } from '@/components/ui/PerformancePanel'
import { useStore } from '@/store/useStore'
import { generateMassiveDevices } from '@/core/mockDevices'
import { useDeviceTick } from '@/hooks/useDeviceTick'
import { useEnergyStations } from '@/hooks/useEnergyStations'
import { calculateRevenueLoss } from '@/hooks/useSupabaseRealtime'
import type { Asset, WeatherGrid } from '@/lib/database.types'

const ION_TOKEN = import.meta.env.VITE_CESIUM_ION_TOKEN ?? ''
const API_BASE    = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3100'
const USE_REMOTE_API = import.meta.env.VITE_USE_REMOTE_API === 'true'

type DemoScenario = 'normal' | 'sandstorm' | 'night' | 'price-risk'
type WeatherType = 'sunny' | 'cloudy' | 'rain' | 'sandstorm'

const DEMO_SCENARIOS: Record<DemoScenario, {
  label: string
  shortLabel: string
  detail: string
  weatherType: WeatherType
  narrativeTitle: string
  narrative: string
  decision: string
  focus: {
    lat: number
    lng: number
    height: number
    pitch: number
  }
}> = {
  normal: {
    label: 'Normal Ops',
    shortLabel: 'Normal',
    detail: 'High renewable output',
    weatherType: 'sunny',
    narrativeTitle: 'Grid running at healthy renewable output',
    narrative: 'The portfolio is operating in a stable midday condition with strong solar contribution, low scarcity pricing, and no meaningful production risk.',
    decision: 'Keep dispatch steady and use this baseline as the reference case for the risk scenarios.',
    focus: { lat: 27, lng: 35, height: 2500000, pitch: -46 },
  },
  sandstorm: {
    label: 'Sandstorm Impact',
    shortLabel: 'Storm',
    detail: 'Dust front cuts solar yield',
    weatherType: 'sandstorm',
    narrativeTitle: 'Dust front suppresses solar generation',
    narrative: 'A regional sandstorm moves across high-capacity solar clusters, cutting irradiance, pushing stations into warning states, and reducing available supply.',
    decision: 'Trigger weather-aware redispatch, reroute reserve capacity, and flag exposed solar assets for operator review.',
    focus: { lat: 25, lng: 34, height: 2100000, pitch: -52 },
  },
  night: {
    label: 'Night Low Output',
    shortLabel: 'Night',
    detail: 'Low irradiance operation',
    weatherType: 'cloudy',
    narrativeTitle: 'Night operation exposes renewable intermittency',
    narrative: 'Low irradiance pushes solar output down across the whole map, making the grid depend more heavily on dispatchable and storage resources.',
    decision: 'Use this case to demonstrate forecast-driven storage planning and night reserve scheduling.',
    focus: { lat: 25, lng: 45, height: 2300000, pitch: -50 },
  },
  'price-risk': {
    label: 'High Price Risk',
    shortLabel: 'Price',
    detail: 'Scarcity drives revenue risk',
    weatherType: 'rain',
    narrativeTitle: 'Scarcity pricing appears before full outage',
    narrative: 'Generation is still online, but curtailment and lower utilization create a sharp price signal before the system reaches a visible outage state.',
    decision: 'Surface price exposure early so operators can hedge, reprioritize assets, and protect revenue before reliability degrades.',
    focus: { lat: 25, lng: 43, height: 2600000, pitch: -48 },
  },
}

const SCENARIO_SEQUENCE: DemoScenario[] = ['normal', 'sandstorm', 'night', 'price-risk']
const TOUR_STEPS: Array<{
  scenario: DemoScenario
  heatmap: boolean
  network: boolean
}> = [
  { scenario: 'normal', heatmap: false, network: false },
  { scenario: 'sandstorm', heatmap: true, network: false },
  { scenario: 'sandstorm', heatmap: true, network: false },
  { scenario: 'sandstorm', heatmap: true, network: true },
  { scenario: 'price-risk', heatmap: true, network: false },
]
const TOUR_STEP_MS = 6800

const DEMO_BOUNDS = { minLng: -20, maxLng: 70, minLat: 5, maxLat: 45 }
const DEMO_REGIONS = [
  { name: 'Sahara',      lat: 25.3, lng: 10.5,  radius: 8,  type: 'solar' as const,   capacity: 1400 },
  { name: 'Saudi',       lat: 24.8, lng: 45.9,  radius: 7,  type: 'solar' as const,   capacity: 1800 },
  { name: 'UAE',         lat: 24.4, lng: 54.6,  radius: 4,  type: 'solar' as const,   capacity: 1600 },
  { name: 'Egypt',       lat: 27.6, lng: 32.5,  radius: 5,  type: 'wind' as const,    capacity: 550 },
  { name: 'Turkey',      lat: 38.5, lng: 32.8,  radius: 6,  type: 'wind' as const,    capacity: 700 },
  { name: 'South Europe',lat: 38.4, lng: -4.5,  radius: 6,  type: 'thermal' as const, capacity: 900 },
]

const DEFAULT_CONFIG: SceneConfig = {
  labels:          true,
  centerLat:       30,
  centerLng:       45,
  height:          900000,
  pitch:           -45,
  cameraAction:    'none',
  theme:           'clean-light',
  earthReady:      false,
  flyInComplete:   false,
  showWeatherHeatmap: false,
  showAssetLayer:  false,
  deviceFilter:    'all',
  pointRenderMode: 'raw',
  showFlowLines:   false,
  showPulse:       false,
  clusterStrength: 1.5,
}

function toLocalInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function seededNoise(seed: number) {
  const x = Math.sin(seed * 12.9898) * 43758.5453
  return x - Math.floor(x)
}

function getScenarioDate(inputValue: string, scenario: DemoScenario) {
  const date = new Date(inputValue)
  if (Number.isNaN(date.getTime())) return new Date()
  const hours: Record<DemoScenario, [number, number]> = {
    normal: [12, 30],
    sandstorm: [16, 45],
    night: [2, 30],
    'price-risk': [18, 20],
  }
  const [hour, minute] = hours[scenario]
  date.setHours(hour, minute, 0, 0)
  return date
}

function solarFactor(lat: number, timestamp: string, scenario: DemoScenario) {
  if (scenario === 'normal') return 0.92
  if (scenario === 'sandstorm') return 0.70
  if (scenario === 'night') return 0.14
  if (scenario === 'price-risk') return 0.48

  const date = new Date(timestamp)
  const hour = date.getHours() + date.getMinutes() / 60
  const altitude = Math.sin(((hour - 6) / 12) * Math.PI)
  const latitudeLoss = 1 - Math.min(0.35, Math.abs(lat - 24) / 100)
  return Math.max(0.26, Math.max(0, altitude) * latitudeLoss)
}

function buildDemoData(timestamp: string, scenario: DemoScenario) {
  const scenarioDef = DEMO_SCENARIOS[scenario]
  const weatherCoeff = {
    normal: 0.95,
    sandstorm: 0.34,
    night: 0.18,
    'price-risk': 0.58,
  }[scenario]

  const grid: WeatherGrid[] = []
  let gridId = 1
  for (let gx = 0; gx < 10; gx++) {
    for (let gy = 0; gy < 10; gy++) {
      const lng = DEMO_BOUNDS.minLng + gx * 9 + 4.5
      const lat = DEMO_BOUNDS.minLat + gy * 4 + 2
      const stormCore = Math.hypot(lng - 38, lat - 25) < 18
      const isSandstorm = scenario === 'sandstorm' && stormCore
      const noise = 0.72 + seededNoise(gx * 31 + gy * 17) * 0.34
      const irradiance = Math.round(1000 * solarFactor(lat, timestamp, scenario) * weatherCoeff * noise * (isSandstorm ? 0.28 : 1))
      grid.push({
        id: gridId++,
        grid_x: gx,
        grid_y: gy,
        lng,
        lat,
        irradiance: Math.max(0, Math.min(1000, irradiance)),
        is_sandstorm: isSandstorm,
        wind_speed: isSandstorm ? 72 : 18 + seededNoise(gx * 11 + gy * 23) * 22,
        temperature: scenario === 'night' ? 14 + seededNoise(gx * 19 + gy * 29) * 8 : 22 + seededNoise(gx * 19 + gy * 29) * 18,
        updated_at: timestamp,
      })
    }
  }

  const assets: Asset[] = []
  for (let i = 0; i < 96; i++) {
    const region = DEMO_REGIONS[i % DEMO_REGIONS.length]
    const angle = seededNoise(i + 3) * Math.PI * 2
    const dist = Math.sqrt(seededNoise(i + 17)) * region.radius
    const lat = region.lat + Math.sin(angle) * dist
    const lng = region.lng + Math.cos(angle) * dist * 1.25
    const nearest = grid.reduce((best, cell) => {
      const d = Math.hypot(cell.lng - lng, cell.lat - lat)
      const bestD = Math.hypot(best.lng - lng, best.lat - lat)
      return d < bestD ? cell : best
    }, grid[0])

    const baseCapacity = Math.round(region.capacity * (0.42 + seededNoise(i + 41) * 0.9))
    const weatherFactor = region.type === 'thermal'
      ? scenario === 'price-risk' ? 0.66 : 0.82
      : nearest.irradiance / 1000
    const maintenanceLoss = 0.86 + seededNoise(i + 89) * 0.16
    const scenarioCurtailment = scenario === 'price-risk' && (region.name === 'Saudi' || region.name === 'UAE' || region.name === 'South Europe')
      ? 0.62
      : 1
    const currentPower = Math.round(baseCapacity * weatherFactor * maintenanceLoss * scenarioCurtailment * 10) / 10
    const util = baseCapacity > 0 ? currentPower / baseCapacity : 0
    const status: Asset['status'] = currentPower <= 1
      ? 'offline'
      : nearest.is_sandstorm || util < (scenario === 'normal' ? 0.18 : 0.30)
        ? 'critical'
        : util < (scenario === 'normal' ? 0.45 : 0.58)
          ? 'warning'
          : 'active'
    const scarcity = Math.max(0, 1 - util)
    const priceShock = scenario === 'price-risk'
      ? region.name === 'Saudi' || region.name === 'UAE' || region.name === 'South Europe'
        ? 0.12
        : 0.05
      : 0
    const unitPrice = Math.round((0.035 + scarcity * 0.16 + priceShock + seededNoise(i + 131) * 0.035) * 1000) / 1000

    assets.push({
      id: `demo-asset-${String(i + 1).padStart(3, '0')}`,
      name: `${region.name} ${region.type === 'solar' ? 'Solar' : region.type === 'wind' ? 'Wind' : 'Thermal'} ${String(i + 1).padStart(2, '0')}`,
      lng,
      lat,
      base_capacity: baseCapacity,
      current_power: currentPower,
      unit_price: unitPrice,
      status,
      asset_type: region.type,
      created_at: timestamp,
      updated_at: timestamp,
    })
  }

  const totalPower = Math.round(assets.reduce((sum, a) => sum + a.current_power, 0) * 10) / 10
  const avgPrice = Math.round((assets.reduce((sum, a) => sum + a.unit_price, 0) / assets.length) * 1000) / 1000
  return { assets, grid, totalPower, avgPrice, timestamp, weatherType: scenarioDef.weatherType }
}

function buildBriefingMetrics(
  assets: Asset[],
  weatherGrid: WeatherGrid[],
  totalPower: number,
  avgPrice: number,
  baselineTotalPower: number,
  baselineAvgPrice: number,
): DemoBriefingMetrics {
  const affectedAssets = assets.filter((asset) => asset.status === 'critical' || asset.status === 'warning')
  const riskCells = weatherGrid.filter((cell) => cell.is_sandstorm || cell.irradiance < 220).length
  const avgIrradiance = weatherGrid.length > 0
    ? weatherGrid.reduce((sum, cell) => sum + cell.irradiance, 0) / weatherGrid.length
    : 0
  const estimatedLossPerHour = affectedAssets.reduce(
    (sum, asset) => sum + calculateRevenueLoss(asset.base_capacity, asset.current_power, asset.unit_price),
    0,
  )

  const affectedRatio = assets.length > 0 ? affectedAssets.length / assets.length : 0
  const riskRatio = weatherGrid.length > 0 ? riskCells / weatherGrid.length : 0
  const outputDeltaGw = (totalPower - baselineTotalPower) / 1000
  const baselineGw = baselineTotalPower > 0 ? baselineTotalPower / 1000 : 1
  const outputShock = Math.min(1, Math.max(0, -outputDeltaGw / baselineGw))
  const priceDelta = avgPrice - baselineAvgPrice

  const resilienceScore = Math.max(
    0,
    Math.round(100 - affectedRatio * 38 - riskRatio * 24 - outputShock * 25 - Math.max(0, priceDelta) * 70),
  )

  return {
    affectedStations: affectedAssets.length,
    stationCount: assets.length,
    riskCells,
    gridCells: weatherGrid.length,
    avgIrradiance,
    outputDeltaGw,
    priceDelta,
    resilienceScore,
    estimatedLossPerHour,
  }
}

export default function App() {
  const setDevices      = useStore((s) => s.setDevices)
  const setStations     = useStore((s) => s.setStations)
  const setSseConnected = useStore((s) => s.setSseConnected)
  const [config, setConfig]   = useState<SceneConfig>(DEFAULT_CONFIG)
  const [viewer, setViewer]   = useState<CesiumType.Viewer | null>(null)

  const [assets,       setAssets]       = useState<Asset[]>([])
  const [weatherGrid,  setWeatherGrid]  = useState<WeatherGrid[]>([])
  const [totalPower,   setTotalPower]   = useState<number>(0)
  const [avgPrice,     setAvgPrice]     = useState<number>(0)
  const [calcTimestamp, setCalcTimestamp] = useState<string | undefined>()
  const [currentScenario, setCurrentScenario] = useState<DemoScenario>('normal')
  const [loading,      setLoading]      = useState(false)
  const [apiConnected, setApiConnected] = useState(false)

  const [selectedTime, setSelectedTime] = useState(() => toLocalInput(getScenarioDate(toLocalInput(new Date()), 'normal')))
  const [panelOpen,    setPanelOpen]    = useState(false)
  const [tourPlaying,  setTourPlaying]  = useState(false)
  const [tourStepIndex, setTourStepIndex] = useState(0)
  const [aiPanelCollapsed, setAiPanelCollapsed] = useState(false)
  const [briefingCollapsed, setBriefingCollapsed] = useState(false)
  const [riskSignalCollapsed, setRiskSignalCollapsed] = useState(false)
  const [tourStepStartedAt, setTourStepStartedAt] = useState(Date.now())
  const [tourStepProgress, setTourStepProgress] = useState(0)

  const displayAssets      = assets
  const displayWeatherGrid = weatherGrid

  const stationRealtime = useMemo(
    () => ({ assets: displayAssets, weatherGrid: displayWeatherGrid }),
    [displayAssets, displayWeatherGrid]
  )

  const handleCalculate = useCallback(async () => {
    setLoading(true)
    const scenarioDate = getScenarioDate(selectedTime, currentScenario)
    const timestamp = scenarioDate.toISOString()
    try {
      if (!USE_REMOTE_API) {
        throw new Error('frontend demo mode')
      }

      const res = await fetch(`${API_BASE}/api/calculate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          timestamp,
          weatherType: DEMO_SCENARIOS[currentScenario].weatherType,
        }),
      })
      if (!res.ok) throw new Error('calculate failed')
      const data = await res.json()
      if (!Array.isArray(data.assets) || !Array.isArray(data.grid) || data.assets.length === 0 || data.grid.length === 0) {
        throw new Error('empty calculation result')
      }
      setAssets(data.assets)
      setWeatherGrid(data.grid)
      setTotalPower(data.totalPower)
      setAvgPrice(data.avgPrice)
      setCalcTimestamp(data.timestamp)
      setApiConnected(true)
    } catch (err) {
      const demo = buildDemoData(timestamp, currentScenario)
      setAssets(demo.assets)
      setWeatherGrid(demo.grid)
      setTotalPower(demo.totalPower)
      setAvgPrice(demo.avgPrice)
      setCalcTimestamp(demo.timestamp)
      setApiConnected(false)
      if (USE_REMOTE_API) {
        console.warn('[Demo fallback] using local generated energy data:', err)
      }
    } finally {
      setLoading(false)
    }
  }, [selectedTime, currentScenario])

  useEffect(() => {
    const timer = setTimeout(() => handleCalculate(), 300)
    return () => clearTimeout(timer)
  }, [selectedTime, currentScenario, handleCalculate])

  const { stations, connected } = useEnergyStations()
  useEffect(() => { setStations(stations) },     [stations, setStations])
  useEffect(() => { setSseConnected(connected) }, [connected, setSseConnected])
  useEffect(() => {
    setDevices(config.showAssetLayer ? generateMassiveDevices(420) : [])
  }, [config.showAssetLayer, setDevices])
  useDeviceTick()

  function handleConfigChange(patch: Partial<SceneConfig>) {
    setConfig((prev) => ({ ...prev, ...patch }))
  }

  const baselineData = useMemo(() => {
    const baselineDate = getScenarioDate(selectedTime, 'normal')
    return buildDemoData(baselineDate.toISOString(), 'normal')
  }, [selectedTime])

  const briefingMetrics = useMemo(
    () => buildBriefingMetrics(
      displayAssets,
      displayWeatherGrid,
      totalPower,
      avgPrice,
      baselineData.totalPower,
      baselineData.avgPrice,
    ),
    [displayAssets, displayWeatherGrid, totalPower, avgPrice, baselineData.totalPower, baselineData.avgPrice],
  )

  const handleScenarioChange = useCallback((next: DemoScenario) => {
    const nextTime = toLocalInput(getScenarioDate(selectedTime, next))
    setCurrentScenario(next)
    setTourStepIndex(Math.max(0, SCENARIO_SEQUENCE.indexOf(next)))
    setPanelOpen(false)
    setSelectedTime(nextTime)
    setTourStepStartedAt(Date.now())
    setTourStepProgress(0)
    setConfig((prev) => ({
      ...prev,
      cameraAction: 'none',
      showWeatherHeatmap: next !== 'normal',
      showAssetLayer: false,
      showFlowLines: false,
      showPulse: false,
    }))
  }, [selectedTime])

  const applyTourStep = useCallback((stepIndex: number) => {
    const step = TOUR_STEPS[stepIndex % TOUR_STEPS.length]
    const nextTime = toLocalInput(getScenarioDate(selectedTime, step.scenario))
    setTourStepIndex(stepIndex % TOUR_STEPS.length)
    setCurrentScenario(step.scenario)
    setPanelOpen(false)
    setSelectedTime(nextTime)
    setTourStepStartedAt(Date.now())
    setTourStepProgress(0)
    setConfig((prev) => ({
      ...prev,
      cameraAction: 'none',
      showWeatherHeatmap: step.heatmap,
      showAssetLayer: step.network,
      showFlowLines: step.network,
      showPulse: step.network,
      pointRenderMode: 'raw',
    }))
  }, [selectedTime])

  useEffect(() => {
    if (!tourPlaying) return
    const timer = window.setTimeout(() => {
      applyTourStep((tourStepIndex + 1) % TOUR_STEPS.length)
    }, TOUR_STEP_MS)
    return () => window.clearTimeout(timer)
  }, [tourPlaying, tourStepIndex, applyTourStep])

  useEffect(() => {
    if (!tourPlaying) {
      setTourStepProgress(0)
      return
    }

    const updateProgress = () => {
      const elapsed = Date.now() - tourStepStartedAt
      setTourStepProgress(Math.min(1, elapsed / TOUR_STEP_MS))
    }
    updateProgress()
    const timer = window.setInterval(updateProgress, 120)
    return () => window.clearInterval(timer)
  }, [tourPlaying, tourStepStartedAt])

  const handleTourToggle = useCallback(() => {
    if (tourPlaying) {
      setTourPlaying(false)
      return
    }

    setTourPlaying(true)
    applyTourStep(0)
  }, [tourPlaying, applyTourStep])

  const currentScenarioDef = DEMO_SCENARIOS[currentScenario]
  const currentScenarioIndex = SCENARIO_SEQUENCE.indexOf(currentScenario)
  const nextStep = TOUR_STEPS[(tourStepIndex + 1) % TOUR_STEPS.length]
  const nextLabel = tourPlaying ? DEMO_SCENARIOS[nextStep.scenario].shortLabel : DEMO_SCENARIOS[SCENARIO_SEQUENCE[(currentScenarioIndex + 1) % SCENARIO_SEQUENCE.length]].shortLabel
  const briefingScenario = useMemo(() => {
    if (!tourPlaying) return currentScenarioDef
    if (tourStepIndex === 2) {
      return {
        ...currentScenarioDef,
        narrativeTitle: 'AI identifies a weather-aware redispatch path',
        narrative: 'The decision layer converts weather exposure, station health, and portfolio output into an operator-ready action queue.',
        decision: 'Use the AI recommendation to shift dispatch away from exposed solar clusters while reserving storage for evening ramp.',
      }
    }
    if (tourStepIndex === 3) {
      return {
        ...currentScenarioDef,
        narrativeTitle: 'Transmission support reveals cross-region flexibility',
        narrative: 'The support layer highlights asset density, reserve corridors, and telemetry signals that can help stabilize affected regions.',
        decision: 'Open the network layer only after the risk is understood, then explain how reserve paths support operational recovery.',
      }
    }
    return currentScenarioDef
  }, [currentScenarioDef, tourPlaying, tourStepIndex])
  const tourProgress = tourPlaying
    ? ((tourStepIndex + tourStepProgress) / TOUR_STEPS.length) * 100
    : ((currentScenarioIndex + 1) / SCENARIO_SEQUENCE.length) * 100

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <CesiumViewer
        ionToken={ION_TOKEN}
        config={config}
        onConfigChange={handleConfigChange}
        onViewerReady={(v) => setViewer(v)}
        suppressHoverOverlay={tourPlaying}
      />
      <WeatherHeatmap
        viewer={viewer}
        flyInComplete={config.flyInComplete}
        weatherGrid={displayWeatherGrid}
        assets={displayAssets}
        visible={config.showWeatherHeatmap && displayWeatherGrid.length > 0}
        mode={currentScenario}
      />
      <StationLayer
        viewer={viewer}
        flyInComplete={config.flyInComplete}
        realtime={stationRealtime}
      />
      <Header
        assets={displayAssets}
        isConnected={apiConnected || displayAssets.length > 0}
        totalPower={totalPower}
        avgPrice={avgPrice}
        dataTimestamp={calcTimestamp}
      />
      <ControlPanel
        config={config}
        onChange={handleConfigChange}
      />

      <ScenarioAtmosphere scenario={currentScenario} />

      <DemoBriefingPanel
        scenario={briefingScenario}
        metrics={briefingMetrics}
        isPlaying={tourPlaying}
        progressPercent={tourProgress}
        stepIndex={tourPlaying ? tourStepIndex : currentScenarioIndex}
        stepCount={tourPlaying ? TOUR_STEPS.length : SCENARIO_SEQUENCE.length}
        nextLabel={nextLabel}
        collapsed={briefingCollapsed}
        onTogglePlayback={handleTourToggle}
        onToggleCollapsed={() => setBriefingCollapsed((collapsed) => !collapsed)}
      />

      <AICopilotPanel
        scenario={currentScenario}
        metrics={briefingMetrics}
        collapsed={aiPanelCollapsed}
        onToggleCollapsed={() => setAiPanelCollapsed((collapsed) => !collapsed)}
      />

      <div className="absolute top-3 right-3 z-[100]">
        <div className="rounded-xl border border-white/10 bg-black/60 backdrop-blur-md overflow-hidden" style={{ minWidth: 260,padding:10 }}>
          <button
            onClick={() => setPanelOpen(o => !o)}
            className="w-full flex items-center justify-between px-4 py-3 text-left cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1 text-sm text-white/80">
                <Calendar size={13} />
                <span>{selectedTime.replace('T', ' ')}</span>
              </div>
              <div className="h-3 w-px bg-white/15" />
              <div className="flex items-center gap-1 text-sm text-white/70">
                {currentScenario === 'normal' && <Sun size={13} className="text-amber-400" />}
                {currentScenario === 'sandstorm' && <Wind size={13} className="text-orange-400" />}
                {currentScenario === 'night' && <Moon size={13} className="text-blue-300" />}
                {currentScenario === 'price-risk' && <TrendingUp size={13} className="text-rose-300" />}
                <span>{currentScenarioDef.label}</span>
              </div>
            </div>
            {/*{loading && (*/}
            {/*  <span className="w-1.5 h-1.5 rounded-full bg-blue-400/60" />*/}
            {/*)}*/}
            <motion.div animate={{ rotate: panelOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
              <ChevronDown size={16} className="text-white/50" />
            </motion.div>
          </button>

          <AnimatePresence>
            {panelOpen && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.22, ease: 'easeInOut' }}
                className="overflow-hidden"
              >
                <div className="px-4 pb-4 pt-1 flex flex-col gap-3.5">
                  <div>
                    <label className="text-[11px] text-white/35 mb-1.5 flex items-center gap-1 uppercase tracking-wider">
                      <Clock size={11} /> Time
                    </label>
                    <input
                      type="datetime-local"
                      value={selectedTime}
                      onChange={e => setSelectedTime(e.target.value)}
                      className="w-full rounded-lg bg-white/5 border border-white/10 text-white text-sm px-3 py-2 outline-none focus:border-blue-500/50 transition-colors"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-white/35 mb-1.5 flex items-center gap-1 uppercase tracking-wider">
                      <Sparkles size={11} /> Scenario
                    </label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { value: 'normal', icon: <Sun size={15} /> },
                        { value: 'sandstorm', icon: <Wind size={15} /> },
                        { value: 'night', icon: <Moon size={15} /> },
                        { value: 'price-risk', icon: <TrendingUp size={15} /> },
                      ].map(opt => (
                        <button
                          key={opt.value}
                          onClick={() => handleScenarioChange(opt.value as DemoScenario)}
                          className={`flex flex-col items-start gap-1 rounded-lg px-2 py-2 text-[11px] font-medium transition-all cursor-pointer ${
                            currentScenario === opt.value
                              ? 'bg-blue-500/20 border border-blue-500/40 text-blue-300 shadow-[0_0_12px_rgba(59,130,246,0.15)]'
                              : 'bg-white/5 border border-white/10 text-white/45 hover:bg-white/10 hover:text-white/70'
                          }`}
                        >
                          <span className="flex items-center gap-1.5">
                            {opt.icon}
                            {DEMO_SCENARIOS[opt.value as DemoScenario].shortLabel}
                          </span>
                          <span className="text-[9px] leading-tight text-white/35">
                            {DEMO_SCENARIOS[opt.value as DemoScenario].detail}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      <AlertPanel />
      <WeatherAlertPanel
        assets={displayAssets}
        weatherGrid={displayWeatherGrid}
        simulatorState={null}
        isConnected={apiConnected || displayAssets.length > 0}
        error={null}
        collapsed={riskSignalCollapsed}
        onToggleCollapsed={() => setRiskSignalCollapsed((collapsed) => !collapsed)}
      />
      <DevicePanel />
      <PerformancePanel />
    </div>
  )
}

function ScenarioAtmosphere({ scenario }: { scenario: DemoScenario }) {
  const style = (() => {
    if (scenario === 'sandstorm') {
      return {
        background: 'radial-gradient(circle at 50% 42%, rgba(251, 146, 60, 0.16), transparent 34%), linear-gradient(180deg, rgba(127, 29, 29, 0.05), rgba(2, 6, 23, 0.16))',
        opacity: 1,
      }
    }
    if (scenario === 'night') {
      return {
        background: 'radial-gradient(circle at 45% 38%, rgba(59, 130, 246, 0.10), transparent 34%), linear-gradient(180deg, rgba(2, 6, 23, 0.30), rgba(2, 6, 23, 0.42))',
        opacity: 1,
      }
    }
    if (scenario === 'price-risk') {
      return {
        background: 'radial-gradient(circle at 62% 46%, rgba(251, 113, 133, 0.08), transparent 28%), linear-gradient(180deg, rgba(127, 29, 29, 0.035), rgba(2, 6, 23, 0.16))',
        opacity: 1,
      }
    }
    return {
      background: 'linear-gradient(180deg, rgba(2, 6, 23, 0.02), rgba(2, 6, 23, 0.08))',
      opacity: 1,
    }
  })()

  return (
    <div
      className="pointer-events-none absolute inset-0 z-[4] transition-all duration-700"
      style={style}
    />
  )
}
