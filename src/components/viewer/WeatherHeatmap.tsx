import { useEffect, useRef } from 'react'
import * as Cesium from 'cesium'
import type { WeatherGrid, Asset } from '@/lib/database.types'

interface Props {
  viewer: Cesium.Viewer | null
  flyInComplete: boolean
  weatherGrid: WeatherGrid[]
  assets: Asset[]
  visible?: boolean
  mode?: 'normal' | 'sandstorm' | 'night' | 'price-risk'
}

// 热力图覆盖的地理范围（与 schema.sql 网格一致）
const BOUNDS = { minLng: -20, maxLng: 70, minLat: 5, maxLat: 45 }

// 纹理分辨率
const TEX_SIZE = 256

// 3D 网格顶点分辨率
const GRID = 80

// 热力高度放大系数（米）
const HEIGHT_SCALE = 30000

// 平滑过渡时长（ms）
const TRANSITION_MS = 3000
const EDGE_FEATHER_PX = 58

// 顶点着色器：读取热力纹理 R 通道驱动顶点高度
const VERTEX_SHADER = `
in vec3 position3DHigh;
in vec3 position3DLow;
in vec2 st;
in float batchId;
uniform sampler2D image_0;
out vec3 v_positionEC;
in vec3 normal;
out vec3 v_normalEC;
out vec2 v_st;

void main() {
  vec4 p = czm_computePosition();
  v_normalEC = czm_normal * normal;
  v_positionEC = (czm_modelViewRelativeToEye * p).xyz;
  vec4 positionWC = czm_inverseModelView * vec4(v_positionEC, 1.0);
  v_st = st;
  vec4 color = texture(image_0, v_st);
  vec3 upDir = normalize(positionWC.xyz);
  p += vec4(color.r * upDir * ${HEIGHT_SCALE}.0, 0.0);
  gl_Position = czm_modelViewProjectionRelativeToEye * p;
}
`

