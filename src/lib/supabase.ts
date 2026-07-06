/**
 * Supabase 客户端配置
 * 用于前端 Realtime 订阅
 */

import { createClient } from '@supabase/supabase-js'
import type { Database } from './database.types'

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || ''
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY || ''

export const isSupabaseConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY)

if (!isSupabaseConfigured) {
  console.warn('Supabase credentials not found. Running with front-end simulated data.')
}

export const supabase = isSupabaseConfigured
  ? createClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    realtime: {
      params: {
        eventsPerSecond: 10,
      },
    },
  })
  : null

export default supabase
