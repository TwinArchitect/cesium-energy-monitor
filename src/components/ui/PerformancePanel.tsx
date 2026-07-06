import { useEffect, useState } from 'react'
import { useStore } from '@/store/useStore'

interface PerfStats {
  fps: number
  memory: number
  drawCalls: number
  triangles: number
  pointCount: number
  loadedTime: number
}

export function PerformancePanel() {
  const [stats, setStats] = useState<PerfStats>({
    fps: 60,
    memory: 0,
    drawCalls: 0,
    triangles: 0,
    pointCount: 0,
    loadedTime: 0,
  })
  const [isExpanded, setIsExpanded] = useState(false)
  const devices = useStore((s) => s.devices)

  useEffect(() => {
    let frameCount = 0
    let lastTime = performance.now()
    let animationId: number

    const measure = () => {
      const now = performance.now()
      frameCount++

      if (now - lastTime >= 1000) {
        // @ts-ignore - Cesium internal stats
        const scene = window.cesiumViewer?.scene
        const context = scene?.context
        const stats2 = context?.stats

        setStats({
          fps: Math.round((frameCount * 1000) / (now - lastTime)),
          memory: Math.round((performance as any).memory?.usedJSHeapSize / 1024 / 1024) || 0,
          drawCalls: stats2?.numberOfDrawCommands || 0,
          triangles: stats2?.numberOfTriangles || 0,
          pointCount: devices.length,
          loadedTime: Math.round(performance.now() / 1000),
        })

        frameCount = 0
        lastTime = now
      }

      animationId = requestAnimationFrame(measure)
    }

    animationId = requestAnimationFrame(measure)
    return () => cancelAnimationFrame(animationId)
  }, [devices.length])

  const fpsColor = stats.fps >= 55 ? '#00ff88' : stats.fps >= 30 ? '#ffaa00' : '#ff3366'

  return (
    <div
      style={{
        position: 'fixed',
        top: '20px',
        left: '16px',
        backgroundColor: 'rgba(0, 0, 0, 0.85)',
        border: '1px solid rgba(0, 229, 255, 0.3)',
        borderRadius: '8px',
        padding: isExpanded ? '12px' : '8px 12px',
        fontFamily: 'monospace',
        fontSize: '12px',
        color: '#fff',
        zIndex: 100,
        minWidth: '160px',
        cursor: 'pointer',
        backdropFilter: 'blur(4px)',
      }}
      onClick={() => setIsExpanded(!isExpanded)}
    >
      {/* 精简模式 - 只显示 FPS */}
      {!isExpanded && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span style={{ color: '#00e5ff' }}>▸</span>
          <span style={{ color: fpsColor, fontWeight: 'bold', fontSize: '14px' }}>
            {stats.fps} FPS
          </span>
          <span style={{ color: 'rgba(255,255,255,0.5)' }}>
            ({stats.pointCount.toLocaleString()} pts)
          </span>
        </div>
      )}

      {/* 展开模式 - 显示完整性能指标 */}
      {isExpanded && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              borderBottom: '1px solid rgba(255,255,255,0.1)',
              paddingBottom: '6px',
              marginBottom: '4px',
            }}
          >
            <span style={{ color: '#00e5ff', fontWeight: 'bold' }}>Performance</span>
            <span style={{ color: 'rgba(255,255,255,0.5)' }}>▼</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'rgba(255,255,255,0.7)' }}>FPS:</span>
            <span style={{ color: fpsColor, fontWeight: 'bold' }}>{stats.fps}</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'rgba(255,255,255,0.7)' }}>Points:</span>
            <span style={{ color: '#00e5ff' }}>{stats.pointCount.toLocaleString()}</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'rgba(255,255,255,0.7)' }}>Draw Calls:</span>
            <span style={{ color: '#fff' }}>{stats.drawCalls}</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'rgba(255,255,255,0.7)' }}>Triangles:</span>
            <span style={{ color: '#fff' }}>
              {(stats.triangles / 1000).toFixed(1)}k
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
            <span style={{ color: 'rgba(255,255,255,0.7)' }}>Memory:</span>
            <span style={{ color: stats.memory > 500 ? '#ffaa00' : '#fff' }}>
              {stats.memory} MB
            </span>
          </div>

          <div
            style={{
              marginTop: '6px',
              paddingTop: '6px',
              borderTop: '1px solid rgba(255,255,255,0.1)',
              fontSize: '10px',
              color: 'rgba(255,255,255,0.4)',
              textAlign: 'center',
            }}
          >
            Optimized for 50k+ points
          </div>
        </div>
      )}
    </div>
  )
}
