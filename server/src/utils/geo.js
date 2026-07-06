/**
 * 地理计算工具函数
 */

const EARTH_RADIUS_KM = 6371

/**
 * Haversine 公式计算两点间距离（公里）
 */
export function haversineDistance(lat1, lng1, lat2, lng2) {
  const dLat = ((lat2 - lat1) * Math.PI) / 180
  const dLng = ((lng2 - lng1) * Math.PI) / 180

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) *
    Math.sin(dLng / 2)

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  return EARTH_RADIUS_KM * c
}

/**
 * 计算从一点移动一定距离后的新坐标
 */
export function movePoint(lat, lng, distanceKm, bearingDeg) {
  const bearing = (bearingDeg * Math.PI) / 180
  const latRad = (lat * Math.PI) / 180
  const lngRad = (lng * Math.PI) / 180

  const angularDist = distanceKm / EARTH_RADIUS_KM

  const newLatRad = Math.asin(
    Math.sin(latRad) * Math.cos(angularDist) +
    Math.cos(latRad) * Math.sin(angularDist) * Math.cos(bearing)
  )

  const newLngRad =
    lngRad +
    Math.atan2(
      Math.sin(bearing) * Math.sin(angularDist) * Math.cos(latRad),
      Math.cos(angularDist) - Math.sin(latRad) * Math.sin(newLatRad)
    )

  return {
    lat: (newLatRad * 180) / Math.PI,
    lng: (newLngRad * 180) / Math.PI,
  }
}

/**
 * 经纬度转网格坐标
 */
export function latLngToGrid(lat, lng, gridSize = 10) {
  const x = Math.floor(((lng + 20) / 90) * gridSize)
  const y = Math.floor(((lat - 5) / 40) * gridSize)
  return {
    x: Math.max(0, Math.min(gridSize - 1, x)),
    y: Math.max(0, Math.min(gridSize - 1, y)),
  }
}
