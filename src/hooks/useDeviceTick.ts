import { useEffect, useRef } from 'react'
import { useStore } from '@/store/useStore'
import { tickDevices } from '@/core/mockDevices'

const ALERT_COOLDOWN_MS = 30_000

/** 每 2 秒随机游走设备数据，并在状态变化时推送告警 */
export function useDeviceTick() {
  const setDevices = useStore((s) => s.setDevices)
  const pushAlert = useStore((s) => s.pushAlert)
  const getDevices = () => useStore.getState().devices
  const cooldowns = useRef<Map<string, number>>(new Map())
  const tickCursor = useRef(0)

  useEffect(() => {
    const interval = setInterval(() => {
      const current = getDevices()
      if (current.length === 0) return
      // 飞入完成前跳过 tick，避免加载期间主线程阻塞
      if (!useStore.getState().flyInComplete) return
      // 点位流式加载期间暂停设备 tick，避免和加载竞争主线程
      if (useStore.getState().isPointStreaming) return

      const total = current.length
      // 大数据量分片更新：每轮只更新一小部分，避免 5 万全量重建造成卡死
      const chunkSize = total >= 50000 ? 2000 : total >= 10000 ? 1500 : total

      const start = tickCursor.current
      const end = Math.min(total, start + chunkSize)
      const slice = current.slice(start, end)
      const tickedSlice = tickDevices(slice)

      let updated = current
      if (slice.length === total) {
        updated = tickedSlice
      } else {
        updated = current.slice()
        for (let i = 0; i < tickedSlice.length; i++) {
          updated[start + i] = tickedSlice[i]
        }
      }

      tickCursor.current = end >= total ? 0 : end

      // 一次性提交，避免 updateDevice * N 的 O(n^2) 开销
      setDevices(updated)

      // Transmission Network is a visual support layer; avoid flooding the demo alert rail.
      if (total > 100) return

      updated.forEach((d) => {
        const now = Date.now()
        const cooldownUntil = cooldowns.current.get(d.id) ?? 0

        if (d.status === 'critical' && now > cooldownUntil) {
          pushAlert({
            id: crypto.randomUUID(),
            deviceId: d.id,
            deviceName: d.name,
            severity: 'critical',
            message: `Critical fault detected. Temp: ${d.temperature.toFixed(1)}°C`,
            timestamp: now,
          })
          cooldowns.current.set(d.id, now + ALERT_COOLDOWN_MS)
        } else if (d.status === 'warning' && now > cooldownUntil) {
          pushAlert({
            id: crypto.randomUUID(),
            deviceId: d.id,
            deviceName: d.name,
            severity: 'warning',
            message: `Performance degraded. Power: ${d.power.toFixed(2)} MW`,
            timestamp: now,
          })
          cooldowns.current.set(d.id, now + ALERT_COOLDOWN_MS)
        }
      })
    }, 2000)

    return () => clearInterval(interval)
  }, [setDevices, pushAlert])
}
