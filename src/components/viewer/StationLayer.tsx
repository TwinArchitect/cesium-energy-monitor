import { useEffect, useRef, useState } from 'react'
import * as Cesium from 'cesium'
import type { Asset, WeatherGrid } from '@/lib/database.types'

/** 弧线插值点（复用 CesiumViewer 算法） */
function arcPositions(
  lng0: number, lat0: number,
  lng1: number, lat1: number,
  arcHeightM: number,
  segments = 24,
): Cesium.Cartesian3[] {
  const pts: Cesium.Cartesian3[] = []
  for (let i = 0; i <= segments; i++) {
    const t   = i / segments
    const lng = lng0 + (lng1 - lng0) * t
    const lat = lat0 + (lat1 - lat0) * t
    const h   = arcHeightM * 4 * t * (1 - t)
    pts.push(Cesium.Cartesian3.fromDegrees(lng, lat, 500 + h))
  }
  return pts
}

/** 流光材质（复用 CesiumViewer createFlowMaterial） */
function createFlowMaterial(color: Cesium.Color, speed = 1.8, glowIntensity = 1.0) {
  return new Cesium.Material({
    fabric: {
      uniforms: { color, speed, glowIntensity },
      source: `
        uniform vec4 color;
        uniform float speed;
        uniform float glowIntensity;
        czm_material czm_getMaterial(czm_materialInput materialInput) {
          czm_material material = czm_getDefaultMaterial(materialInput);
          float time = czm_frameNumber / 60.0;
          float st   = materialInput.st.s;
          float sv   = materialInput.st.t;
          float centerDist = abs(sv - 0.5) * 2.0;
          float trail = (1.0 - centerDist * centerDist) * 0.18;
          float pulse1 = fract(st * 3.0 - time * speed);
          float beam1  = smoothstep(0.0, 0.18, pulse1) * smoothstep(0.55, 0.22, pulse1);
          beam1 *= (1.0 - centerDist * 0.6);
          float pulse2 = fract(st * 3.0 - time * speed * 0.55 + 0.5);
          float beam2  = smoothstep(0.0, 0.35, pulse2) * smoothstep(0.9, 0.45, pulse2) * 0.4;
          float brightness = clamp(trail + (beam1 + beam2) * glowIntensity, 0.0, 1.0);
          material.diffuse  = color.rgb;
          material.alpha    = brightness * color.a;
          material.emission = color.rgb * brightness * glowIntensity * 0.9;
          return material;
        }
      `,
    },
  })
}

/** 受电城市：北非 + 中东 + 南欧 约40个主要负荷中心 */
const CITIES: { lng: number; lat: number }[] = [
  { lng: 31.24,  lat: 30.06  }, // Cairo
  { lng: 30.06,  lat: 31.22  }, // Giza
  { lng: 29.92,  lat: 31.20  }, // Alexandria
  { lng: -5.00,  lat: 34.02  }, // Casablanca
  { lng: -1.68,  lat: 35.00  }, // Fes
  { lng: -7.59,  lat: 33.59  }, // Rabat
  { lng: 13.18,  lat: 32.90  }, // Tripoli
  { lng: 10.18,  lat: 36.82  }, // Tunis
  { lng: 3.06,   lat: 36.74  }, // Algiers
  { lng: 35.93,  lat: 31.95  }, // Amman
  { lng: 35.52,  lat: 33.89  }, // Beirut
  { lng: 36.29,  lat: 33.51  }, // Damascus
  { lng: 44.36,  lat: 33.34  }, // Baghdad
  { lng: 46.72,  lat: 24.69  }, // Riyadh
  { lng: 39.19,  lat: 21.49  }, // Jeddah
  { lng: 37.22,  lat: 36.16  }, // Gaziantep
  { lng: 55.30,  lat: 25.20  }, // Dubai
  { lng: 54.37,  lat: 24.47  }, // Abu Dhabi
  { lng: 51.53,  lat: 25.29  }, // Doha
  { lng: 50.59,  lat: 26.22  }, // Manama
  { lng: 47.98,  lat: 29.37  }, // Kuwait City
  { lng: 58.59,  lat: 23.59  }, // Muscat
  { lng: 44.21,  lat: 15.35  }, // Sana'a
  { lng: 45.32,  lat: 12.78  }, // Aden
  { lng: 32.55,  lat: 15.56  }, // Khartoum
  { lng: 32.55,  lat: 0.316  }, // Kampala
  { lng: 35.72,  lat: 3.87   }, // Addis Ababa
  { lng: 38.74,  lat: 9.02   }, // Addis sub
  { lng: 68.36,  lat: 25.39  }, // Karachi
  { lng: 67.01,  lat: 24.86  }, // Hyderabad PK
  { lng: 35.22,  lat: 31.77  }, // Jerusalem
  { lng: 34.79,  lat: 32.09  }, // Tel Aviv
  { lng: 27.14,  lat: 38.41  }, // Izmir
  { lng: 32.86,  lat: 39.93  }, // Ankara
  { lng: 28.96,  lat: 41.01  }, // Istanbul
  { lng: -3.70,  lat: 40.42  }, // Madrid
  { lng: -8.62,  lat: 41.15  }, // Porto
  { lng: -9.14,  lat: 38.72  }, // Lisbon
  { lng: -5.98,  lat: 37.39  }, // Seville
  { lng: 2.35,   lat: 48.85  }, // Paris (远端消费市场)
]

