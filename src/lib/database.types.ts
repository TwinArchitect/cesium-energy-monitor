/**
 * Supabase 数据库类型定义
 * 由 schema.sql 自动生成
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      assets: {
        Row: {
          id: string
          name: string
          lng: number
          lat: number
          base_capacity: number
          current_power: number
          unit_price: number
          status: 'active' | 'warning' | 'critical' | 'offline'
          asset_type: 'solar' | 'wind' | 'thermal'
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          lng: number
          lat: number
          base_capacity: number
          current_power?: number
          unit_price?: number
          status?: 'active' | 'warning' | 'critical' | 'offline'
          asset_type?: 'solar' | 'wind' | 'thermal'
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          name?: string
          lng?: number
          lat?: number
          base_capacity?: number
          current_power?: number
          unit_price?: number
          status?: 'active' | 'warning' | 'critical' | 'offline'
          asset_type?: 'solar' | 'wind' | 'thermal'
          created_at?: string
          updated_at?: string
        }
      }
      weather_grid: {
        Row: {
          id: number
          grid_x: number
          grid_y: number
          lng: number
          lat: number
          irradiance: number
          is_sandstorm: boolean
          wind_speed: number
          temperature: number
          updated_at: string
        }
        Insert: {
          id?: number
          grid_x: number
          grid_y: number
          lng: number
          lat: number
          irradiance?: number
          is_sandstorm?: boolean
          wind_speed?: number
          temperature?: number
          updated_at?: string
        }
        Update: {
          id?: number
          grid_x?: number
          grid_y?: number
          lng?: number
          lat?: number
          irradiance?: number
          is_sandstorm?: boolean
          wind_speed?: number
          temperature?: number
          updated_at?: string
        }
      }
      simulator_state: {
        Row: {
          id: number
          storm_center_lng: number
          storm_center_lat: number
          storm_radius: number
          storm_speed: number
          storm_direction: number
          scenario_mode: string
          is_running: boolean
          tick_interval_ms: number
          updated_at: string
        }
        Insert: {
          id?: number
          storm_center_lng?: number
          storm_center_lat?: number
          storm_radius?: number
          storm_speed?: number
          storm_direction?: number
          scenario_mode?: string
          is_running?: boolean
          tick_interval_ms?: number
          updated_at?: string
        }
        Update: {
          id?: number
          storm_center_lng?: number
          storm_center_lat?: number
          storm_radius?: number
          storm_speed?: number
          storm_direction?: number
          scenario_mode?: string
          is_running?: boolean
          tick_interval_ms?: number
          updated_at?: string
        }
      }
      metrics: {
        Row: {
          id: string
          asset_id: string
          timestamp: string
          expected_power: number
          actual_power: number
          power_loss: number
          revenue_loss: number
          weather_impact_factor: number
          live_revenue: number
        }
        Insert: {
          id?: string
          asset_id: string
          timestamp?: string
          expected_power?: number
          actual_power?: number
          power_loss?: number
          revenue_loss?: number
          weather_impact_factor?: number
          live_revenue?: number
        }
        Update: {
          id?: string
          asset_id?: string
          timestamp?: string
          expected_power?: number
          actual_power?: number
          power_loss?: number
          revenue_loss?: number
          weather_impact_factor?: number
          live_revenue?: number
        }
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      [_ in never]: never
    }
  }
}

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']

export type Asset = Tables<'assets'>
export type WeatherGrid = Tables<'weather_grid'>
export type SimulatorState = Tables<'simulator_state'>
export type Metric = Tables<'metrics'>
