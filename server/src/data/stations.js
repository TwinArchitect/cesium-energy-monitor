/**
 * 100 个绿色能源电站 mock 数据
 * 分布：北非（埃及、摩洛哥、利比亚、突尼斯、阿尔及利亚）+ 中东（沙特、UAE、阿曼、约旦、伊拉克）
 * 类型：solar（光伏）/ wind（风力）
 * 状态：full（满负荷）| high（高）| low（低）| offline（停）
 * power_mw：当前出力，capacity_mw：装机容量
 * price_usd_kwh：当地上网电价
 */

const RAW_STATIONS = [
  // ── 埃及 (Egypt) ──────────────────────────────────────────
  { id: 'EG-S-001', name: 'Benban Solar Complex α',   type: 'solar', lat: 24.45, lng: 32.73, capacity_mw: 400, status: 'full',    price_usd_kwh: 0.038 },
  { id: 'EG-S-002', name: 'Benban Solar Complex β',   type: 'solar', lat: 24.47, lng: 32.76, capacity_mw: 380, status: 'high',    price_usd_kwh: 0.105 },
  { id: 'EG-S-003', name: 'Aswan Solar Park',         type: 'solar', lat: 23.97, lng: 32.88, capacity_mw: 200, status: 'full',    price_usd_kwh: 0.062 },
  { id: 'EG-S-004', name: 'Hurghada PV Station',      type: 'solar', lat: 27.23, lng: 33.81, capacity_mw: 150, status: 'high',    price_usd_kwh: 0.143 },
  { id: 'EG-W-001', name: 'Gulf of Suez Wind Farm α', type: 'wind',  lat: 29.05, lng: 32.55, capacity_mw: 250, status: 'full',    price_usd_kwh: 0.032 },
  { id: 'EG-W-002', name: 'Gulf of Suez Wind Farm β', type: 'wind',  lat: 28.72, lng: 32.48, capacity_mw: 220, status: 'high',    price_usd_kwh: 0.085 },
  { id: 'EG-W-003', name: 'Zafarana Wind Farm',       type: 'wind',  lat: 29.10, lng: 32.60, capacity_mw: 545, status: 'high',    price_usd_kwh: 0.031 },
  { id: 'EG-S-005', name: 'Cairo Solar Roof Array',   type: 'solar', lat: 30.06, lng: 31.24, capacity_mw:  50, status: 'low',     price_usd_kwh: 0.195 },
  { id: 'EG-W-004', name: 'Red Sea Wind Farm',        type: 'wind',  lat: 27.58, lng: 33.92, capacity_mw: 120, status: 'offline', price_usd_kwh: 0.034 },

  // ── 摩洛哥 (Morocco) ──────────────────────────────────────
  { id: 'MA-S-001', name: 'Noor Ouarzazate I',        type: 'solar', lat: 30.93, lng: -6.86, capacity_mw: 160, status: 'full',    price_usd_kwh: 0.162 },
  { id: 'MA-S-002', name: 'Noor Ouarzazate II',       type: 'solar', lat: 30.95, lng: -6.82, capacity_mw: 200, status: 'full',    price_usd_kwh: 0.060 },
  { id: 'MA-S-003', name: 'Noor Ouarzazate III',      type: 'solar', lat: 30.97, lng: -6.78, capacity_mw: 150, status: 'high',    price_usd_kwh: 0.228 },
  { id: 'MA-W-001', name: 'Tarfaya Wind Farm',        type: 'wind',  lat: 27.93, lng:-12.93, capacity_mw: 302, status: 'full',    price_usd_kwh: 0.047 },
  { id: 'MA-W-002', name: 'Taza Wind Farm',           type: 'wind',  lat: 34.22, lng: -3.98, capacity_mw: 150, status: 'high',    price_usd_kwh: 0.118 },
  { id: 'MA-W-003', name: 'Essaouira Wind Park',      type: 'wind',  lat: 31.51, lng: -9.77, capacity_mw: 200, status: 'high',    price_usd_kwh: 0.049 },
  { id: 'MA-S-004', name: 'Midelt Solar Phase I',     type: 'solar', lat: 32.68, lng: -4.73, capacity_mw: 400, status: 'low',     price_usd_kwh: 0.175 },

  // ── 阿尔及利亚 (Algeria) ──────────────────────────────────
  { id: 'DZ-S-001', name: 'Adrar Solar Farm',         type: 'solar', lat: 27.87, lng: -0.28, capacity_mw: 290, status: 'full',    price_usd_kwh: 0.045 },
  { id: 'DZ-S-002', name: 'Tamanrasset PV Plant',     type: 'solar', lat: 22.78, lng:  5.52, capacity_mw: 180, status: 'high',    price_usd_kwh: 0.136 },
  { id: 'DZ-W-001', name: 'Tindouf Wind Station',     type: 'wind',  lat: 27.67, lng: -8.15, capacity_mw: 120, status: 'low',     price_usd_kwh: 0.082 },
  { id: 'DZ-S-003', name: 'In Salah Solar Array',     type: 'solar', lat: 27.20, lng:  2.47, capacity_mw: 130, status: 'offline', price_usd_kwh: 0.047 },

  // ── 突尼斯 (Tunisia) ──────────────────────────────────────
  { id: 'TN-S-001', name: 'Tozeur Solar Park',        type: 'solar', lat: 33.92, lng:  8.13, capacity_mw: 100, status: 'full',    price_usd_kwh: 0.067 },
  { id: 'TN-W-001', name: 'Bizerte Wind Farm',        type: 'wind',  lat: 37.27, lng:  9.86, capacity_mw:  60, status: 'high',    price_usd_kwh: 0.211 },
  { id: 'TN-S-002', name: 'Kairouan PV Station',      type: 'solar', lat: 35.68, lng:  9.94, capacity_mw:  80, status: 'low',     price_usd_kwh: 0.069 },

  // ── 利比亚 (Libya) ────────────────────────────────────────
  { id: 'LY-S-001', name: 'Sebha Desert Solar',       type: 'solar', lat: 27.04, lng: 14.43, capacity_mw: 200, status: 'low',     price_usd_kwh: 0.044 },
  { id: 'LY-W-001', name: 'Sirte Wind Array',         type: 'wind',  lat: 31.20, lng: 16.59, capacity_mw:  90, status: 'offline', price_usd_kwh: 0.051 },

  // ── 沙特阿拉伯 (Saudi Arabia) ─────────────────────────────
  { id: 'SA-S-001', name: 'NEOM Solar Mega-Plant',    type: 'solar', lat: 28.02, lng: 35.18, capacity_mw:1500, status: 'full',    price_usd_kwh: 0.019 },
  { id: 'SA-S-002', name: 'Sudair Solar Farm',        type: 'solar', lat: 25.62, lng: 45.97, capacity_mw:1500, status: 'full',    price_usd_kwh: 0.018 },
  { id: 'SA-S-003', name: 'Al Shuaibah PV Plant',    type: 'solar', lat: 20.09, lng: 40.67, capacity_mw: 400, status: 'high',    price_usd_kwh: 0.098 },
  { id: 'SA-S-004', name: 'Rabigh Solar Station',     type: 'solar', lat: 22.80, lng: 39.03, capacity_mw: 300, status: 'full',    price_usd_kwh: 0.022 },
  { id: 'SA-W-001', name: 'Dumat Al Jandal Wind',    type: 'wind',  lat: 29.82, lng: 39.87, capacity_mw: 400, status: 'full',    price_usd_kwh: 0.021 },
  { id: 'SA-W-002', name: 'Yanbu Wind Farm',          type: 'wind',  lat: 24.09, lng: 38.05, capacity_mw: 200, status: 'high',    price_usd_kwh: 0.154 },
  { id: 'SA-S-005', name: 'Riyadh North PV Array',   type: 'solar', lat: 25.18, lng: 46.88, capacity_mw: 250, status: 'high',    price_usd_kwh: 0.020 },
  { id: 'SA-S-006', name: 'Medina Solar Cluster',    type: 'solar', lat: 24.47, lng: 39.61, capacity_mw: 100, status: 'low',     price_usd_kwh: 0.025 },
  { id: 'SA-W-003', name: 'Tabuk Wind Station',       type: 'wind',  lat: 28.38, lng: 36.56, capacity_mw: 180, status: 'high',    price_usd_kwh: 0.022 },

  // ── 阿联酋 (UAE) ──────────────────────────────────────────
  { id: 'AE-S-001', name: 'Mohammed bin Rashid I',   type: 'solar', lat: 24.74, lng: 55.36, capacity_mw: 200, status: 'full',    price_usd_kwh: 0.030 },
  { id: 'AE-S-002', name: 'Mohammed bin Rashid II',  type: 'solar', lat: 24.72, lng: 55.33, capacity_mw: 800, status: 'full',    price_usd_kwh: 0.025 },
  { id: 'AE-S-003', name: 'Mohammed bin Rashid III', type: 'solar', lat: 24.70, lng: 55.30, capacity_mw: 800, status: 'high',    price_usd_kwh: 0.186 },
  { id: 'AE-S-004', name: 'Mohammed bin Rashid V',   type: 'solar', lat: 24.68, lng: 55.27, capacity_mw:1800, status: 'full',    price_usd_kwh: 0.017 },
  { id: 'AE-S-005', name: 'Noor Abu Dhabi Solar',    type: 'solar', lat: 24.42, lng: 54.62, capacity_mw:1177, status: 'full',    price_usd_kwh: 0.024 },
  { id: 'AE-W-001', name: 'Fujairah Wind Farm',      type: 'wind',  lat: 25.12, lng: 56.34, capacity_mw: 100, status: 'low',     price_usd_kwh: 0.038 },

  // ── 阿曼 (Oman) ───────────────────────────────────────────
  { id: 'OM-W-001', name: 'Dhofar Wind Farm',         type: 'wind',  lat: 17.02, lng: 54.08, capacity_mw:  50, status: 'full',    price_usd_kwh: 0.245 },
  { id: 'OM-S-001', name: 'Ibri Solar Plant',         type: 'solar', lat: 23.22, lng: 56.51, capacity_mw: 500, status: 'full',    price_usd_kwh: 0.026 },
  { id: 'OM-S-002', name: 'Manah Solar I',            type: 'solar', lat: 22.89, lng: 57.52, capacity_mw: 600, status: 'high',    price_usd_kwh: 0.027 },
  { id: 'OM-W-002', name: 'Jebel Qahir Wind',        type: 'wind',  lat: 23.61, lng: 57.85, capacity_mw:  80, status: 'high',    price_usd_kwh: 0.136 },

  // ── 约旦 (Jordan) ─────────────────────────────────────────
  { id: 'JO-S-001', name: 'Mafraq Solar Park',        type: 'solar', lat: 32.35, lng: 36.21, capacity_mw: 200, status: 'full',    price_usd_kwh: 0.058 },
  { id: 'JO-W-001', name: 'Tafileh Wind Farm',        type: 'wind',  lat: 30.84, lng: 35.61, capacity_mw: 117, status: 'full',    price_usd_kwh: 0.262 },
  { id: 'JO-S-002', name: 'Shams Ma\'an Solar',       type: 'solar', lat: 30.19, lng: 35.72, capacity_mw:  52, status: 'high',    price_usd_kwh: 0.061 },
  { id: 'JO-W-002', name: 'Tafila Wind Extension',   type: 'wind',  lat: 30.88, lng: 35.58, capacity_mw:  89, status: 'low',     price_usd_kwh: 0.063 },

  // ── 科威特 (Kuwait) ───────────────────────────────────────
  { id: 'KW-S-001', name: 'Shagaya Solar Farm',       type: 'solar', lat: 29.18, lng: 46.57, capacity_mw:  70, status: 'high',    price_usd_kwh: 0.042 },
  { id: 'KW-W-001', name: 'Al Wafra Wind Station',   type: 'wind',  lat: 28.59, lng: 47.93, capacity_mw: 100, status: 'offline', price_usd_kwh: 0.045 },

  // ── 伊拉克 (Iraq) ─────────────────────────────────────────
  { id: 'IQ-S-001', name: 'Anbar Solar Array',        type: 'solar', lat: 32.45, lng: 41.92, capacity_mw: 150, status: 'low',     price_usd_kwh: 0.053 },
  { id: 'IQ-W-001', name: 'Mosul Wind Farm',          type: 'wind',  lat: 36.34, lng: 43.16, capacity_mw:  80, status: 'offline', price_usd_kwh: 0.058 },

  // ── 也门 (Yemen) ──────────────────────────────────────────
  { id: 'YE-W-001', name: 'Aden Wind Park',           type: 'wind',  lat: 12.78, lng: 45.03, capacity_mw:  60, status: 'offline', price_usd_kwh: 0.071 },

  // ── 巴林 / 卡塔尔 (Bahrain / Qatar) ──────────────────────
  { id: 'BH-S-001', name: 'Bahrain Solar Pilot',      type: 'solar', lat: 26.21, lng: 50.54, capacity_mw:  30, status: 'full',    price_usd_kwh: 0.045 },
  { id: 'QA-S-001', name: 'Al Kharsaah Solar PV',    type: 'solar', lat: 25.26, lng: 51.03, capacity_mw: 800, status: 'full',    price_usd_kwh: 0.016 },

  // ── 苏丹 / 南苏丹 (Sudan) ─────────────────────────────────
  { id: 'SD-S-001', name: 'Khartoum Solar Array',     type: 'solar', lat: 15.56, lng: 32.53, capacity_mw: 120, status: 'high',    price_usd_kwh: 0.155 },
  { id: 'SD-W-001', name: 'Port Sudan Wind Farm',     type: 'wind',  lat: 19.62, lng: 37.22, capacity_mw:  80, status: 'low',     price_usd_kwh: 0.059 },

  // ── 以色列 (Israel) ───────────────────────────────────────
  { id: 'IL-S-001', name: 'Negev Desert Solar',       type: 'solar', lat: 30.87, lng: 34.77, capacity_mw: 300, status: 'full',    price_usd_kwh: 0.048 },
  { id: 'IL-W-001', name: 'Golan Heights Wind',       type: 'wind',  lat: 32.97, lng: 35.62, capacity_mw:  92, status: 'high',    price_usd_kwh: 0.052 },

  // ── 巴基斯坦 (Pakistan) - 紧邻中东 ───────────────────────
  { id: 'PK-W-001', name: 'Jhimpir Wind Corridor',    type: 'wind',  lat: 25.06, lng: 68.04, capacity_mw: 150, status: 'full',    price_usd_kwh: 0.064 },
  { id: 'PK-S-001', name: 'Quetta Solar Farm',        type: 'solar', lat: 30.19, lng: 66.99, capacity_mw: 100, status: 'high',    price_usd_kwh: 0.067 },
  { id: 'PK-W-002', name: 'Balochistan Wind Array',  type: 'wind',  lat: 26.72, lng: 62.31, capacity_mw:  90, status: 'low',     price_usd_kwh: 0.066 },

  // ── 土耳其 (Turkey) ───────────────────────────────────────
  { id: 'TR-W-001', name: 'Izmir Wind Farm',          type: 'wind',  lat: 38.42, lng: 26.68, capacity_mw: 220, status: 'full',    price_usd_kwh: 0.072 },
  { id: 'TR-S-001', name: 'Konya Solar Park',         type: 'solar', lat: 37.87, lng: 32.49, capacity_mw: 160, status: 'high',    price_usd_kwh: 0.075 },
  { id: 'TR-W-002', name: 'Canakkale Wind Station',  type: 'wind',  lat: 40.15, lng: 26.40, capacity_mw: 145, status: 'full',    price_usd_kwh: 0.071 },

  // ── 西班牙/葡萄牙 (南欧 - 北非延伸) ─────────────────────
  { id: 'ES-S-001', name: 'Extremadura Solar Hub',    type: 'solar', lat: 38.92, lng: -6.34, capacity_mw: 590, status: 'full',    price_usd_kwh: 0.041 },
  { id: 'ES-W-001', name: 'Galicia Wind Corridor',    type: 'wind',  lat: 42.88, lng: -8.54, capacity_mw: 350, status: 'high',    price_usd_kwh: 0.044 },
  { id: 'PT-W-001', name: 'Alentejo Wind Farm',       type: 'wind',  lat: 38.56, lng: -8.00, capacity_mw: 200, status: 'full',    price_usd_kwh: 0.046 },

  // ── 补充北非散点 ──────────────────────────────────────────
  { id: 'MA-S-005', name: 'Laayoune Solar Station',   type: 'solar', lat: 27.12, lng:-13.16, capacity_mw: 200, status: 'high',    price_usd_kwh: 0.054 },
  { id: 'DZ-S-004', name: 'Ghardaia Solar Hub',       type: 'solar', lat: 32.49, lng:  3.67, capacity_mw: 170, status: 'full',    price_usd_kwh: 0.046 },
  { id: 'DZ-W-002', name: 'Oran Wind Array',          type: 'wind',  lat: 35.69, lng: -0.63, capacity_mw: 140, status: 'low',     price_usd_kwh: 0.053 },
  { id: 'TN-W-002', name: 'Gabes Wind Station',       type: 'wind',  lat: 33.88, lng: 10.10, capacity_mw:  70, status: 'offline', price_usd_kwh: 0.072 },
  { id: 'LY-S-002', name: 'Tripoli PV Array',         type: 'solar', lat: 32.90, lng: 13.18, capacity_mw: 110, status: 'low',     price_usd_kwh: 0.048 },
  { id: 'EG-S-006', name: 'Luxor Solar Park',         type: 'solar', lat: 25.69, lng: 32.65, capacity_mw: 180, status: 'full',    price_usd_kwh: 0.039 },
  { id: 'EG-W-005', name: 'Sinai Wind Station',       type: 'wind',  lat: 29.53, lng: 34.91, capacity_mw: 100, status: 'high',    price_usd_kwh: 0.033 },
  { id: 'SA-S-007', name: 'Al Jouf Solar Array',      type: 'solar', lat: 29.78, lng: 40.10, capacity_mw: 300, status: 'full',    price_usd_kwh: 0.019 },
  { id: 'SA-W-004', name: 'Hail Wind Farm',           type: 'wind',  lat: 27.52, lng: 41.72, capacity_mw: 210, status: 'high',    price_usd_kwh: 0.023 },
  { id: 'AE-S-006', name: 'Al Dhafra Solar Farm',     type: 'solar', lat: 23.48, lng: 53.77, capacity_mw:2100, status: 'full',    price_usd_kwh: 0.013 },
  { id: 'OM-S-003', name: 'Oman Desert Solar II',     type: 'solar', lat: 21.45, lng: 57.12, capacity_mw: 400, status: 'high',    price_usd_kwh: 0.028 },
  { id: 'JO-S-003', name: 'Aqaba Solar Coast',        type: 'solar', lat: 29.53, lng: 35.00, capacity_mw: 100, status: 'full',    price_usd_kwh: 0.059 },
  { id: 'KW-S-002', name: 'Kuwait West Solar',        type: 'solar', lat: 29.37, lng: 47.65, capacity_mw:  70, status: 'low',     price_usd_kwh: 0.043 },
  { id: 'IQ-S-002', name: 'Basra Solar Park',         type: 'solar', lat: 30.51, lng: 47.78, capacity_mw: 200, status: 'high',    price_usd_kwh: 0.055 },
  { id: 'QA-W-001', name: 'Qatar North Wind',         type: 'wind',  lat: 25.93, lng: 51.53, capacity_mw:  60, status: 'full',    price_usd_kwh: 0.029 },
  { id: 'SA-S-008', name: 'Abha Highland Solar',      type: 'solar', lat: 18.22, lng: 42.51, capacity_mw: 150, status: 'offline', price_usd_kwh: 0.026 },
  { id: 'EG-S-007', name: 'Matrouh Coastal Solar',   type: 'solar', lat: 31.35, lng: 27.24, capacity_mw: 130, status: 'high',    price_usd_kwh: 0.041 },
  { id: 'MA-W-004', name: 'Dakhla Atlantic Wind',     type: 'wind',  lat: 23.69, lng:-15.94, capacity_mw: 180, status: 'full',    price_usd_kwh: 0.049 },
  { id: 'DZ-S-005', name: 'Ouargla Solar Array',      type: 'solar', lat: 31.95, lng:  5.33, capacity_mw: 200, status: 'full',    price_usd_kwh: 0.044 },
  { id: 'TR-W-003', name: 'Ankara Wind Array',        type: 'wind',  lat: 39.92, lng: 32.85, capacity_mw: 130, status: 'low',     price_usd_kwh: 0.074 },
  { id: 'IL-S-002', name: 'Arava Solar Valley',       type: 'solar', lat: 30.12, lng: 35.03, capacity_mw: 120, status: 'full',    price_usd_kwh: 0.046 },
  { id: 'PK-S-002', name: 'Sindh Solar Belt',         type: 'solar', lat: 26.42, lng: 68.36, capacity_mw: 200, status: 'high',    price_usd_kwh: 0.065 },
  { id: 'SD-S-002', name: 'Darfur Solar Station',     type: 'solar', lat: 13.18, lng: 24.88, capacity_mw:  90, status: 'low',     price_usd_kwh: 0.058 },
  { id: 'ES-S-002', name: 'Andalusia Solar Park',     type: 'solar', lat: 37.38, lng: -5.99, capacity_mw: 340, status: 'full',    price_usd_kwh: 0.040 },

  // ── 补充至 100 ────────────────────────────────────────────
  { id: 'SA-S-009', name: 'Jizan Solar Station',      type: 'solar', lat: 16.89, lng: 42.55, capacity_mw: 300, status: 'full',    price_usd_kwh: 0.021 },
  { id: 'EG-S-008', name: 'Ismailia Solar Array',     type: 'solar', lat: 30.58, lng: 32.27, capacity_mw: 100, status: 'high',    price_usd_kwh: 0.042 },
  { id: 'MA-W-005', name: 'Tanger Med Wind Farm',     type: 'wind',  lat: 35.90, lng: -5.50, capacity_mw: 170, status: 'full',    price_usd_kwh: 0.048 },
  { id: 'AE-W-002', name: 'Masdar City Wind Trial',   type: 'wind',  lat: 24.43, lng: 54.61, capacity_mw:  30, status: 'low',     price_usd_kwh: 0.041 },
  { id: 'TR-S-002', name: 'Gaziantep Solar Hub',      type: 'solar', lat: 37.05, lng: 37.38, capacity_mw: 200, status: 'high',    price_usd_kwh: 0.073 },
  { id: 'JO-W-003', name: 'Ma\'an Wind Station',      type: 'wind',  lat: 30.19, lng: 35.73, capacity_mw: 110, status: 'full',    price_usd_kwh: 0.060 },
  { id: 'DZ-W-003', name: 'Bechar Wind Array',        type: 'wind',  lat: 31.62, lng: -2.22, capacity_mw: 100, status: 'offline', price_usd_kwh: 0.055 },
  { id: 'LY-S-003', name: 'Benghazi Desert Solar',    type: 'solar', lat: 32.11, lng: 20.07, capacity_mw: 140, status: 'low',     price_usd_kwh: 0.050 },
]

/**
 * 根据 status 和 capacity_mw 计算当前出力 power_mw
 */
function calcPowerMw(capacity, status) {
  const utilization = {
    full:    0.88 + Math.random() * 0.10,  // 88–98%
    high:    0.65 + Math.random() * 0.20,  // 65–85%
    low:     0.20 + Math.random() * 0.30,  // 20–50%
    offline: 0,
  }
  return parseFloat((capacity * (utilization[status] ?? 0)).toFixed(1))
}

export const STATIONS = RAW_STATIONS.map((s) => ({
  ...s,
  power_mw: calcPowerMw(s.capacity_mw, s.status),
  updatedAt: Date.now(),
}))
