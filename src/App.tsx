import { useEffect, useState } from 'react'
import CesiumViewer from '@/components/viewer/CesiumViewer'
import AlertPanel from '@/components/panels/AlertPanel'
import DevicePanel from '@/components/panels/DevicePanel'
import Header from '@/components/ui/Header'
import ControlPanel, { type SceneConfig } from '@/components/panels/ControlPanel'
import { useStore } from '@/store/useStore'
import { generateDevices } from '@/core/mockDevices'
import { useDeviceTick } from '@/hooks/useDeviceTick'

const ION_TOKEN = import.meta.env.VITE_CESIUM_ION_TOKEN ?? ''

const DEFAULT_CONFIG: SceneConfig = {
  labels:         true,           // 默认显示地名标签
  deviceFilter:   'all',
  pointSize:      1.0,
  centerLat:      30,
  centerLng:      45,
  height:         900000,
  pitch:          -45,
  cameraAction:   'none',
  theme:          'minimal-tech',  // 默认极简科技主题
  earthReady:     false,          // 地球就绪（由CesiumViewer设置）
  flyInComplete:  false,          // 飞入完成（由CesiumViewer设置）
}

export default function App() {
  const setDevices = useStore((s) => s.setDevices)
  const [config, setConfig] = useState<SceneConfig>(DEFAULT_CONFIG)

  useEffect(() => {
    setDevices(generateDevices())
  }, [setDevices])

  useDeviceTick()

  function handleConfigChange(patch: Partial<SceneConfig>) {
    setConfig((prev) => ({ ...prev, ...patch }))
  }

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <CesiumViewer ionToken={ION_TOKEN} config={config} onConfigChange={handleConfigChange} />
      <Header />
      <ControlPanel config={config} onChange={handleConfigChange} />
      <AlertPanel />
      <DevicePanel />
    </div>
  )
}