/** 根据功率利用率分档：高位/中位/低位/停机 */
type UtilTier = 'high' | 'mid' | 'low' | 'offline'

function getUtilTier(currentPower: number, baseCapacity: number, status: string): UtilTier {
  if (status === 'offline' || currentPower <= 0) return 'offline'
  const util = baseCapacity > 0 ? currentPower / baseCapacity : 0
  if (util >= 0.75) return 'high'
  if (util >= 0.40) return 'mid'
  return 'low'
}

/** 四档利用率对应波纹 RGB */
const TIER_PULSE_COLOR: Record<UtilTier, string> = {
  high:    '0,245,212',    // 绿（高位运行）
  mid:     '129,140,248',  // 紫（中位运行）
  low:     '251,191,36',   // 黄（低位运行）
  offline: '239,68,68',    // 红（停机）
}

/** 柱体统一配色：长度/直径体现业务，颜色不编码状态 */
function getBarColor(): Cesium.Color {
  return Cesium.Color.fromCssColorString('#06b6d4').withAlpha(0.72)
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, value))
}

function getCameraVisualScale(cameraHeight: number) {
  return clamp(Math.sqrt(cameraHeight / 900000), 0.78, 2.35)
}

function getCameraScaleBand(viewer: Cesium.Viewer) {
  const cameraHeight = viewer.camera.positionCartographic.height
  return Math.round(getCameraVisualScale(cameraHeight) * 10) / 10
}

function calculateBarGeometry(asset: Asset, visualScale: number) {
  const util = asset.base_capacity > 0 ? asset.current_power / asset.base_capacity : 0
  const powerScale = Math.log10(asset.current_power + 10)
  const priceScale = Math.log10(Math.max(1.05, asset.unit_price * 120))
  const baseHeight = clamp(30000 + powerScale * 21000 + util * 36000, 70000, 185000)
  const baseRadius = clamp(3200 + priceScale * 1500, 4000, 8200)

  return {
    height: clamp(baseHeight * visualScale, 55000, 360000),
    radius: clamp(baseRadius * Math.sqrt(visualScale), 3600, 14000),
  }
}


interface HoverInfo {
  asset: Asset
  x: number
  y: number
}

interface Props {
  viewer: Cesium.Viewer | null
  flyInComplete: boolean
  realtime: {
    assets: Asset[]
    weatherGrid: WeatherGrid[]
  }
}

/** 记录每个 asset 对应的 primitive 引用，用于增量更新 */
type PrimitiveEntry = {
  primitive: Cesium.Primitive
  assetId: string
}

/** hover 卡片边框颜色（按利用率档） */
function borderColor(currentPower: number, baseCapacity: number, status: string) {
  const tier = getUtilTier(currentPower, baseCapacity, status)
  if (tier === 'high')   return 'rgba(0,245,212,0.65)'
  if (tier === 'mid')    return 'rgba(129,140,248,0.65)'
  if (tier === 'low')    return 'rgba(251,191,36,0.65)'
  return 'rgba(239,68,68,0.55)'
}

/** hover 卡片标题颜色 */
function titleColor(currentPower: number, baseCapacity: number, status: string) {
  const tier = getUtilTier(currentPower, baseCapacity, status)
  if (tier === 'high')  return '#00f5d4'
  if (tier === 'mid')   return '#818cf8'
  if (tier === 'low')   return '#fbbf24'
  return '#ef4444'
}

