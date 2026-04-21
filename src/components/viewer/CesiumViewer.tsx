import { useEffect, useRef } from 'react'
import * as Cesium from 'cesium'
import { useStore } from '@/store/useStore'
import type { Device } from '@/types'
import type { SceneConfig } from '@/components/panels/ControlPanel'
import type { ThemeConfig } from '@/core/visualThemes'
import { getTheme } from '@/core/visualThemes'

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

// 设备群中心坐标
const TARGET_LNG     = 45
const TARGET_LAT     = 24
const INTRO_HEIGHT   = 14000000

// Home 视角参数：range=离目标距离(米), pitch=俯角(度)
const HOME_RANGE     = 1500000
const HOME_PITCH_DEG = -35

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
}

export default function CesiumViewer({ ionToken, config, onConfigChange }: Props) {
  const containerRef   = useRef<HTMLDivElement>(null)
  const overlayRef     = useRef<HTMLDivElement>(null)
  const viewerRef      = useRef<Cesium.Viewer | null>(null)
  const pointsRef      = useRef<Cesium.PointPrimitiveCollection | null>(null)
  const linesRef       = useRef<Cesium.PolylineCollection | null>(null)
  const entitiesRef    = useRef<Map<string, Cesium.Entity>>(new Map())
  const pulseTimerRef  = useRef<ReturnType<typeof setInterval> | null>(null)
  const streamingRef   = useRef<{ active: boolean; rendered: Set<string> }>({ active: false, rendered: new Set() })

  const devices = useStore((s) => s.devices)
  const setSelectedDevice = useStore((s) => s.setSelectedDevice)
  const setLoaded = useStore((s) => s.setLoaded)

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
    const pointCollection = new Cesium.PointPrimitiveCollection()
    viewer.scene.primitives.add(pointCollection)
    pointsRef.current = pointCollection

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
          },
        )
      }, 1100)
    })

    const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)

    // 单击：选中设备（PointPrimitive.id）
    handler.setInputAction((event: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = viewer.scene.pick(event.position)
      if (Cesium.defined(picked) && picked.primitive instanceof Cesium.PointPrimitive) {
        const deviceId = picked.primitive.id as string
        if (deviceId) {
          setSelectedDevice(deviceId)
          return
        }
      }
      setSelectedDevice(null)
    }, Cesium.ScreenSpaceEventType.LEFT_CLICK)

    // 双击空白区域：恢复设备群视角
    handler.setInputAction((event: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
      const picked = viewer.scene.pick(event.position)
      const isPoint = Cesium.defined(picked) && picked.primitive instanceof Cesium.PointPrimitive
      if (!isPoint) {
        flyToTarget(viewer.camera, TARGET_LNG, TARGET_LAT, HOME_RANGE, HOME_PITCH_DEG, 1.5)
        setSelectedDevice(null)
      }
    }, Cesium.ScreenSpaceEventType.LEFT_DOUBLE_CLICK)

    viewerRef.current = viewer
    entitiesRef.current = new Map()
    setLoaded(true)

    return () => {
      handler.destroy()
      if (!viewer.isDestroyed()) viewer.destroy()
      viewerRef.current  = null
      pointsRef.current  = null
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

  // 流式加载设备数据：只在飞入完成时执行一次 / Stream load: once on fly-in complete
  useEffect(() => {
    const viewer = viewerRef.current
    const points = pointsRef.current
    const lines  = linesRef.current
    if (!viewer || viewer.isDestroyed() || !points || !lines) return
    if (devices.length === 0) return

    // 只有飞入完成才开始 / Only start after fly-in complete
    if (!config.flyInComplete) {
      lines.removeAll()
      points.removeAll()
      return
    }

    // 已加载过则跳过 / Skip if already loaded
    if (streamingRef.current.active) return
    streamingRef.current.active = true

    // 使用当前config值（不依赖它们，避免重复触发）
    const currentConfig = config
    const scale = currentConfig.pointSize
    const isVis = (d: Device) => currentConfig.deviceFilter === 'all' || d.status === currentConfig.deviceFilter

    const substations = devices.filter((d) => d.type === 'substation')
    const generators  = devices.filter((d) => d.type === 'wind_turbine' || d.type === 'solar_panel')
    const pipelines   = devices.filter((d) => d.type === 'pipeline')
    const visibleDevices = devices.filter(isVis)
    const baseSize = new Map<string, number>()
    const byId = new Map(visibleDevices.map((d) => [d.id, d]))

    // 清空准备流式加载 / Clear for streaming
    lines.removeAll()
    points.removeAll()
    viewer.entities.removeAll()
    streamingRef.current.rendered.clear()

    // 流式添加点位 / Stream add points
    const BATCH_SIZE = 3   // 每批数量 / Batch size
    const BATCH_DELAY = 80 // 批次间隔(ms) / Delay between batches

    function addDeviceBatch(startIdx: number) {
      const batch = visibleDevices.slice(startIdx, startIdx + BATCH_SIZE)
      if (batch.length === 0) {
        // 点位加载完成，开始连接线 / Points done, start lines
        setTimeout(addLines, 200)
        return
      }

      batch.forEach((d) => {
        const isCritical = d.status === 'critical'
        const isWarning  = d.status === 'warning'
        const isOffline  = d.status === 'offline'
        const isHub      = d.type === 'substation'

        const size = isCritical ? 14 * scale : isHub ? 12 * scale : isWarning ? 9 * scale : 7 * scale

        const color = isCritical ? Cesium.Color.fromCssColorString('#ff3366').withAlpha(1.0)
          : isHub ? Cesium.Color.fromCssColorString('#00aaff').withAlpha(0.95)
          : isOffline ? Cesium.Color.fromCssColorString('#44516a').withAlpha(0.5)
          : d.type === 'wind_turbine' ? Cesium.Color.fromCssColorString('#00e5ff').withAlpha(0.85)
          : d.type === 'solar_panel' ? Cesium.Color.fromCssColorString('#ffe066').withAlpha(0.85)
          : Cesium.Color.fromCssColorString('#ff9500').withAlpha(0.8)

        // 初始小尺寸，随后渐显 / Start small then grow
        const p = points.add({
          id: d.id,
          position: Cesium.Cartesian3.fromDegrees(d.lng, d.lat, 300),
          color,
          pixelSize: size * 0.3,  // 初始小 / Start small
          outlineColor: Cesium.Color.WHITE.withAlpha(isCritical ? 0.6 : isHub ? 0.4 : 0.15),
          outlineWidth: isCritical ? 3 : isHub ? 2 : 1,
        })
        baseSize.set(d.id, size)
        streamingRef.current.rendered.add(d.id)

        // 渐入动画 / Fade in animation
        let step = 0
        const growInterval = setInterval(() => {
          step++
          if (step >= 5 || !viewer || viewer.isDestroyed()) {
            clearInterval(growInterval)
            return
          }
          p.pixelSize = size * (0.3 + 0.7 * (step / 5))
        }, 30)
      })

      // 下一批 / Next batch
      setTimeout(() => addDeviceBatch(startIdx + BATCH_SIZE), BATCH_DELAY)
    }

    // 连接线 / Add connection lines
    function addLines() {
      const isVis = (d: Device) => config.deviceFilter === 'all' || d.status === config.deviceFilter

      // 发电源 -> 最近变电站
      generators.filter(isVis).forEach((gen, idx) => {
        setTimeout(() => {
          const hubs = substations.filter(isVis)
          if (hubs.length === 0) return
          const nearest = hubs.reduce((best, ss) =>
            Math.hypot(ss.lat - gen.lat, ss.lng - gen.lng) < Math.hypot(best.lat - gen.lat, best.lng - gen.lng) ? ss : best,
          hubs[0])
          const dist = Math.hypot(nearest.lat - gen.lat, nearest.lng - gen.lng)
          if (dist > 7) return

          const load = Math.min(gen.power / 5, 1)
          const h = Math.min(42000, 16000 + dist * 4500)
          const lineColor = new Cesium.Color(0.1 + 0.7 * load, 0.85 - 0.45 * load, 1.0 - 0.5 * load, 0.72)
          lines.add({
            positions: arcPositions(gen.lng, gen.lat, nearest.lng, nearest.lat, h, 16),
            material: Cesium.Material.fromType('Color', { color: lineColor }),
            width: 1.4 + load * 1.0,
          })
        }, idx * 40)
      })

      // 变电站 -> 最近管道
      const genCount = generators.filter(isVis).length
      substations.filter(isVis).forEach((ss, idx) => {
        setTimeout(() => {
          const pls = pipelines.filter(isVis)
          if (pls.length === 0) return
          const nearest = pls.reduce((best, pl) =>
            Math.hypot(pl.lat - ss.lat, pl.lng - ss.lng) < Math.hypot(best.lat - ss.lat, best.lng - ss.lng) ? pl : best,
          pls[0])
          const dist = Math.hypot(nearest.lat - ss.lat, nearest.lng - ss.lng)
          if (dist > 6) return

          lines.add({
            positions: arcPositions(ss.lng, ss.lat, nearest.lng, nearest.lat, Math.min(30000, 12000 + dist * 3500), 14),
            material: Cesium.Material.fromType('Color', {
              color: Cesium.Color.fromCssColorString('#b38bff').withAlpha(0.58),
            }),
            width: 1.3,
          })
        }, (genCount + idx) * 40)
      })

      // 启动呼吸动画 / Start pulse animation after lines
      setTimeout(() => {
        if (pulseTimerRef.current) clearInterval(pulseTimerRef.current)
        pulseTimerRef.current = setInterval(() => {
          if (!viewer || viewer.isDestroyed()) return
          const t = Date.now() / 1000
          for (let i = 0; i < points.length; i += 1) {
            const p = points.get(i)
            const id = p.id as string
            const d = byId.get(id)
            if (!d) continue
            const base = baseSize.get(id) ?? 5 * scale
            if (d.status === 'critical') {
              const s = 1 + 0.28 * Math.abs(Math.sin(t * Math.PI * 1.1))
              p.pixelSize = base * s
            } else {
              p.pixelSize = base
            }
          }
        }, 90)
      }, visibleDevices.length * 40 + 500)
    }

    // 开始流式加载 / Start streaming
    addDeviceBatch(0)

    return () => {
      if (pulseTimerRef.current) { clearInterval(pulseTimerRef.current); pulseTimerRef.current = null }
    }
    // 只在flyInComplete变化时触发，其他配置变化不重新加载
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.flyInComplete])

  // 选中设备时飞入 — flyTo 完成后强制解锁相机，允许自由拖动
  const selectedId = useStore((s) => s.selectedDeviceId)
  useEffect(() => {
    const viewer = viewerRef.current
    if (!viewer || viewer.isDestroyed() || !selectedId) return
    const device = devices.find((d) => d.id === selectedId)
    if (!device) return

    flyToTarget(
      viewer.camera,
      device.lng, device.lat,
      80000, -50, 1.8,
      () => { viewer.scene.screenSpaceCameraController.enableInputs = true },
    )
  }, [selectedId, devices])

  return (
    <>
      <div
        ref={containerRef}
        className="w-full h-full"
        style={{ position: 'absolute', inset: 0 }}
      />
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
