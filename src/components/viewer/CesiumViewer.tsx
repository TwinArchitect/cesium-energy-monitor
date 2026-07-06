import { useEffect, useRef, useState } from 'react'
import * as Cesium from 'cesium'
import { useStore } from '@/store/useStore'
import type { Device } from '@/types'
import type { SceneConfig } from '@/components/panels/ControlPanel'
import type { ThemeConfig } from '@/core/visualThemes'
import { getTheme } from '@/core/visualThemes'
import { GpuPointPrimitive } from '@/core/GpuPointPrimitive'

// 设备状态对应颜色（科技感配色）
// const STATUS_COLOR: Record<string, string> = {
//   normal:   '#00ff88',
//   warning:  '#ffaa00',
//   critical: '#ff3366',
//   offline:  '#4466aa',
// }

// 设备类型主色
// const TYPE_COLOR: Record<string, string> = {
//   wind_turbine: '#00e5ff',
//   solar_panel:  '#ffe066',
//   substation:   '#bb86fc',
//   pipeline:     '#ff9500',
// }

/**
 * 生成球面上两点之间的弧线插值点（N 段，中心抬升 arcHeightM 米）
 * 通过在笛卡尔空间线性插值再归一化到地表，然后叠加高度抛物线
 */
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
    const h   = arcHeightM * 4 * t * (1 - t)  // 抛物线：两端=0，中间=arcHeightM
    pts.push(Cesium.Cartesian3.fromDegrees(lng, lat, 500 + h))
  }
  return pts
}

interface ClusterMeta {
  id: string
  count: number
  lng: number
  lat: number
}

function buildClusterDevices(devices: Device[], cellDeg: number) {
  type Agg = {
    count: number
    sumLng: number
    sumLat: number
    sumPower: number
    sumTemp: number
    critical: number
    warning: number
    offline: number
    normal: number
    updatedAt: number
  }

  const buckets = new Map<string, Agg>()
  for (const d of devices) {
    const gx = Math.floor((d.lng + 180) / cellDeg)
    const gy = Math.floor((d.lat + 90) / cellDeg)
    const key = `${gx}:${gy}`
    const prev = buckets.get(key)
    if (prev) {
      prev.count += 1
      prev.sumLng += d.lng
      prev.sumLat += d.lat
      prev.sumPower += d.power
      prev.sumTemp += d.temperature
      prev.updatedAt = Math.max(prev.updatedAt, d.updatedAt)
      if (d.status === 'critical') prev.critical += 1
      else if (d.status === 'warning') prev.warning += 1
      else if (d.status === 'offline') prev.offline += 1
      else prev.normal += 1
      continue
    }

    buckets.set(key, {
      count: 1,
      sumLng: d.lng,
      sumLat: d.lat,
      sumPower: d.power,
      sumTemp: d.temperature,
      critical: d.status === 'critical' ? 1 : 0,
      warning: d.status === 'warning' ? 1 : 0,
      offline: d.status === 'offline' ? 1 : 0,
      normal: d.status === 'normal' ? 1 : 0,
      updatedAt: d.updatedAt,
    })
  }

  const clusterMeta = new Map<string, ClusterMeta>()
  const clusterDevices: Device[] = []
  let idx = 0
  for (const agg of buckets.values()) {
    const id = `cluster:${idx++}`
    const lng = agg.sumLng / agg.count
    const lat = agg.sumLat / agg.count
    const status = agg.critical > 0
      ? 'critical'
      : agg.warning > 0
        ? 'warning'
        : agg.offline > 0
          ? 'offline'
          : 'normal'

    clusterMeta.set(id, { id, count: agg.count, lng, lat })
    clusterDevices.push({
      id,
      name: `Cluster (${agg.count})`,
      type: 'substation',
      lat,
      lng,
      clusterCount: agg.count,
      status,
      power: agg.sumPower / agg.count,
      temperature: agg.sumTemp / agg.count,
      updatedAt: agg.updatedAt,
    })
  }

  return { clusterDevices, clusterMeta }
}

function getClusterCellDegByCameraHeight(heightM: number, totalCount: number, strength: number): number {
  let base: number
  if (heightM > 5_000_000) base = totalCount >= 50_000 ? 0.78 : 0.58
  else if (heightM > 2_000_000) base = totalCount >= 50_000 ? 0.58 : 0.44
  else if (heightM > 900_000) base = totalCount >= 50_000 ? 0.42 : 0.32
  else if (heightM > 450_000) base = totalCount >= 50_000 ? 0.30 : 0.24
  else if (heightM > 220_000) base = totalCount >= 50_000 ? 0.22 : 0.18
  else base = totalCount >= 50_000 ? 0.16 : 0.13

  const mapped = base * strength
  return Math.min(2.0, Math.max(0.08, mapped))
}

/**
 * 创建流光流动效果的自定义材质（方向 A：极限性能 - GLSL Shader）
 * v2: 中心轨迹底线 + 双脉冲叠加 + 边缘渐晕，更精致通透
 */
function createFlowMaterial(color: Cesium.Color, speed = 1.8, glowIntensity = 1.0) {
  return new Cesium.Material({
    fabric: {
      type: 'FlowLineSharedV2',
      uniforms: {
        color: color,
        speed: speed,
        glowIntensity: glowIntensity,
      },
      source: `
        uniform vec4 color;
        uniform float speed;
        uniform float glowIntensity;

        czm_material czm_getMaterial(czm_materialInput materialInput) {
          czm_material material = czm_getDefaultMaterial(materialInput);

          float time = czm_frameNumber / 60.0;
          float st   = materialInput.st.s;  // 沿线坐标 [0,1]
          float sv   = materialInput.st.t;  // 垂直坐标 [0,1]

          // ── 1. 中心轨迹底线：始终可见，极细极淡 ──────────────
          float centerDist = abs(sv - 0.5) * 2.0;  // 0=中心 1=边缘
          float trail = (1.0 - centerDist * centerDist) * 0.18;

          // ── 2. 主脉冲（快，锐利）──────────────────────────────
          float pulse1 = fract(st * 3.0 - time * speed);
          float beam1  = smoothstep(0.0, 0.18, pulse1) * smoothstep(0.55, 0.22, pulse1);
          beam1 *= (1.0 - centerDist * 0.6);  // 中心更亮

          // ── 3. 次脉冲（慢，宽，相位偏移）────────────────────
          float pulse2 = fract(st * 3.0 - time * speed * 0.55 + 0.5);
          float beam2  = smoothstep(0.0, 0.35, pulse2) * smoothstep(0.9, 0.45, pulse2) * 0.4;

          // ── 4. 合并亮度 ──────────────────────────────────────
          float brightness = trail + (beam1 + beam2) * glowIntensity;
          brightness = clamp(brightness, 0.0, 1.0);

          material.diffuse  = color.rgb;
          material.alpha    = brightness * color.a;
          material.emission = color.rgb * brightness * glowIntensity * 0.9;

          return material;
        }
      `,
    },
  })
}

