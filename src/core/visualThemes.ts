/**
 * 视觉主题配置 / Visual Theme Configurations
 *
 * 设计原则 / Design Principles:
 * 1. 电子底图不需要大气光晕 - 会干扰精美设计的地图
 * 2. 设备光晕是唯一发光元素 - 突出重要信息
 * 3. 地名标签要淡而不显 - 提供参照但不抢戏
 * 4. 地形精度要拉满 - 消除锯齿和粗糙感
 * 5. 暗色底图要保持深邃 - 过曝会失去科技感
 */

export type VisualTheme = 'minimal-tech' | 'dramatic' | 'clean-light'

export interface ThemeConfig {
  name: string
  description: string
  // 底图调整 / Base Imagery
  baseImagery: {
    brightness: number    // 亮度: 电子底图0.85-0.95最佳，过曝>1.0失去科技感
    contrast: number      // 对比度: 1.0自然，<1.0会显灰
    saturation: number   // 饱和度: 0.8低饱和更专业，1.0原始
    gamma: number        // 伽马: 1.0标准，<1.0压暗中间调
  }
  // 地名标签 / Geographic Labels
  labels: {
    enabled: boolean     // 是否显示
    alpha: number        // 透明度: 0.2-0.25最佳，太高会乱
    brightness: number   // 亮度: 1.0正常
  }
  // 大气效果 / Atmospheric Effects
  atmosphere: {
    skyAtmosphere: boolean      // 天空大气: 电子底图=false
    groundAtmosphere: boolean   // 地面大气: 电子底图=false
    fog: boolean                // 雾效: 电子底图=false保持清晰
    fogDensity?: number         // 雾浓度(仅fog=true时)
  }
  // 地形 / Terrain
  terrain: {
    maximumScreenSpaceError: number  // 精度: 2=最高质量，4=平衡，8=粗糙
    verticalExaggeration?: number    // 地形夸张: 关闭或1.0，>1.0会失真
    depthTestAgainstTerrain: boolean // 深度测试: false=设备始终可见
    showSkirts: boolean              // 地形裙边: false更干净
  }
  // 光照 / Lighting
  lighting: {
    enabled: boolean       // 是否开启
    intensity?: number    // 强度: 0.5-0.7，太高会有强烈明暗
    direction?: { x: number; y: number; z: number }
  }
  // 后处理 / Post-processing
  postProcess: {
    msaaSamples: number    // 抗锯齿: 8=最高质量
    fxaa: boolean         // FXAA: true开启
    bloom: {
      enabled: boolean
      contrast: number    // 阈值: 50-65，越低发光像素越多
      brightness: number   // 亮度增益: 0.25-0.3，突出设备
      sigma: number       // 模糊半径: 1.5平衡，2.0更扩散
    }
  }
  // 背景 / Background
  background: {
    color: [number, number, number, number]  // RGBA 0-1
  }
}

/**
 * 主题配置集合 / Theme Collection
 */