/** 基于经纬度的伪随机噪声，返回 0~1 */
function spatialNoise(lng: number, lat: number): number {
  return (
    Math.sin(lng * 0.31 + lat * 0.47) * 0.40 +
    Math.sin(lng * 0.73 - lat * 0.19) * 0.30 +
    Math.sin(lng * 0.13 + lat * 0.83) * 0.20 +
    Math.cos(lng * 0.57 + lat * 0.61) * 0.10
  ) * 0.5 + 0.5
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function distanceToSegment(lng: number, lat: number, ax: number, ay: number, bx: number, by: number): number {
  const vx = bx - ax
  const vy = by - ay
  const wx = lng - ax
  const wy = lat - ay
  const c1 = vx * wx + vy * wy
  const c2 = vx * vx + vy * vy
  const t = c2 === 0 ? 0 : Math.max(0, Math.min(1, c1 / c2))
  return Math.hypot(lng - (ax + vx * t), lat - (ay + vy * t))
}

function sandstormMask(lng: number, lat: number): number {
  const corridor = distanceToSegment(lng, lat, -16, 29, 58, 25)
  const leadingEdge = distanceToSegment(lng, lat, -4, 21, 42, 18)
  const band = 1 - smoothstep(5.5, 13.5, Math.min(corridor, leadingEdge * 1.2))
  const broken = 0.58 + spatialNoise(lng * 1.4, lat * 1.6) * 0.42
  return Math.max(0, Math.min(1, band * broken))
}

function pricePatchMask(lng: number, lat: number): number {
  const corridors = [
    distanceToSegment(lng, lat, -8, 32, 16, 30),
    distanceToSegment(lng, lat, 21, 34, 47, 27),
    distanceToSegment(lng, lat, 35, 26, 58, 24),
  ]
  const local = 1 - smoothstep(2.6, 7.5, Math.min(...corridors))
  const patch = spatialNoise(lng * 2.1 + 8, lat * 2.4 - 4)
  return Math.max(0, Math.min(1, local * smoothstep(0.38, 0.78, patch)))
}

/** 热力值 t(0~1) → RGB 色带：暗青→青→绿→黄→橙红
 *  低值起步亮度足够，避免融入黑色背景；高值更亮更饱和 */
function heatRGB(t: number, isSandstorm: boolean, mode: NonNullable<Props['mode']>): [number, number, number] {
  if (isSandstorm) {
    return [Math.round(200 + t * 55), Math.round(80 + t * 60), 10]
  }
  if (mode === 'price-risk') {
    if (t < 0.45) return [255, Math.round(130 + t * 80), 30]
    if (t < 0.75) return [255, Math.round(95 + t * 70), 25]
    return [255, Math.round(50 + t * 55), 45]
  }
  if (mode === 'night') {
    if (t < 0.45) return [50, Math.round(85 + t * 90), Math.round(170 + t * 75)]
    return [Math.round(60 + t * 70), Math.round(130 + t * 80), 255]
  }
  if (t < 0.20) {
    const u = t / 0.20
    // 暗青起步，最低值也有 30/80/120，黑底上明显可见
    return [30, Math.round(80 + u * 70), Math.round(120 + u * 100)]
  }
  if (t < 0.40) {
    const u = (t - 0.20) / 0.20
    return [30, Math.round(150 + u * 80), Math.round(220 + u * 35)]
  }
  if (t < 0.60) {
    const u = (t - 0.40) / 0.20
    return [
      Math.round(30 + u * 100),
      Math.round(230 + u * 25),
      Math.round(255 - u * 120),
    ]
  }
  if (t < 0.80) {
    const u = (t - 0.60) / 0.20
    return [
      Math.round(130 + u * 125),
      255,
      Math.round(135 - u * 135),
    ]
  }
  const u = (t - 0.80) / 0.20
  return [255, Math.round(255 - u * 140), 0]
}

/** 计算 cell 附近电站的平均利用率，用于修正 irradiance */
function estimateIrradianceFromAssets(cell: WeatherGrid, assets: Asset[]): number {
  const nearby = assets.filter(
    (a) => Math.abs(a.lng - cell.lng) < 6 && Math.abs(a.lat - cell.lat) < 5
  )
  if (nearby.length === 0) return cell.irradiance

  const avgUtil =
    nearby.reduce((sum, a) => sum + (a.base_capacity > 0 ? a.current_power / a.base_capacity : 0), 0) /
    nearby.length

  // 利用率高 → 光照强（ warm ），利用率低 → 光照弱（ cold ）
  // 原始 irradiance 作为基准，按平均利用率缩放：util=0 时保留 30% 底光，util=1 时封顶 1.0
  return cell.irradiance * (0.30 + 0.70 * Math.min(1, avgUtil))
}

function estimatePriceRisk(cell: WeatherGrid, assets: Asset[]): number {
  const nearby = assets.filter(
    (a) => Math.abs(a.lng - cell.lng) < 7 && Math.abs(a.lat - cell.lat) < 6
  )
  if (nearby.length === 0) return 0

  const risk =
    nearby.reduce((sum, asset) => {
      const util = asset.base_capacity > 0 ? asset.current_power / asset.base_capacity : 0
      const scarcity = Math.max(0, 1 - util)
      const priceStress = Math.max(0, (asset.unit_price - 0.12) / 0.22)
      const statusStress = asset.status === 'critical' ? 0.35 : asset.status === 'warning' ? 0.18 : 0
      return sum + Math.min(1, scarcity * 0.62 + priceStress * 0.48 + statusStress)
    }, 0) / nearby.length

  return Math.max(0, Math.min(1, risk))
}

function estimateAssetInfluence(cell: WeatherGrid, assets: Asset[]): number {
  if (assets.length === 0) return 1

  let influence = 0
  for (const asset of assets) {
    const dx = (asset.lng - cell.lng) / 7
    const dy = (asset.lat - cell.lat) / 4.8
    const dist2 = dx * dx + dy * dy
    influence = Math.max(influence, Math.exp(-dist2))
  }

  return Math.max(0, Math.min(1, influence))
}

/**
 * 将 weatherGrid 渲染到离屏 Canvas，返回像素 ImageData（RGBA Uint8ClampedArray）
 * 不转 DataURL，避免重复编解码
 */
function buildHeatmapPixels(
  weatherGrid: WeatherGrid[],
  assets: Asset[],
  mode: NonNullable<Props['mode']>,
): Uint8ClampedArray {
  const canvas = document.createElement('canvas')
  canvas.width  = TEX_SIZE
  canvas.height = TEX_SIZE
  const ctx = canvas.getContext('2d')!
  ctx.clearRect(0, 0, TEX_SIZE, TEX_SIZE)

  const lngSpan = BOUNDS.maxLng - BOUNDS.minLng
  const latSpan = BOUNDS.maxLat - BOUNDS.minLat

  ctx.globalCompositeOperation = 'lighter'

  for (const cell of weatherGrid) {
    const noise = spatialNoise(cell.lng, cell.lat)
    const riskValue = mode === 'price-risk' ? estimatePriceRisk(cell, assets) : 0
    const adjustedIrr = estimateIrradianceFromAssets(cell, assets)
    const assetInfluence = estimateAssetInfluence(cell, assets)
    const scenarioMask = cell.is_sandstorm
      ? sandstormMask(cell.lng, cell.lat)
      : mode === 'price-risk'
        ? pricePatchMask(cell.lng, cell.lat)
        : 1
    const raw = mode === 'price-risk'
      ? riskValue
      : adjustedIrr / 1000
    const scenarioBoost = mode === 'sandstorm' ? 1.20 : mode === 'night' ? 0.90 : 1
    const influence = cell.is_sandstorm ? Math.max(assetInfluence, 0.62) : assetInfluence
    const val = Math.max(0, Math.min(1, raw * (0.60 + noise * 0.30) * scenarioBoost * (0.25 + influence * 0.75) * scenarioMask))
    if (
      scenarioMask < (cell.is_sandstorm ? 0.18 : mode === 'price-risk' ? 0.26 : 0.01) ||
      influence < (mode === 'price-risk' ? 0.26 : 0.18) ||
      val < (mode === 'price-risk' ? 0.28 : 0.08)
    ) continue

    const px     = ((cell.lng - BOUNDS.minLng) / lngSpan) * TEX_SIZE
    const py     = (1 - (cell.lat - BOUNDS.minLat) / latSpan) * TEX_SIZE
    const radius = TEX_SIZE * (
      cell.is_sandstorm ? 0.12 :
      mode === 'price-risk' ? 0.075 :
      mode === 'night' ? 0.085 :
      0.095
    )
    const alphaBase  = cell.is_sandstorm ? 0.60 : mode === 'price-risk' ? 0.44 : mode === 'night' ? 0.36 : 0.40
    const alpha = alphaBase * Math.min(1, 0.20 + influence * 0.80) * Math.max(0.42, scenarioMask)
    const [r, g, b] = heatRGB(val, cell.is_sandstorm, mode)

    const grad = ctx.createRadialGradient(px, py, 0, px, py, radius)
    grad.addColorStop(0,   `rgba(${r},${g},${b},${alpha})`)
    grad.addColorStop(0.5, `rgba(${r},${g},${b},${(alpha * 0.5).toFixed(2)})`)
    grad.addColorStop(1,   'rgba(0,0,0,0)')

    ctx.globalAlpha = 1
    ctx.fillStyle   = grad
    ctx.beginPath()
    ctx.arc(px, py, radius, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.globalCompositeOperation = 'source-over'
  const pixels = ctx.getImageData(0, 0, TEX_SIZE, TEX_SIZE).data
  for (let y = 0; y < TEX_SIZE; y++) {
    for (let x = 0; x < TEX_SIZE; x++) {
      const edgeDist = Math.min(x, y, TEX_SIZE - 1 - x, TEX_SIZE - 1 - y)
      const edgeT = Math.max(0, Math.min(1, edgeDist / EDGE_FEATHER_PX))
      const feather = edgeT * edgeT * (3 - 2 * edgeT)
      const idx = (y * TEX_SIZE + x) * 4
      pixels[idx] = Math.round(pixels[idx] * feather)
      pixels[idx + 1] = Math.round(pixels[idx + 1] * feather)
      pixels[idx + 2] = Math.round(pixels[idx + 2] * feather)
      pixels[idx + 3] = Math.round(pixels[idx + 3] * feather)
    }
  }
  return pixels
}

/** 把像素数组转为 DataURL（用于更新 material uniform） */
function pixelsToDataURL(pixels: Uint8ClampedArray): string {
  const canvas = document.createElement('canvas')
  canvas.width  = TEX_SIZE
  canvas.height = TEX_SIZE
  const ctx  = canvas.getContext('2d')!
  const imgd = ctx.createImageData(TEX_SIZE, TEX_SIZE)
  imgd.data.set(pixels)
  ctx.putImageData(imgd, 0, 0)
  return canvas.toDataURL()
}

/** 生成覆盖 BOUNDS 的三角网格 Geometry，高度先置 0 由着色器抬升 */
function buildHeatmapGeometry(): Cesium.Geometry {
  const { minLng, maxLng, minLat, maxLat } = BOUNDS
  const lngStep = (maxLng - minLng) / (GRID - 1)
  const latStep = (maxLat - minLat) / (GRID - 1)

  const positions: number[] = []
  const st: number[]        = []
  const indices: number[]   = []

  for (let i = 0; i < GRID; i++) {
    const lng = minLng + i * lngStep
    for (let j = 0; j < GRID; j++) {
      const lat = minLat + j * latStep
      const c = Cesium.Cartesian3.fromDegrees(lng, lat, 0)
      positions.push(c.x, c.y, c.z)
      st.push(i / (GRID - 1), j / (GRID - 1))

      if (i < GRID - 1 && j < GRID - 1) {
        const a  = i * GRID + j
        const b  = a + 1
        const c2 = (i + 1) * GRID + j
        const d  = c2 + 1
        indices.push(a, b, c2, b, d, c2)
      }
    }
  }

  return new Cesium.Geometry({
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-expect-error
    attributes: new Cesium.GeometryAttributes({
      position: new Cesium.GeometryAttribute({
        componentDatatype: Cesium.ComponentDatatype.DOUBLE,
        componentsPerAttribute: 3,
        values: new Float64Array(positions),
      }),
      st: new Cesium.GeometryAttribute({
        componentDatatype: Cesium.ComponentDatatype.FLOAT,
        componentsPerAttribute: 2,
        values: new Float32Array(st),
      }),
    }),
    indices: new Uint32Array(indices),
    primitiveType: Cesium.PrimitiveType.TRIANGLES,
    boundingSphere: Cesium.BoundingSphere.fromVertices(positions),
  })
}

export default function WeatherHeatmap({
  viewer,
  flyInComplete,
  weatherGrid,
  assets,
  visible = true,
  mode = 'normal',
}: Props) {
  const primitiveRef   = useRef<Cesium.Primitive | null>(null)
  const materialRef    = useRef<Cesium.Material | null>(null)
  // 当前显示的像素（用于插值起点）
  const currentPixels  = useRef<Uint8ClampedArray | null>(null)
  // 目标像素（最新 grid 生成）
  const targetPixels   = useRef<Uint8ClampedArray | null>(null)
  // 插值动画句柄
  const rafRef         = useRef<number | null>(null)
  // 插值起始时间
  const transStartRef  = useRef<number>(0)
  // 混合用临时数组（避免每帧 new）
  const blendBuf       = useRef<Uint8ClampedArray>(new Uint8ClampedArray(TEX_SIZE * TEX_SIZE * 4))

  // 启动平滑插值动画（被打断时以当前 blend 状态续传，避免心跳跳回）
  const startTransition = () => {
    // 如果正在动画中，把当前 blendBuf 存为起点，然后继续向新 target 过渡
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
      if (targetPixels.current) {
        currentPixels.current = new Uint8ClampedArray(blendBuf.current)
      }
    }
    transStartRef.current = performance.now()

    const tick = (now: number) => {
      if (!materialRef.current || !targetPixels.current) return
      const t = Math.min(1, (now - transStartRef.current) / TRANSITION_MS)
      // smoothstep：开始和结束都很柔和，没有冲刺感
      const ease = t * t * (3 - 2 * t)

      const src = currentPixels.current
      const dst = targetPixels.current
      const buf = blendBuf.current
      const len = buf.length

      if (src) {
        for (let i = 0; i < len; i++) {
          buf[i] = Math.round(src[i] + (dst[i] - src[i]) * ease)
        }
      } else {
        buf.set(dst)
      }

      // 更新 material 纹理（直接替换 DataURL）
      materialRef.current.uniforms.image = pixelsToDataURL(buf)

      if (t < 1) {
        rafRef.current = requestAnimationFrame(tick)
      } else {
        // 动画结束，把 target 存为 current
        currentPixels.current = new Uint8ClampedArray(dst)
        rafRef.current = null
      }
    }

    rafRef.current = requestAnimationFrame(tick)
  }

  // 初始化 Primitive：visible=false 时不创建，节省性能
  useEffect(() => {
    if (!visible || !viewer || viewer.isDestroyed() || !flyInComplete) return

    const mat = new Cesium.Material({
      fabric: { type: 'Image', uniforms: { image: '' } },
    })
    materialRef.current = mat

    const prim = new Cesium.Primitive({
      geometryInstances: new Cesium.GeometryInstance({ geometry: buildHeatmapGeometry() }),
      appearance: new Cesium.MaterialAppearance({
        material: mat,
        vertexShaderSource: VERTEX_SHADER,
        translucent: true,
        flat: true,
      }),
      asynchronous: false,
    })

    viewer.scene.primitives.add(prim)
    primitiveRef.current = prim

    // 切到可见且有数据时，立即渲染当前帧
    if (weatherGrid.length > 0) {
      const pixels = buildHeatmapPixels(weatherGrid, assets, mode)
      currentPixels.current = pixels
      targetPixels.current = pixels
      mat.uniforms.image = pixelsToDataURL(pixels)
    }

    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      try {
        if (primitiveRef.current && !viewer.isDestroyed()) {
          viewer.scene.primitives.remove(primitiveRef.current)
        }
      } catch { /* ignore */ }
      primitiveRef.current = null
      materialRef.current  = null
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewer, flyInComplete, visible])

  // 数据变化时：visible=false 或 primitive 未创建则不启动动画
  useEffect(() => {
    if (!visible || !flyInComplete || weatherGrid.length === 0 || !primitiveRef.current) return
    targetPixels.current = buildHeatmapPixels(weatherGrid, assets, mode)
    startTransition()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weatherGrid, assets, flyInComplete, visible, mode])

  // 显隐控制（primitive 已存在时）
  useEffect(() => {
    if (primitiveRef.current) primitiveRef.current.show = visible
  }, [visible])

  return null
}
