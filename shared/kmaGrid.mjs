// KMA DFS Lambert conformal conic projection with a 5 km mesh.
const radians = Math.PI / 180
const firstParallel = 30 * radians
const secondParallel = 60 * radians
const projectionTangent = (latitude) => Math.tan(Math.PI / 4 + latitude / 2)
const projectionExponent = Math.log(Math.cos(firstParallel) / Math.cos(secondParallel))
  / Math.log(projectionTangent(secondParallel) / projectionTangent(firstParallel))
const gridScale = (6371.00877 / 5) * Math.cos(firstParallel) * projectionTangent(firstParallel) ** projectionExponent
  / projectionExponent
const originRadius = gridScale / projectionTangent(38 * radians) ** projectionExponent

export function toKmaGrid(latitude, longitude) {
  const radius = gridScale / projectionTangent(latitude * radians) ** projectionExponent
  const angle = (longitude - 126) * radians * projectionExponent
  return {
    nx: Math.round(radius * Math.sin(angle) + 43),
    ny: Math.round(originRadius - radius * Math.cos(angle) + 136),
  }
}

export function fromKmaGrid({ nx, ny }) {
  const east = nx - 43
  const north = originRadius - ny + 136
  const radius = Math.hypot(east, north)
  return {
    latitude: (2 * Math.atan((gridScale / radius) ** (1 / projectionExponent)) - Math.PI / 2) / radians,
    longitude: 126 + Math.atan2(east, north) / projectionExponent / radians,
  }
}
