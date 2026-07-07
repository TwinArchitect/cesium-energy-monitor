import * as Cesium from 'cesium'
import type { Device } from '@/types'

/**
 * GpuPointPrimitive
 * -----------------
 * 基于 PointPrimitiveCollection 的 GPU 批渲染封装。
 * Cesium 内部将整个 Collection 合并为 1 个 draw call，性能稳定。
 * 使用预计算 Cesium.Color 常量，零 GC 压力。
 */

// 预计算颜色常量，零 GC 压力
const C_CRITICAL = Cesium.Color.fromCssColorString('#ff3366')
const C_WARNING  = Cesium.Color.fromCssColorString('#ffaa00')
const C_OFFLINE  = Cesium.Color.fromCssColorString('#44516a').withAlpha(0.5)
const C_WIND     = Cesium.Color.fromCssColorString('#00e5ff').withAlpha(0.9)
const C_SOLAR    = Cesium.Color.fromCssColorString('#ffe066').withAlpha(0.9)
const C_HUB      = Cesium.Color.fromCssColorString('#00aaff')
const C_PIPELINE = Cesium.Color.fromCssColorString('#ff9500').withAlpha(0.85)
const C_TRANSP   = Cesium.Color.TRANSPARENT

function getColor(d: Device): Cesium.Color {
  if (d.status === 'offline')          return C_OFFLINE
  if (d.status === 'critical')         return C_CRITICAL
  if (d.type   === 'substation')       return C_HUB
  if (d.type   === 'wind_turbine')     return C_WIND
  if (d.type   === 'solar_panel')      return C_SOLAR
  if (d.status === 'warning')          return C_WARNING
  return C_PIPELINE
}

function getSize(d: Device, scale: number): number {
  if (typeof d.clusterCount === 'number' && d.clusterCount > 1) {
    const mapped = 8 + Math.log2(d.clusterCount + 1) * 2.6
    return Math.min(28, Math.max(8, mapped)) * scale
  }
  if (d.status === 'critical') return 8.5 * scale
  if (d.type   === 'substation') return 7.5 * scale
  if (d.status === 'warning')  return 5.5 * scale
  return 3.6 * scale
}

export class GpuPointPrimitive {
  private collection: Cesium.PointPrimitiveCollection | null = null
  private scene: Cesium.Scene
  private pointById = new Map<string, Cesium.PointPrimitive>()
  private baseSizeById = new Map<string, number>()
  private hoveredId: string | null = null

  constructor(scene: Cesium.Scene) {
    this.scene = scene
  }

  private ensureCollection() {
    if (this.collection) return this.collection
    this.collection = new Cesium.PointPrimitiveCollection()
    this.scene.primitives.add(this.collection)
    return this.collection
  }

  reset() {
    const col = this.ensureCollection()
    col.removeAll()
    this.pointById.clear()
    this.baseSizeById.clear()
    this.hoveredId = null
  }

  /** 分批追加点位（用于流式加载） */
  addBatch(devices: Device[], scale: number) {
    if (devices.length === 0) return
    this.addRange(devices, 0, devices.length, scale)
  }

  /** 区间追加点位：避免外部 slice 造成大数组复制 */
  addRange(devices: Device[], start: number, end: number, scale: number) {
    if (start >= end) return
    const col = this.ensureCollection()

    for (let i = start; i < end; i++) {
      const d = devices[i]
      const baseSize = getSize(d, scale)
      col.add({
        id: d.id,
        position: Cesium.Cartesian3.fromDegrees(d.lng, d.lat, 300),
        color: getColor(d),
        pixelSize: baseSize,
        outlineColor: C_TRANSP,
        outlineWidth: 0,
        disableDepthTestDistance: Number.POSITIVE_INFINITY,
      })
      const p = col.get(col.length - 1)
      this.pointById.set(d.id, p)
      this.baseSizeById.set(d.id, baseSize)
    }
  }

  setHover(id: string | null) {
    if (this.hoveredId === id) return

    if (this.hoveredId) {
      const prev = this.pointById.get(this.hoveredId)
      const prevSize = this.baseSizeById.get(this.hoveredId)
      if (prev && prevSize != null) {
        prev.pixelSize = prevSize
        prev.outlineWidth = 0
        prev.outlineColor = C_TRANSP
      }
    }

    this.hoveredId = id

    if (!id) return
    const p = this.pointById.get(id)
    const baseSize = this.baseSizeById.get(id)
    if (!p || baseSize == null) return

    p.pixelSize = baseSize * 1.55
    p.outlineWidth = 2
    p.outlineColor = Cesium.Color.WHITE.withAlpha(0.9)
  }

  destroy() {
    if (this.collection && !this.collection.isDestroyed()) {
      this.scene.primitives.remove(this.collection)
      this.collection.destroy()
    }
    this.collection = null
    this.pointById.clear()
    this.baseSizeById.clear()
    this.hoveredId = null
  }
}