/**
 * 生成设备点位的静态 billboard 纹理（离屏 canvas → data URL）
 * 每种颜色只生成一次，后续全部复用同一张图，大幅减少 texture 数量
 */
// function makePointImage(hexColor: string, size = 24, outline = false): string {
//   // hex -> rgb 数值
//   const hex = hexColor.replace('#', '')
//   const rr = parseInt(hex.slice(0, 2), 16)
//   const gg = parseInt(hex.slice(2, 4), 16)
//   const bb = parseInt(hex.slice(4, 6), 16)
//
//   const c = document.createElement('canvas')
//   c.width = c.height = size
//   const ctx = c.getContext('2d')!
//   const cr = size / 2
//
//   const grd = ctx.createRadialGradient(cr, cr, cr * 0.15, cr, cr, cr)
//   grd.addColorStop(0,    `rgba(${rr},${gg},${bb},1.0)`)
//   grd.addColorStop(0.5,  `rgba(${rr},${gg},${bb},0.85)`)
//   grd.addColorStop(1,    `rgba(${rr},${gg},${bb},0)`)
//
//   ctx.beginPath()
//   ctx.arc(cr, cr, cr * 0.92, 0, Math.PI * 2)
//   ctx.fillStyle = grd
//   ctx.fill()
//
//   if (outline) {
//     ctx.beginPath()
//     ctx.arc(cr, cr, cr * 0.78, 0, Math.PI * 2)
//     ctx.strokeStyle = 'rgba(255,255,255,0.55)'
//     ctx.lineWidth = 1.5
//     ctx.stroke()
//   }
//   return c.toDataURL()
// }

// 预生成各类型设备的 billboard 图标（模块加载时执行一次）
// const IMG_CRITICAL = makePointImage('#ff3366', 28, true)
// const IMG_HUB      = makePointImage('#00aaff', 24, true)
// const IMG_WIND     = makePointImage('#00e5ff', 20)
// const IMG_SOLAR    = makePointImage('#ffe066', 20)
// const IMG_PIPELINE = makePointImage('#ff9500', 18)
// const IMG_WARNING  = makePointImage('#ffaa00', 22)
// const IMG_OFFLINE  = makePointImage('#44516a', 16)

// 预计算 NearFarScalar 常量（避免每个点 new 对象，减少 GC 压力）
// const SCALE_BY_DIST       = new Cesium.NearFarScalar(1e4, 1.2, 8e6, 0.3)
// const TRANSLUCENCY_BY_DIST = new Cesium.NearFarScalar(1e5, 1.0, 1.2e7, 0.0)

// 预计算颜色常量（避免每帧 fromCssColorString 解析开销）
// const C_CRITICAL = Cesium.Color.fromCssColorString('#ff3366').withAlpha(1.0)
// const C_HUB      = Cesium.Color.fromCssColorString('#00aaff').withAlpha(0.95)
// const C_OFFLINE  = Cesium.Color.fromCssColorString('#44516a').withAlpha(0.5)
// const C_WIND     = Cesium.Color.fromCssColorString('#00e5ff').withAlpha(0.85)
// const C_SOLAR    = Cesium.Color.fromCssColorString('#ffe066').withAlpha(0.85)
// const C_PIPELINE = Cesium.Color.fromCssColorString('#ff9500').withAlpha(0.8)
// const C_OUTLINE  = Cesium.Color.WHITE.withAlpha(0.5)
// const C_OUTLINE_HUB = Cesium.Color.WHITE.withAlpha(0.35)
// const C_OUTLINE_NORM = Cesium.Color.WHITE.withAlpha(0.12)

// 视角中心：覆盖北非+中东+土耳其全部电站区域
const TARGET_LNG     = 28
const TARGET_LAT     = 26
const INTRO_HEIGHT   = 18000000

// Home 视角参数：range=离目标距离(米), pitch=俯角(度)
const HOME_RANGE     = 7500000
const HOME_PITCH_DEG = -50

/**
 * 统一飞入函数 —— 使用 Cesium flyToBoundingSphere + HeadingPitchRange
 * 目标点精确出现在画面正中心，无偏移
 * @param cam      Cesium.Camera
 * @param lng/lat  目标经纬度
 * @param rangeM   相机到目标的距离（米）
 * @param pitchDeg 俯角（负值，如 -45）
 * @param durationS 动画时长（秒）
 * @param onComplete 完成回调
 */
function flyToTarget(
  cam: Cesium.Camera,
  lng: number, lat: number,
  rangeM: number, pitchDeg: number,
  durationS: number,
  onComplete?: () => void,
) {
  const sphere = new Cesium.BoundingSphere(
    Cesium.Cartesian3.fromDegrees(lng, lat, 0),
    1,
  )
  cam.flyToBoundingSphere(sphere, {
    duration: durationS,
    easingFunction: Cesium.EasingFunction.CUBIC_IN_OUT,
    offset: new Cesium.HeadingPitchRange(0, Cesium.Math.toRadians(pitchDeg), rangeM),
    complete: () => {
      // 延迟一帧再解锁，确保 flyToBoundingSphere 内部状态完全释放
      setTimeout(() => {
        cam.lookAtTransform(Cesium.Matrix4.IDENTITY)
        onComplete?.()
      }, 0)
    },
  })
}

