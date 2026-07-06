/**
 * 数据 Ticker - 模拟实时遥测数据游走
 * 每 2s 对每个电站做小幅功率/电价游走，并广播给 SSE 客户端
 */

import { STATIONS } from './data/stations.js'

const STATUS_LIST = ['full', 'high', 'low', 'offline']
/** 状态转移概率（维持原状态为主，偶发跳变） */
const TRANSITION = {
  full:    { full: 0.92, high: 0.07, low: 0.01, offline: 0.00 },
  high:    { full: 0.08, high: 0.82, low: 0.09, offline: 0.01 },
  low:     { full: 0.02, high: 0.10, low: 0.83, offline: 0.05 },
  offline: { full: 0.00, high: 0.03, low: 0.07, offline: 0.90 },
}

function rand(min, max) { return Math.random() * (max - min) + min }

function nextStatus(current) {
  const prob = TRANSITION[current]
  const roll = Math.random()
  let cumsum = 0
  for (const [s, p] of Object.entries(prob)) {
    cumsum += p
    if (roll < cumsum) return s
  }
  return current
}

/** 对数归一化：将 power_mw 映射到 [minPx, maxPx] 的像素高度 */
export function logNormalize(value, minVal, maxVal, minPx, maxPx) {
  if (value <= 0) return minPx
  const logV   = Math.log10(Math.max(value, 1))
  const logMin = Math.log10(Math.max(minVal, 1))
  const logMax = Math.log10(Math.max(maxVal, 1))
  const t = (logV - logMin) / (logMax - logMin)
  return minPx + Math.min(1, Math.max(0, t)) * (maxPx - minPx)
}

/** 电价对数归一化：映射到柱子半径 */
export function logNormalizePrice(price, minPx = 4, maxPx = 20) {
  const logV   = Math.log10(price * 100)
  const logMin = Math.log10(0.01 * 100)   // $0.01 -> log10(1)=0
  const logMax = Math.log10(1.00 * 100)   // $1.00 -> log10(100)=2
  const t = (logV - logMin) / (logMax - logMin)
  return minPx + Math.min(1, Math.max(0, t)) * (maxPx - minPx)
}

const MIN_POWER = 1
const MAX_POWER = 2100

/** 运行中的电站列表（内存状态） */
export const state = STATIONS.map((s) => ({ ...s }))

const sseClients = new Set()

export function addSseClient(res) { sseClients.add(res) }
export function removeSseClient(res) { sseClients.delete(res) }

function broadcast(data) {
  const payload = `data: ${JSON.stringify(data)}\n\n`
  for (const res of sseClients) {
    try { res.write(payload) } catch { sseClients.delete(res) }
  }
}

/** 每 2s 产生一次 tick，随机选 5-15 个电站做游走 */
export function startTicker() {
  setInterval(() => {
    const updated = []
    const sampleSize = Math.floor(rand(5, 15))
    const indices = new Set()
    while (indices.size < sampleSize) {
      indices.add(Math.floor(Math.random() * state.length))
    }

    for (const idx of indices) {
      const s = state[idx]
      if (s.status === 'offline') {
        // offline 有小概率恢复
        const newStatus = nextStatus(s.status)
        if (newStatus !== 'offline') {
          s.status = newStatus
          s.power_mw = parseFloat((s.capacity_mw * rand(0.20, 0.50)).toFixed(1))
        }
      } else {
        s.status = nextStatus(s.status)
        const utilMap = { full: [0.85, 0.98], high: [0.60, 0.85], low: [0.15, 0.55], offline: [0, 0] }
        const [lo, hi] = utilMap[s.status]
        s.power_mw = parseFloat((s.capacity_mw * rand(lo, hi)).toFixed(1))
        // 电价小幅游走 ±2%
        s.price_usd_kwh = parseFloat(
          Math.max(0.01, s.price_usd_kwh * (1 + rand(-0.02, 0.02))).toFixed(4)
        )
      }
      s.updatedAt = Date.now()

      // 计算归一化视觉字段（柱高 + 柱半径）
      s.visual = {
        barHeight: logNormalize(s.power_mw, MIN_POWER, MAX_POWER, 8, 120),
        barRadius: logNormalizePrice(s.price_usd_kwh),
      }

      updated.push({ id: s.id, status: s.status, power_mw: s.power_mw, price_usd_kwh: s.price_usd_kwh, visual: s.visual, updatedAt: s.updatedAt })
    }

    broadcast({ type: 'tick', updated })
  }, 10000)
}
