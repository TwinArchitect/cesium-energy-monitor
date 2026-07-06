import express from 'express'
import cors from 'cors'
import { calculateForTime, calculateDayPreview } from './simulator.js'

const app  = express()
const PORT = 3100

app.use(cors())
app.use(express.json())

// ── 核心计算接口：给定时间 + 天气类型，返回全量数据 ──
app.post('/api/calculate', async (req, res) => {
  const { timestamp, weatherType = 'auto' } = req.body
  if (!timestamp) {
    return res.status(400).json({ error: 'timestamp is required (ISO string)' })
  }
  try {
    const result = await calculateForTime(timestamp, weatherType)
    res.json(result)
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ── 24h 预览序列（每 30 分钟一帧）──
app.post('/api/day-preview', async (req, res) => {
  const { startTimestamp } = req.body
  if (!startTimestamp) {
    return res.status(400).json({ error: 'startTimestamp is required' })
  }
  try {
    const frames = await calculateDayPreview(startTimestamp)
    res.json({ frames })
  } catch (err) {
    res.status(500).json({ error: err.message })
  }
})

// ── 健康检查 ───────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() })
})

app.listen(PORT, () => {
  console.log(`GGE Data Server running on http://localhost:${PORT}`)
})