interface Props {
  ionToken: string
  config: SceneConfig
  onConfigChange: (patch: Partial<SceneConfig>) => void  // 配置变更回调 / Config change callback
  onViewerReady?: (viewer: Cesium.Viewer) => void        // Viewer 就绪回调，供外部图层使用
}

export default function CesiumViewer({ ionToken, config, onConfigChange, onViewerReady }: Props) {
  const containerRef   = useRef<HTMLDivElement>(null)
  const overlayRef     = useRef<HTMLDivElement>(null)
  const pulseCanvasRef = useRef<HTMLCanvasElement>(null)
  const pulseRafRef    = useRef<number | null>(null)
  const viewerRef      = useRef<Cesium.Viewer | null>(null)
  const gpuPointsRef   = useRef<GpuPointPrimitive | null>(null)
  const linesRef       = useRef<Cesium.PolylineCollection | null>(null)
  const entitiesRef    = useRef<Map<string, Cesium.Entity>>(new Map())
  const streamingRef   = useRef<{ active: boolean; rendered: Set<string> }>({ active: false, rendered: new Set() })
  const streamTimersRef = useRef<number[]>([])
  const clusterMetaRef = useRef<Map<string, ClusterMeta>>(new Map())
  const pointRenderModeRef = useRef<SceneConfig['pointRenderMode']>(config.pointRenderMode)
  const [streamingOverlayFading, setStreamingOverlayFading] = useState(false)
  const [hoveredDevice, setHoveredDevice] = useState<Device | null>(null)
  const [hoveredCluster, setHoveredCluster] = useState<ClusterMeta | null>(null)
  const [hoverScreenPos, setHoverScreenPos] = useState<{ x: number; y: number } | null>(null)
  const [clusterCellDeg, setClusterCellDeg] = useState(0.28)

  const devices = useStore((s) => s.devices)
  const setSelectedDevice = useStore((s) => s.setSelectedDevice)
  const setLoaded = useStore((s) => s.setLoaded)
  const setFlyInComplete = useStore((s) => s.setFlyInComplete)
  const isPointStreaming = useStore((s) => s.isPointStreaming)
  const pointStreamingProgress = useStore((s) => s.pointStreamingProgress)
  const setPointStreaming = useStore((s) => s.setPointStreaming)
  const setPointStreamingProgress = useStore((s) => s.setPointStreamingProgress)

  const pushStreamTimer = (id: number) => {
    streamTimersRef.current.push(id)
  }

  const clearStreamTimers = () => {
    streamTimersRef.current.forEach((id) => window.clearTimeout(id))
    streamTimersRef.current = []
  }

  useEffect(() => {
    pointRenderModeRef.current = config.pointRenderMode
    setHoveredDevice(null)
    setHoveredCluster(null)
    setHoverScreenPos(null)
  }, [config.pointRenderMode])

  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer || viewer.isDestroyed() || config.pointRenderMode !== 'cluster' || !config.flyInComplete) return

    let rafId: number | null = null
    const onCamChanged = () => {
      if (rafId !== null) return
      rafId = requestAnimationFrame(() => {
        rafId = null
        const h = viewer.camera.positionCartographic.height
        const next = getClusterCellDegByCameraHeight(h, devices.length, config.clusterStrength)
        setClusterCellDeg((prev) => (Math.abs(prev - next) > 0.015 ? next : prev))
      })
    }

    onCamChanged()
    viewer.camera.changed.addEventListener(onCamChanged)
    return () => {
      viewer.camera.changed.removeEventListener(onCamChanged)
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
      }
    }
  }, [config.clusterStrength, config.flyInComplete, config.pointRenderMode, devices.length])

  // 初始化 Cesium Viewer
  useEffect(() => {
    if (!containerRef.current || viewerRef.current) return

    Cesium.Ion.defaultAccessToken = ionToken

    const viewer = new Cesium.Viewer(containerRef.current, {
      baseLayerPicker: false,
      navigationHelpButton: false,
      sceneModePicker: false,
      geocoder: false,
      homeButton: false,
      fullscreenButton: false,
      infoBox: false,
      selectionIndicator: false,
      timeline: false,
      animation: false,
      creditContainer: document.createElement('div'),
    })

    // 禁止相机进入地下 / Prevent camera from going underground
    viewer.scene.screenSpaceCameraController.enableCollisionDetection = true

    // ── 串联异步加载 ─────────────────────────────────
    // Step 1：静默定位到目标区域正上方预加载（遮罩覆盖）
    viewer.camera.setView({
      destination: Cesium.Cartesian3.fromDegrees(TARGET_LNG, TARGET_LAT - 8, INTRO_HEIGHT),
      orientation: { heading: 0, pitch: Cesium.Math.toRadians(-90), roll: 0 },
    })

    // Step 2：加载底图（电子底图是平面地图，不需要3D地形）
    // CartoDB Dark No Labels — 深邃数字沙盘风格
    viewer.scene.globe.show = true
    const cartoProvider = new Cesium.UrlTemplateImageryProvider({
      url: 'https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}.png',
      subdomains: ['a', 'b', 'c', 'd'],
      minimumLevel: 0,
      maximumLevel: 19,
      tileWidth: 256,
      tileHeight: 256,
      credit: new Cesium.Credit('© CartoDB © OpenStreetMap', false),
    })
    viewer.imageryLayers.removeAll()
    const baseLayer = viewer.imageryLayers.addImageryProvider(cartoProvider)

    // 电子底图不需要3D地形，使用平滑椭圆体 / Electronic map: flat, no 3D terrain
    viewer.terrainProvider = new Cesium.EllipsoidTerrainProvider()

    // ═══════════════════════════════════════════════════════════════════
    // 视觉主题配置系统 / Visual Theme Configuration System
    // ═══════════════════════════════════════════════════════════════════
    // 所有参数抽离到 @/core/visualThemes.ts，支持一键换肤
    // All parameters extracted to visualThemes.ts for one-click theme switching
    //
    // 设计原则 / Design Principles:
    // 1. 电子底图不需要大气光晕 - 会干扰精美设计的地图
    // 2. 设备光晕是唯一发光元素 - 突出重要信息
    // 3. 地名标签要淡而不显 - 提供参照但不抢戏
    // 4. 地形精度要拉满(误差=2) - 消除锯齿和粗糙感
    // 5. 暗色底图要保持深邃 - 过曝>1.0会失去科技感
    // ═══════════════════════════════════════════════════════════════════

    const theme = getTheme(config.theme)
    let labelLayer: Cesium.ImageryLayer | null = null

    // 应用主题配置 / Apply Theme Configuration
    function applyTheme(t: ThemeConfig, showLabels: boolean) {
      // 底图调整 / Base Imagery
      baseLayer.brightness = t.baseImagery.brightness
      baseLayer.contrast = t.baseImagery.contrast
      baseLayer.saturation = t.baseImagery.saturation
      baseLayer.gamma = t.baseImagery.gamma

      // 地名标签 / Geographic Labels
      if (showLabels && !labelLayer) {
        const provider = new Cesium.UrlTemplateImageryProvider({
          url: 'https://{s}.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}.png',
          subdomains: ['a', 'b', 'c', 'd'],
          minimumLevel: 0,
          maximumLevel: 19,
          tileWidth: 256,
          tileHeight: 256,
          credit: new Cesium.Credit('© CartoDB Labels', false),
        })
        labelLayer = viewer.imageryLayers.addImageryProvider(provider)
      }
      if (labelLayer) {
        labelLayer.alpha = showLabels ? t.labels.alpha : 0
        labelLayer.brightness = t.labels.brightness
        labelLayer.show = showLabels
      }

      // 大气效果 / Atmosphere
      if (viewer.scene.skyAtmosphere) {
        viewer.scene.skyAtmosphere.show = t.atmosphere.skyAtmosphere
      }
      viewer.scene.globe.showGroundAtmosphere = t.atmosphere.groundAtmosphere
      viewer.scene.fog.enabled = t.atmosphere.fog
      if (t.atmosphere.fog && t.atmosphere.fogDensity) {
        viewer.scene.fog.density = t.atmosphere.fogDensity
      }

      // 背景 / Background
      viewer.scene.backgroundColor = new Cesium.Color(...t.background.color)

      // 星空 / SkyBox - 所有主题都禁用
      viewer.scene.skyBox = undefined as unknown as Cesium.SkyBox

      // 地球基础色 / Globe Base
      viewer.scene.globe.baseColor = new Cesium.Color(0.06, 0.08, 0.12, 1.0)
      viewer.scene.globe.undergroundColor = Cesium.Color.TRANSPARENT

      // 地形 / Terrain - 精致化参数拉满
      viewer.scene.globe.maximumScreenSpaceError = t.terrain.maximumScreenSpaceError
      viewer.scene.globe.depthTestAgainstTerrain = t.terrain.depthTestAgainstTerrain
      viewer.scene.globe.showSkirts = t.terrain.showSkirts
      if (t.terrain.verticalExaggeration) {
        viewer.scene.verticalExaggeration = t.terrain.verticalExaggeration
      }

      // 光照 / Lighting
      viewer.scene.globe.enableLighting = t.lighting.enabled
      if (t.lighting.enabled && t.lighting.intensity && t.lighting.direction) {
        viewer.scene.light = new Cesium.DirectionalLight({
          direction: new Cesium.Cartesian3(
            t.lighting.direction.x,
            t.lighting.direction.y,
            t.lighting.direction.z
          ),
          intensity: t.lighting.intensity,
        })
      }

      // 抗锯齿（拉满精致化）/ Anti-Aliasing (max for refinement)
      if (viewer.scene.msaaSamples !== undefined) {
        viewer.scene.msaaSamples = t.postProcess.msaaSamples
      }
      viewer.scene.postProcessStages.fxaa.enabled = t.postProcess.fxaa

      // Bloom / Bloom Effect
      const bloom = viewer.scene.postProcessStages.bloom
      bloom.enabled = t.postProcess.bloom.enabled
      if (t.postProcess.bloom.enabled) {
        bloom.uniforms.glowOnly = false
        bloom.uniforms.contrast = t.postProcess.bloom.contrast
        bloom.uniforms.brightness = t.postProcess.bloom.brightness
        bloom.uniforms.sigma = t.postProcess.bloom.sigma
        bloom.uniforms.delta = 1.0
        bloom.uniforms.stepSize = 0.5
      }
    }

    // 初始应用主题 / Apply initial theme
    applyTheme(theme, config.labels)

    // 存储引用供后续更新 / Store refs for updates
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(viewer as any)._labelLayer = labelLayer
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(viewer as any)._applyTheme = applyTheme

    // ── GPU Primitive 集合 ────────────────────────────
    // GpuPointPrimitive: Float32Array 一次打包传 GPU，Draw Call = 1
    gpuPointsRef.current = new GpuPointPrimitive(viewer.scene)

    const lineCollection = new Cesium.PolylineCollection()
    viewer.scene.primitives.add(lineCollection)
    linesRef.current = lineCollection

    // 底图就绪检测 / Imagery ready detection
    const imageryReady = new Promise<void>((resolve) => {
      setTimeout(resolve, 2000)  // 2s timeout fallback
    })

    // Step 3：底图就绪后淡出遮罩，飞入视角，飞入完成后通知流式加载
    imageryReady.then(() => {
      if (viewer.isDestroyed()) return

      onConfigChange({ earthReady: true })  // 通知地球就绪

      const overlay = overlayRef.current
      if (overlay) {
        overlay.style.transition = 'opacity 0.45s ease'
        overlay.style.opacity = '0'
        setTimeout(() => { if (overlay) overlay.style.display = 'none' }, 500)
      }

      setTimeout(() => {
        if (viewer.isDestroyed()) return
        flyToTarget(
          viewer.camera,
          TARGET_LNG,
          TARGET_LAT,
          HOME_RANGE,
          HOME_PITCH_DEG,
          4.2,
          () => {
            viewer.scene.screenSpaceCameraController.enableInputs = true
            onConfigChange({ flyInComplete: true })  // 飞入完成，可以开始流式加载
            setFlyInComplete(true)  // 同步到 store，useDeviceTick 才开始 tick
          },
        )
      }, 1100)
    })

    const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)

    // Single click keeps the current camera stable. Hover still exposes detail.
    handler.setInputAction((event: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = viewer.scene.pick(event.position)
      if (Cesium.defined(picked) && picked.primitive instanceof Cesium.PointPrimitive) {
        const deviceId = picked.primitive.id as string
        if (deviceId) {
          gpuPointsRef.current?.setHover(deviceId)
          setSelectedDevice(null)
          return
        }
      }
      setSelectedDevice(null)
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK)

    handler.setInputAction((event: Cesium.ScreenSpaceEventHandler.MotionEvent) => {
      const picked = viewer.scene.pick(event.endPosition)
      if (Cesium.defined(picked) && picked.primitive instanceof Cesium.PointPrimitive) {
        const deviceId = picked.primitive.id as string
        if (deviceId) {
          gpuPointsRef.current?.setHover(deviceId)
          if (deviceId.startsWith('cluster:')) {
            const cluster = clusterMetaRef.current.get(deviceId) ?? null
            setHoveredCluster(cluster)
            setHoveredDevice(null)
            setHoverScreenPos({ x: event.endPosition.x, y: event.endPosition.y })
            return
          }
          const device = useStore.getState().devices.find((d) => d.id === deviceId) ?? null
          setHoveredCluster(null)
          setHoveredDevice(device)
          setHoverScreenPos({ x: event.endPosition.x, y: event.endPosition.y })
          return
        }
      }
      gpuPointsRef.current?.setHover(null)
      setHoveredDevice(null)
      setHoveredCluster(null)
      setHoverScreenPos(null)
    }, Cesium.ScreenSpaceEventType.MOUSE_MOVE)

    // 双击：恢复设备群视角
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    handler.setInputAction((_event: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      flyToTarget(viewer.camera, TARGET_LNG, TARGET_LAT, HOME_RANGE, HOME_PITCH_DEG, 1.5)
      setSelectedDevice(null)
    }, Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK)

    viewerRef.current = viewer
    onViewerReady?.(viewer)
    ;(window as Window & { cesiumViewer?: Cesium.Viewer }).cesiumViewer = viewer
    entitiesRef.current = new Map()
    setLoaded(true)

    const syncCanvas = () => {
      const c = pulseCanvasRef.current
      if (!c) return
      c.width  = c.offsetWidth  || c.parentElement?.clientWidth  || window.innerWidth
      c.height = c.offsetHeight || c.parentElement?.clientHeight || window.innerHeight
    }
    syncCanvas()
    window.addEventListener('resize', syncCanvas)

    return () => {
      window.removeEventListener('resize', syncCanvas)
      handler.destroy()
      gpuPointsRef.current?.setHover(null)
      setHoveredDevice(null)
      setHoveredCluster(null)
      setHoverScreenPos(null)
      if (pulseRafRef.current) {
        cancelAnimationFrame(pulseRafRef.current)
        pulseRafRef.current = null
      }
      gpuPointsRef.current = null
      if (!viewer.isDestroyed()) viewer.destroy()
      delete (window as Window & { cesiumViewer?: Cesium.Viewer }).cesiumViewer
      viewerRef.current  = null
      linesRef.current   = null
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ionToken])

  // 响应主题和标签配置变化 / Respond to theme & labels changes
  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer || viewer.isDestroyed()) return

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const applyTheme = (viewer as any)._applyTheme as (t: ThemeConfig, showLabels: boolean) => void
    if (applyTheme) {
      const theme = getTheme(config.theme)
      applyTheme(theme, config.labels)
    }
  }, [config.theme, config.labels])

  // 响应相机操作：home / north / goto
  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer || viewer.isDestroyed() || config.cameraAction === 'none') return
    const cam = viewer.camera

    if (config.cameraAction === 'home') {
      flyToTarget(cam, TARGET_LNG, TARGET_LAT, HOME_RANGE, HOME_PITCH_DEG, 1.5)
    } else if (config.cameraAction === 'north') {
      cam.flyTo({
        destination: cam.position,
        orientation: { heading: 0, pitch: cam.pitch, roll: 0 },
        duration: 0.8,
        complete: () => { cam.lookAtTransform(Cesium.Matrix4.IDENTITY) },
      })
    } else if (config.cameraAction === 'goto') {
      flyToTarget(cam, config.centerLng, config.centerLat, config.height, config.pitch, 2.0)
    }
  }, [config.cameraAction, config.centerLat, config.centerLng, config.height, config.pitch])

  // 加载设备数据：飞入完成后一次性 build GPU Primitive / Build GPU Primitive once on fly-in
  useEffect(() => {
    const viewer    = viewerRef.current
    const gpuPoints = gpuPointsRef.current
    const lines     = linesRef.current
    if (!viewer || viewer.isDestroyed() || !gpuPoints || !lines) return
    const linesCollection = lines
    if (devices.length === 0 || !config.showAssetLayer) {
      clearStreamTimers()
      linesCollection.removeAll()
      gpuPoints.reset()
      streamingRef.current.active = false
      streamingRef.current.rendered.clear()
      clusterMetaRef.current.clear()
      setHoveredDevice(null)
      setHoveredCluster(null)
      setHoverScreenPos(null)
      gpuPoints.setHover(null)
      if (pulseRafRef.current) {
        cancelAnimationFrame(pulseRafRef.current)
        pulseRafRef.current = null
      }
      const canvas = pulseCanvasRef.current
      const ctx = canvas?.getContext('2d')
      if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
      }
      streamingRef.current.active = false
      setPointStreaming(false)
      setPointStreamingProgress(0)
      viewer.scene.screenSpaceCameraController.enableInputs = true
      return
    }

    if (!config.flyInComplete) {
      clearStreamTimers()
      linesCollection.removeAll()
      gpuPoints.reset()
      streamingRef.current.rendered.clear()
      clusterMetaRef.current.clear()
      streamingRef.current.active = false
      setPointStreaming(false)
      setPointStreamingProgress(0)
      // setStreamingOverlayFading(false)
      viewer.scene.screenSpaceCameraController.enableInputs = true
      return
    }

    if (!config.showFlowLines) {
      linesCollection.removeAll()
    }

    if (!config.showPulse || config.pointRenderMode === 'cluster') {
      if (pulseRafRef.current) {
        cancelAnimationFrame(pulseRafRef.current)
        pulseRafRef.current = null
      }
      const canvas = pulseCanvasRef.current
      const ctx = canvas?.getContext('2d')
      if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
      }
    }

    if (streamingRef.current.active) return
    streamingRef.current.active = true

    const currentConfig  = config
    const scale          = 1
    const isVis = (d: Device) => currentConfig.deviceFilter === 'all' || d.status === currentConfig.deviceFilter

    const substations    = devices.filter((d) => d.type === 'substation')
    const generators     = devices.filter((d) => d.type === 'wind_turbine' || d.type === 'solar_panel')
    const pipelines      = devices.filter((d) => d.type === 'pipeline')
    const visibleDevices = devices.filter(isVis)
    const useClusterMode = currentConfig.pointRenderMode === 'cluster'
    const dynamicClusterCellDeg = useClusterMode
      ? clusterCellDeg
      : visibleDevices.length >= 50_000
        ? 0.42
        : visibleDevices.length >= 10_000
          ? 0.28
          : 0.18
    const { clusterDevices, clusterMeta } = useClusterMode
      ? buildClusterDevices(visibleDevices, dynamicClusterCellDeg)
      : { clusterDevices: visibleDevices, clusterMeta: new Map<string, ClusterMeta>() }
    const renderDevices = clusterDevices
    clusterMetaRef.current = clusterMeta

    if (useClusterMode) {
      if (pulseRafRef.current) {
        cancelAnimationFrame(pulseRafRef.current)
        pulseRafRef.current = null
      }
      const canvas = pulseCanvasRef.current
      const ctx = canvas?.getContext('2d')
      if (canvas && ctx) {
        ctx.clearRect(0, 0, canvas.width, canvas.height)
      }
    }

    // 清空旧数据
    linesCollection.removeAll()
    gpuPoints.reset()
    viewer.entities.removeAll()
    streamingRef.current.rendered.clear()

    const shouldShowStreamingOverlay = !useClusterMode && visibleDevices.length >= 10_000
    setPointStreaming(shouldShowStreamingOverlay)
    setPointStreamingProgress(0)
    setStreamingOverlayFading(false)
    viewer.scene.screenSpaceCameraController.enableInputs = !shouldShowStreamingOverlay

    // 流式加载参数：按时间预算驱动，确保主线程每帧可响应交互
    const massiveMode = renderDevices.length >= 1000
    const MIN_BATCH = massiveMode ? 80 : 30
    const MAX_BATCH = massiveMode ? 520 : 140
    const TARGET_FPS = 110
    const TARGET_FRAME_MS = 1000 / TARGET_FPS
    const FRAME_BUDGET_MS = massiveMode ? 3.8 : 4.6
    const POINT_PHASE = 0.82
    const LINE_PHASE = 0.15

    let cursor = 0
    let currentBatch = massiveMode ? 220 : 80
    let rafId: number | null = null
    let lastTs = performance.now()
    let lineTaskTotal = 0
    let lineTaskDone = 0
    let linesReadyTriggered = false

    const updateLineProgress = () => {
      if (lineTaskTotal <= 0) return
      const ratio = Math.min(1, lineTaskDone / lineTaskTotal)
      if (shouldShowStreamingOverlay) {
        setPointStreamingProgress(POINT_PHASE + ratio * LINE_PHASE)
      }
    }

    const onLinesReady = () => {
      if (linesReadyTriggered) return
      linesReadyTriggered = true

      const fadeDelayMs = 300
      const fadeDurationMs = 420

      pushStreamTimer(window.setTimeout(() => {
        if (shouldShowStreamingOverlay) {
          setPointStreamingProgress(0.98)
          setStreamingOverlayFading(true)
        }
      }, fadeDelayMs))

      pushStreamTimer(window.setTimeout(() => {
        if (shouldShowStreamingOverlay) {
          setPointStreaming(false)
          setPointStreamingProgress(0)
          setStreamingOverlayFading(false)
        }
        viewer.scene.screenSpaceCameraController.enableInputs = true
      }, fadeDelayMs + fadeDurationMs))
    }

    function addDeviceBatch(ts: number) {
      if (!viewer || viewer.isDestroyed() || !gpuPoints) return

      const dt = Math.max(1, ts - lastTs)
      lastTs = ts

      const frameStart = performance.now()
      let loops = 0
      while (cursor < renderDevices.length && performance.now() - frameStart < FRAME_BUDGET_MS) {
        const start = cursor
        const end = Math.min(renderDevices.length, start + Math.floor(currentBatch))
        gpuPoints.addRange(renderDevices, start, end, scale)
        for (let i = start; i < end; i++) {
          streamingRef.current.rendered.add(renderDevices[i].id)
        }
        cursor = end
        loops++
        if (loops > 8) break
      }
      const pointRatio = Math.min(1, cursor / Math.max(1, renderDevices.length))
      if (shouldShowStreamingOverlay) {
        setPointStreamingProgress(pointRatio * POINT_PHASE)
      }

      // 动态调参：当前帧预算富余则增大 batch，反之减小
      if (dt < TARGET_FRAME_MS * 0.85) {
        currentBatch = Math.min(MAX_BATCH, currentBatch * 1.12)
      } else if (dt > TARGET_FRAME_MS * 1.25) {
        currentBatch = Math.max(MIN_BATCH, currentBatch * 0.78)
      }

      if (cursor >= renderDevices.length) {
        if (shouldShowStreamingOverlay) {
          setPointStreamingProgress(POINT_PHASE)
        }
        pushStreamTimer(window.setTimeout(() => {
          lineTaskTotal = 0
          lineTaskDone = 0
          linesReadyTriggered = false
          if (useClusterMode) {
            onLinesReady()
          } else {
            if (currentConfig.showFlowLines) {
              addLines()
            }
            if (currentConfig.showPulse) {
              startPulseOverlay()
            }
            if (lineTaskTotal === 0) {
              onLinesReady()
            }
          }
        }, 160))
        return
      }

      rafId = requestAnimationFrame(addDeviceBatch)
    }

    // 开始流式加载
    rafId = requestAnimationFrame(addDeviceBatch)

    // 连接线（最多 30 条）
    function addLines() {
      const scheduleLine = (delay: number, work: () => void) => {
        lineTaskTotal++
        pushStreamTimer(window.setTimeout(() => {
          work()
          lineTaskDone++
          updateLineProgress()
          if (lineTaskDone >= lineTaskTotal) {
            onLinesReady()
          }
        }, delay))
      }

      const isVis = (d: Device) => config.deviceFilter === 'all' || d.status === config.deviceFilter

      const hubs = substations.filter(isVis)
      const pls  = pipelines.filter(isVis)
      if (hubs.length === 0) return

      // ── 20 条发电线（按负载降序）──────────────────────────────
      const MAX_GEN_LINES  = 20
      const MAX_PIPE_LINES = 10

      const visGens = generators.filter(isVis)
        .map((gen) => {
          const nearest = hubs.reduce((best, ss) =>
            Math.hypot(ss.lat - gen.lat, ss.lng - gen.lng) <
            Math.hypot(best.lat - gen.lat, best.lng - gen.lng) ? ss : best,
          hubs[0])
          const dist = Math.hypot(nearest.lat - gen.lat, nearest.lng - gen.lng)
          return { gen, nearest, dist, load: Math.min(gen.power / 5, 1) }
        })
        .filter(({ dist }) => dist <= 7)
        .sort((a, b) => b.load - a.load)   // 高负载优先
        .slice(0, MAX_GEN_LINES)

      visGens.forEach(({ gen, nearest, dist, load }, idx) => {
        scheduleLine(idx * 60, () => {
          const h = Math.min(42000, 16000 + dist * 4500)
          const lineColor = new Cesium.Color(
            0.05 + 0.35 * load,
            0.55 + 0.30 * (1 - load),
            0.90 + 0.10 * (1 - load),
            0.68 + 0.18 * load,
          )
          linesCollection.add({
            positions: arcPositions(gen.lng, gen.lat, nearest.lng, nearest.lat, h, 20),
            material: createFlowMaterial(lineColor, 1.6 + load * 0.8, 0.85 + load * 0.4),
            width: 1.4 + load * 1.4,
          })
        })
      })

      // ── 10 条输配线（变电站->管道，按距离近优先）─────────────
      if (pls.length > 0) {
        const visPipes = hubs
          .map((ss) => {
            const nearest = pls.reduce((best, pl) =>
              Math.hypot(pl.lat - ss.lat, pl.lng - ss.lng) <
              Math.hypot(best.lat - ss.lat, best.lng - ss.lng) ? pl : best,
            pls[0])
            const dist = Math.hypot(nearest.lat - ss.lat, nearest.lng - ss.lng)
            return { ss, nearest, dist }
          })
          .filter(({ dist }) => dist <= 6)
          .sort((a, b) => a.dist - b.dist)  // 近距离优先
          .slice(0, MAX_PIPE_LINES)

        visPipes.forEach(({ ss, nearest, dist }, idx) => {
          scheduleLine((MAX_GEN_LINES + idx) * 60, () => {
            const purpleBase = 0.45 + (idx / MAX_PIPE_LINES) * 0.2
            const flowColor = new Cesium.Color(purpleBase, 0.22, 0.88, 0.58)
            linesCollection.add({
              positions: arcPositions(ss.lng, ss.lat, nearest.lng, nearest.lat,
                Math.min(30000, 12000 + dist * 3500), 18),
              material: createFlowMaterial(flowColor, 1.2, 0.75),
              width: 1.1 + (idx % 3) * 0.15,
            })
          })
        })
      }

    }

    function startPulseOverlay() {
      if (pulseRafRef.current) {
        cancelAnimationFrame(pulseRafRef.current)
        pulseRafRef.current = null
      }
      const canvas = pulseCanvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const transforms = Cesium.SceneTransforms as unknown as {
        worldToWindowCoordinates?: (scene: Cesium.Scene, position: Cesium.Cartesian3, result?: Cesium.Cartesian2) => Cesium.Cartesian2 | undefined
        wgs84ToWindowCoordinates?: (scene: Cesium.Scene, position: Cesium.Cartesian3, result?: Cesium.Cartesian2) => Cesium.Cartesian2 | undefined
      }
      const toScreen = transforms.worldToWindowCoordinates ?? transforms.wgs84ToWindowCoordinates
      if (!toScreen) return

      const criticalWorld = devices
        .filter((d) => d.status === 'critical' && (config.deviceFilter === 'all' || d.status === config.deviceFilter))
        .slice(0, 100)
        .map((d) => Cesium.Cartesian3.fromDegrees(d.lng, d.lat, 300))

      if (criticalWorld.length === 0) return
      const scratchC2 = new Cesium.Cartesian2()

      const draw = () => {
        if (!viewer || viewer.isDestroyed()) return
        const w = canvas.width
        const h = canvas.height
        ctx.clearRect(0, 0, w, h)

        const t = performance.now() / 1000
        for (const worldPos of criticalWorld) {
          const sp = toScreen(viewer.scene, worldPos, scratchC2)
          if (!sp || sp.x < 0 || sp.x > w || sp.y < 0 || sp.y > h) continue

          for (let ring = 0; ring < 3; ring++) {
            const phase  = (t * 1.2 + ring * 0.333) % 1.0
            const radius = phase * 36 + 4
            const alpha  = (1.0 - phase) * 0.65

            ctx.beginPath()
            ctx.arc(sp.x, sp.y, radius, 0, Math.PI * 2)
            ctx.strokeStyle = `rgba(0,185,255,${alpha.toFixed(3)})`
            ctx.lineWidth = 1.6 - phase * 0.9
            ctx.stroke()
          }
        }

        pulseRafRef.current = requestAnimationFrame(draw)
      }

      pulseRafRef.current = requestAnimationFrame(draw)
    }

    return () => {
      clearStreamTimers()
      streamingRef.current.active = false
      setPointStreaming(false)
      setPointStreamingProgress(0)
      setStreamingOverlayFading(false)
      if (!viewer.isDestroyed()) {
        viewer.scene.screenSpaceCameraController.enableInputs = true
      }
      if (rafId !== null) {
        cancelAnimationFrame(rafId)
        rafId = null
      }
      if (pulseRafRef.current) {
        cancelAnimationFrame(pulseRafRef.current)
        pulseRafRef.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clusterCellDeg, config.flyInComplete, config.pointRenderMode, config.showAssetLayer, config.showFlowLines, config.showPulse, devices.length, setPointStreaming, setPointStreamingProgress])

  // Keep selected device state for side-panel compatibility, but do not auto-fly on point clicks.
  const selectedId = useStore((s) => s.selectedDeviceId)
  useEffect(() => {
    if (!selectedId) return
  }, [selectedId])

  return (
    <>
      <div
        ref={containerRef}
        className="w-full h-full"
        style={{ position: 'absolute', inset: 0 }}
      />
      <canvas
        ref={pulseCanvasRef}
        style={{
          position: 'absolute', inset: 0,
          width: '100%', height: '100%',
          pointerEvents: 'none',
          zIndex: 2,
        }}
      />
      {isPointStreaming && (
        <div
          style={{
            position: 'absolute', inset: 0,
            zIndex: 4,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'rgba(4,8,16,0.62)',
            opacity: streamingOverlayFading ? 0 : 1,
            transition: 'opacity 420ms ease',
            userSelect: 'none',
            pointerEvents: 'auto',
          }}
        >
          <div style={{ width: 460, maxWidth: '86vw' }}>
            <div
              style={{
                marginBottom: 10,
                color: '#dbeafe',
                fontSize: 14,
                fontWeight: 700,
                letterSpacing: 1.4,
                textTransform: 'uppercase',
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <span>Streaming points...</span>
              <span>{Math.round(pointStreamingProgress * 100)}%</span>
            </div>
            <div
              style={{
                width: '100%',
                height: 12,
                borderRadius: 999,
                overflow: 'hidden',
                background: 'rgba(148,163,184,0.32)',
                boxShadow: 'inset 0 0 0 1px rgba(148,163,184,0.34)',
              }}
            >
              <div
                style={{
                  width: `${Math.max(0, Math.min(100, pointStreamingProgress * 100))}%`,
                  height: '100%',
                  background: 'linear-gradient(90deg, #0ea5e9, #22d3ee)',
                  transition: 'width 120ms linear',
                }}
              />
            </div>
            <div
              style={{
                marginTop: 10,
                color: '#bfdbfe',
                fontSize: 12,
                letterSpacing: 0.9,
              }}
            >
              Loading high-density geospatial points. Camera controls will resume automatically.
            </div>
          </div>
        </div>
      )}
      {hoveredCluster && hoverScreenPos && !isPointStreaming && (
        <div
          style={{
            position: 'absolute',
            left: hoverScreenPos.x + 14,
            top: hoverScreenPos.y + 14,
            zIndex: 6,
            pointerEvents: 'none',
            background: 'rgba(8,12,20,0.92)',
            border: '1px solid rgba(34,211,238,0.55)',
            borderRadius: 10,
            padding: '8px 10px',
            minWidth: 180,
            color: '#e2e8f0',
            boxShadow: '0 8px 24px rgba(2,6,23,0.45)',
            backdropFilter: 'blur(6px)',
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: '#67e8f9', marginBottom: 6 }}>
            Cluster Point
          </div>
          <div style={{ fontSize: 11, lineHeight: 1.6 }}>
            <div>Devices: {hoveredCluster.count}</div>
            <div>Lng: {hoveredCluster.lng.toFixed(3)}</div>
            <div>Lat: {hoveredCluster.lat.toFixed(3)}</div>
          </div>
        </div>
      )}
      {hoveredDevice && hoverScreenPos && !isPointStreaming && (
        <div
          style={{
            position: 'absolute',
            left: hoverScreenPos.x + 14,
            top: hoverScreenPos.y + 14,
            zIndex: 6,
            pointerEvents: 'none',
            background: 'rgba(8,12,20,0.92)',
            border: '1px solid rgba(56,189,248,0.55)',
            borderRadius: 10,
            padding: '8px 10px',
            minWidth: 220,
            color: '#e2e8f0',
            boxShadow: '0 8px 24px rgba(2,6,23,0.45)',
            backdropFilter: 'blur(6px)',
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: '#7dd3fc', marginBottom: 6 }}>
            {hoveredDevice.name}
          </div>
          <div style={{ fontSize: 11, lineHeight: 1.6 }}>
            <div>Type: {hoveredDevice.type}</div>
            <div>Status: {hoveredDevice.status}</div>
            <div>Power: {hoveredDevice.power.toFixed(2)} MW</div>
            <div>Temp: {hoveredDevice.temperature.toFixed(1)} °C</div>
            {hoveredDevice.pressure != null ? <div>Pressure: {hoveredDevice.pressure.toFixed(2)} bar</div> : null}
          </div>
        </div>
      )}
      {/* 加载遮罩：底图 tile 加载完成前数黑，防止粉色/薄磯画面显示 */}
      <div
        ref={overlayRef}
        style={{
          position: 'absolute', inset: 0,
          background: '#0a0e1a',
          zIndex: 5,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          pointerEvents: 'none',
        }}
      >
        <div style={{ textAlign: 'center', color: '#334155' }}>
          <div style={{
            width: 40, height: 40, border: '3px solid #0e7490',
            borderTopColor: 'transparent', borderRadius: '50%',
            animation: 'spin 0.9s linear infinite', margin: '0 auto 12px',
          }} />
          <p style={{ fontSize: 12, letterSpacing: 2, textTransform: 'uppercase' }}>Loading scene...</p>
        </div>
      </div>
    </>
  )
}