export const THEMES: Record<VisualTheme, ThemeConfig> = {
  /**
   * 极简科技风 / Minimal Tech (推荐)
   * 特点: 深邃底图 + 精致发光设备 + 隐形标签
   * 适合: 数字孪生、数据可视化、监控大屏
   */
  'minimal-tech': {
    name: 'Minimal Tech',
    description: 'Dark analytical basemap with glowing operational assets',
    baseImagery: {
      brightness: 0.9,    // 保持深邃，过曝会失去科技感
      contrast: 1.0,    // 自然对比，底图本身设计感强
      saturation: 0.8,    // 低饱和更专业，不抢设备风头
      gamma: 1.0,       // 标准伽马
    },
    labels: {
      enabled: true,
      alpha: 0.22,      // 极淡，有参照感但不乱
      brightness: 1.0,
    },
    atmosphere: {
      skyAtmosphere: false,    // 关闭: 电子底图不需要蓝边
      groundAtmosphere: false, // 关闭: 保持底图纯粹
      fog: false,              // 关闭: 电子底图要清晰
    },
    terrain: {
      maximumScreenSpaceError: 4,  // 平衡: 减少缩放时LOD重算开销
      verticalExaggeration: 1.0,   // 真实比例: 不失真
      depthTestAgainstTerrain: false, // 设备始终可见
      showSkirts: false,           // 更干净
    },
    lighting: {
      enabled: true,  // 关闭: 保持底图均匀，设备发光是焦点
    },
    postProcess: {
      msaaSamples: 8,   // 拉满: 8x抗锯齿
      fxaa: true,       // 双重抗锯齿
      bloom: {
        enabled: true,
        contrast: 65,     // 较低阈值: 更多发光像素
        brightness: 0.25,   // 明显光晕: 突出设备
        sigma: 1.5,         // 适度扩散: 精致感
      },
    },
    background: {
      color: [0, 0, 0, 1.0],  // 深蓝黑: 与底图融合
    },
  },

  /**
   * 戏剧性风格 / Dramatic
   * 特点: 强光照 + 雾效深度 + 强烈光晕
   * 适合: 展示效果、演讲、截图
   */
  'dramatic': {
    name: 'Dramatic',
    description: 'Stronger lighting, depth, and bloom for presentation shots',
    baseImagery: {
      brightness: 0.85,   // 稍暗: 给光照留空间
      contrast: 1.05,     // 略增对比
      saturation: 0.75,   // 更低饱和
      gamma: 0.95,        // 略压暗
    },
    labels: {
      enabled: true,
      alpha: 0.35,        // 更明显: 展示时需要参照
      brightness: 1.1,
    },
    atmosphere: {
      skyAtmosphere: false,
      groundAtmosphere: true,  // 开启: 地平线微光增加层次
      fog: true,               // 开启: 雾效增加纵深感
      fogDensity: 0.00006,    // 极薄雾: 有深度但不遮挡
    },
    terrain: {
      maximumScreenSpaceError: 2,
      verticalExaggeration: 1.2,  // 轻微夸张: 增强起伏感
      depthTestAgainstTerrain: true, // 真实遮挡
      showSkirts: false,
    },
    lighting: {
      enabled: true,
      intensity: 0.7,           // 较强光照
      direction: { x: 0.3, y: -0.5, z: -0.8 },
    },
    postProcess: {
      msaaSamples: 8,
      fxaa: true,
      bloom: {
        enabled: true,
        contrast: 55,       // 更低阈值: 更多发光
        brightness: 0.35,   // 强光晕
        sigma: 2.0,         // 强扩散: 梦幻感
      },
    },
    background: {
      color: [0.03, 0.05, 0.08, 1.0],  // 更黑
    },
  },

  /**
   * 干净明亮 / Clean Light
   * 特点: 清晰底图 + 无雾无晕 + 最小效果
   * 适合: 需要清晰读图、打印、GIS分析
   */
  'clean-light': {
    name: 'Clean Analysis',
    description: 'Clear basemap and restrained effects for GIS inspection',
    baseImagery: {
      brightness: 1.0,    // 原始亮度
      contrast: 1.0,
      saturation: 1.0,    // 原始色彩
      gamma: 1.0,
    },
    labels: {
      enabled: true,
      alpha: 0.5,         // 清晰可见
      brightness: 1.0,
    },
    atmosphere: {
      skyAtmosphere: false,
      groundAtmosphere: false,
      fog: false,
    },
    terrain: {
      maximumScreenSpaceError: 4,  // 平衡质量
      verticalExaggeration: 1.0,
      depthTestAgainstTerrain: false,
      showSkirts: false,
    },
    lighting: {
      enabled: true,
    },
    postProcess: {
      msaaSamples: 4,   // 标准抗锯齿
      fxaa: true,
      bloom: {
        enabled: false,  // 关闭: 无发光干扰
        contrast: 128,   // 不发光
        brightness: 0,
        sigma: 1.0,
      },
    },
    background: {
      color: [0.08, 0.1, 0.14, 1.0],  // 稍亮背景
    },
  },
}

/**
 * 获取主题配置 / Get Theme Config
 */
export function getTheme(theme: VisualTheme): ThemeConfig {
  return THEMES[theme]
}

/**
 * 主题列表 / Theme List (for UI)
 */
export const THEME_OPTIONS = Object.entries(THEMES).map(([key, config]) => ({
  key: key as VisualTheme,
  name: config.name,
  description: config.description,
}))