export default function StationLayer({ viewer, flyInComplete, realtime }: Props) {
  const { assets, weatherGrid } = realtime
  
  const barsRef      = useRef<Cesium.PrimitiveCollection | null>(null)
  const pulseRafRef  = useRef<number | null>(null)
  const canvasRef    = useRef<HTMLCanvasElement>(null)
  const toScreenRef  = useRef<((scene: Cesium.Scene, pos: Cesium.Cartesian3, result?: Cesium.Cartesian2) => Cesium.Cartesian2 | undefined) | null>(null)
  /** id → { 世界坐标, 利用率档 }，供波纹动画读取 */
  const posMapRef = useRef<Map<string, { world: Cesium.Cartesian3; tier: UtilTier }>>(new Map())
  /** id → primitive entry，用于增量更新高度/直径，无需重建集合 */
  const primitiveMapRef = useRef<Map<string, PrimitiveEntry>>(new Map())
  /** 是否已完成初次渲染 */
  const initializedRef = useRef(false)
  const [hover, setHover] = useState<HoverInfo | null>(null)
  const [cameraScaleBand, setCameraScaleBand] = useState(1.4)

  // ── 一次性初始化：波纹 RAF + hover 事件 ──────────────────
  useEffect(() => {
    if (!viewer || viewer.isDestroyed() || !flyInComplete) return

    setCameraScaleBand(getCameraScaleBand(viewer))

    const transforms = Cesium.SceneTransforms as unknown as {
      worldToWindowCoordinates?: (scene: Cesium.Scene, pos: Cesium.Cartesian3, result?: Cesium.Cartesian2) => Cesium.Cartesian2 | undefined
      wgs84ToWindowCoordinates?: (scene: Cesium.Scene, pos: Cesium.Cartesian3, result?: Cesium.Cartesian2) => Cesium.Cartesian2 | undefined
    }
    toScreenRef.current = transforms.worldToWindowCoordinates ?? transforms.wgs84ToWindowCoordinates ?? null
    if (toScreenRef.current) startPulse(toScreenRef.current)

    const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
    handler.setInputAction((e: Cesium.ScreenSpaceEventHandler.MotionEvent) => {
      const picked = viewer.scene.pick(e.endPosition)
      if (Cesium.defined(picked) && typeof picked.id === 'string') {
        const rawId = (picked.id as string).replace(/^bar:/, '')
        const asset = assets.find((a) => a.id === rawId)
        if (asset) { setHover({ asset, x: e.endPosition.x, y: e.endPosition.y }); return }
      }
      setHover(null)
    }, Cesium.ScreenSpaceEventType.MOUSE_MOVE)

    const onCameraChanged = () => {
      const nextBand = getCameraScaleBand(viewer)
      setCameraScaleBand((current) => current === nextBand ? current : nextBand)
    }
    viewer.camera.changed.addEventListener(onCameraChanged)

    return () => {
      viewer.camera.changed.removeEventListener(onCameraChanged)
      handler.destroy()
      if (pulseRafRef.current) { cancelAnimationFrame(pulseRafRef.current); pulseRafRef.current = null }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewer, flyInComplete])

  // ── 柱体初次构建：assets 首次有数据时建立集合 ───────────
  useEffect(() => {
    if (!viewer || viewer.isDestroyed() || !flyInComplete || assets.length === 0) return
    initializedRef.current = true
    if (barsRef.current) viewer.scene.primitives.remove(barsRef.current)
    const barCol = new Cesium.PrimitiveCollection()
    viewer.scene.primitives.add(barCol)
    barsRef.current = barCol
    primitiveMapRef.current.clear()

    for (const asset of assets) {
      const worldBase = Cesium.Cartesian3.fromDegrees(asset.lng, asset.lat, 300)
      const tier = getUtilTier(asset.current_power, asset.base_capacity, asset.status)
      posMapRef.current.set(asset.id, { world: worldBase, tier })

      if (asset.status === 'offline' || asset.current_power <= 0) continue

      const { height: barH, radius: barR } = calculateBarGeometry(asset, cameraScaleBand)
      const baseAlt = 5000  // 基础高度偏移，使柱体浮于热力图之上

      const prim = new Cesium.Primitive({
        geometryInstances: new Cesium.GeometryInstance({
          geometry: new Cesium.CylinderGeometry({
            length: barH, topRadius: barR, bottomRadius: barR, slices: 28,
          }),
          id: `bar:${asset.id}`,
          modelMatrix: Cesium.Transforms.eastNorthUpToFixedFrame(
            Cesium.Cartesian3.fromDegrees(asset.lng, asset.lat, baseAlt + barH / 2)
          ),
          attributes: {
            color: Cesium.ColorGeometryInstanceAttribute.fromColor(getBarColor()),
          },
        }),
        appearance: new Cesium.PerInstanceColorAppearance({ translucent: true, flat: true }),
        asynchronous: false,
      })
      barCol.add(prim)
      primitiveMapRef.current.set(asset.id, { primitive: prim, assetId: asset.id })
    }

    return () => {
      if (!viewer.isDestroyed() && barsRef.current) {
        viewer.scene.primitives.remove(barsRef.current)
        barsRef.current = null
      }
      primitiveMapRef.current.clear()
      initializedRef.current = false
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewer, flyInComplete, assets, cameraScaleBand])

  // ── 柱体增量更新：assets 数据变化时只更新 posMap 状态（几何由上方 effect 重建）──
  useEffect(() => {
    if (!initializedRef.current || assets.length === 0) return
    // 更新 posMap 的 tier，供波纹动画实时反映功率变化
    for (const asset of assets) {
      const entry = posMapRef.current.get(asset.id)
      if (entry) {
        entry.tier = getUtilTier(asset.current_power, asset.base_capacity, asset.status)
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assets])

  // ── 飞线：宏观层暂不渲染，代码保留供中观层复用 ─────────
  // TODO: 中观层启用时取消注释
  // useEffect(() => {
  //   if (!viewer || viewer.isDestroyed() || !flyInComplete || stations.length === 0) return
  //   if (linesRef.current) viewer.scene.primitives.remove(linesRef.current)
  //   const lineCol = new Cesium.PolylineCollection()
  //   viewer.scene.primitives.add(lineCol)
  //   linesRef.current = lineCol
  //   const MAX_LINES = 80
  //   const online = stations.filter((s) => s.status !== 'offline').sort((a, b) => b.power_mw - a.power_mw)
  //   const shuffledCities = [...CITIES].sort(() => Math.random() - 0.5)
  //   let lineCount = 0, cityIdx = 0
  //   for (const s of online) {
  //     if (lineCount >= MAX_LINES) break
  //     const city = shuffledCities[cityIdx % shuffledCities.length]; cityIdx++
  //     const dist = Math.hypot(city.lat - s.lat, city.lng - s.lng)
  //     const arcH = Math.min(1200000, 200000 + dist * 18000)
  //     const load = Math.min(s.power_mw / 2100, 1)
  //     const lineColor = new Cesium.Color(0.05 + 0.25*load, 0.55 + 0.30*(1-load), 0.90 + 0.10*(1-load), 0.60 + 0.20*load)
  //     lineCol.add({ positions: arcPositions(s.lng, s.lat, city.lng, city.lat, arcH, 24), material: createFlowMaterial(lineColor, 1.4 + load*0.8, 0.8 + load*0.4), width: 1.2 + load*1.2 })
  //     lineCount++
  //   }
  //   return () => { if (!viewer.isDestroyed() && linesRef.current) { viewer.scene.primitives.remove(linesRef.current); linesRef.current = null } }
  // }, [viewer, flyInComplete, stations.length])

  // 天气网格不在 3D 场景渲染矩形覆盖层（性能影响大且视觉像玻璃）
  // 气象数据仅供 WeatherAlertPanel 面板使用

  // ── 波纹动画：按资产状态染色 ─────────────
  function startPulse(
    toScreen: (scene: Cesium.Scene, pos: Cesium.Cartesian3, result?: Cesium.Cartesian2) => Cesium.Cartesian2 | undefined
  ) {
    const canvas = canvasRef.current
    if (!canvas || !viewer || viewer.isDestroyed()) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const scratchC2 = new Cesium.Cartesian2()

    const draw = () => {
      if (!viewer || viewer.isDestroyed()) return
      canvas.width  = canvas.offsetWidth  || window.innerWidth
      canvas.height = canvas.offsetHeight || window.innerHeight
      ctx.clearRect(0, 0, canvas.width, canvas.height)

      const t = performance.now() / 1000

      for (const { world, tier } of posMapRef.current.values()) {
        const sp = toScreen(viewer.scene, world, scratchC2)
        if (!sp || sp.x < 0 || sp.x > canvas.width || sp.y < 0 || sp.y > canvas.height) continue

        const prefix = TIER_PULSE_COLOR[tier]
        // 三个环，相位差 0.333，持续扩散不闪烁
        const maxR = tier === 'high' ? 34 : tier === 'offline' ? 20 : 26
        const speed = tier === 'high' ? 0.8 : tier === 'offline' ? 0.4 : 0.65

        for (let ring = 0; ring < 3; ring++) {
          const phase  = (t * speed + ring * 0.333) % 1.0
          const radius = phase * maxR + 3
          const alpha  = (1.0 - phase) * (tier === 'offline' ? 0.65 : 0.90)

          ctx.beginPath()
          ctx.arc(sp.x, sp.y, radius, 0, Math.PI * 2)
          ctx.strokeStyle = `rgba(${prefix},${alpha.toFixed(3)})`
          ctx.lineWidth   = tier === 'high' ? 2.6 - phase * 1.0 : 2.2 - phase * 0.9
          ctx.stroke()
        }
      }

      pulseRafRef.current = requestAnimationFrame(draw)
    }

    pulseRafRef.current = requestAnimationFrame(draw)
  }

  return (
    <>
      <canvas
        ref={canvasRef}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 3 }}
      />
      {hover && (
        <div style={{
          position: 'absolute', left: hover.x + 16, top: hover.y + 16,
          zIndex: 8, pointerEvents: 'none',
          background: 'rgba(6,10,20,0.93)',
          border: `1px solid ${borderColor(hover.asset.current_power, hover.asset.base_capacity, hover.asset.status)}`,
          borderRadius: 10, padding: '10px 14px', minWidth: 240,
          color: '#e2e8f0', boxShadow: '0 8px 28px rgba(0,0,0,0.55)',
          backdropFilter: 'blur(8px)', fontSize: 12,
        }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8, color: titleColor(hover.asset.current_power, hover.asset.base_capacity, hover.asset.status) }}>
            {hover.asset.name}
          </div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8, alignItems: 'center' }}>
            <span style={{
              padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 600,
              background: borderColor(hover.asset.current_power, hover.asset.base_capacity, hover.asset.status).replace(/[\d.]+\)$/, '0.15)'),
              color: titleColor(hover.asset.current_power, hover.asset.base_capacity, hover.asset.status),
              textTransform: 'uppercase', letterSpacing: 1,
            }}>
              {hover.asset.status === 'active' ? 'Normal' :
               hover.asset.status === 'warning' ? 'Warning' :
               hover.asset.status === 'critical' ? 'Critical' : 'Offline'} · {hover.asset.status.toUpperCase()}
            </span>
            <span style={{ color: '#64748b', fontSize: 11 }}>
              {hover.asset.asset_type === 'solar' ? 'Solar PV' :
               hover.asset.asset_type === 'wind' ? 'Wind' : 'Thermal'}
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4px 16px', lineHeight: 1.7 }}>
            <div style={{ color: '#94a3b8' }}>Output</div>
            <div style={{ color: '#f1f5f9', fontWeight: 600 }}>{hover.asset.current_power.toFixed(1)} MW</div>
            <div style={{ color: '#94a3b8' }}>Capacity</div>
            <div style={{ color: '#f1f5f9' }}>{hover.asset.base_capacity} MW</div>
            <div style={{ color: '#94a3b8' }}>Utilization</div>
            <div style={{ color: '#f1f5f9' }}>{hover.asset.base_capacity > 0 ? ((hover.asset.current_power / hover.asset.base_capacity) * 100).toFixed(1) : '0'}%</div>
            <div style={{ color: '#94a3b8' }}>Price</div>
            <div style={{ color: '#f1f5f9' }}>${hover.asset.unit_price.toFixed(3)}/kWh</div>
            <div style={{ color: '#94a3b8' }}>Revenue Loss</div>
            <div style={{ color: '#ef4444', fontWeight: 600 }}>
              ${((hover.asset.base_capacity - hover.asset.current_power) * hover.asset.unit_price * 1000).toFixed(0)}/h
            </div>
          </div>
        </div>
      )}
    </>
  )
}
