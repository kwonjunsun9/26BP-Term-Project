type Ring = number[]
type Boundary = [bounds: [west: number, south: number, east: number, north: number], rings: Ring[]]
type District = [name: string, boundaries: Boundary[]]

const coordinateScale = 100_000
const boundaryFile = new URL('./assets/administrative-districts.bin', import.meta.url)
const areaCodesFile = new URL('./assets/administrative-district-codes.bin', import.meta.url)
let districtsRequest: Promise<District[]> | undefined
let areaCodesRequest: Promise<Record<string, string>> | undefined

async function loadDistrictData<T>(file: URL): Promise<T> {
  const response = await fetch(file, { signal: AbortSignal.timeout(12_000) })
  if (!response.ok || !response.body) throw new Error('행정동 자료를 불러오지 못했어요.')

  const data = response.body.pipeThrough(new DecompressionStream('gzip'))
  return new Response(data).json()
}

function containsPoint(ring: Ring, x: number, y: number) {
  let inside = false
  // Each closed ring starts with one absolute point, followed by coordinate deltas.
  let [previousX, previousY] = ring

  for (let index = 2; index < ring.length; index += 2) {
    const currentX = previousX + ring[index]
    const currentY = previousY + ring[index + 1]
    if ((currentY > y) !== (previousY > y)) {
      const intersectionX = currentX + (previousX - currentX) * (y - currentY) / (previousY - currentY)
      if (x < intersectionX) inside = !inside
    }
    previousX = currentX
    previousY = currentY
  }

  return inside
}

export async function findAdministrativeDistrict(latitude: number, longitude: number) {
  districtsRequest ??= loadDistrictData<District[]>(boundaryFile).catch((error) => {
    districtsRequest = undefined
    throw error
  })
  areaCodesRequest ??= loadDistrictData<Record<string, string>>(areaCodesFile).catch(() => {
    areaCodesRequest = undefined
    return {}
  })

  const [districts, areaCodes] = await Promise.all([districtsRequest, areaCodesRequest])
  const x = longitude * coordinateScale
  const y = latitude * coordinateScale

  const district = districts.find(([, boundaries]) => boundaries.some(([[west, south, east, north], [outer, ...holes]]) => (
    x >= west && x <= east && y >= south && y <= north
    && containsPoint(outer, x, y) && !holes.some((hole) => containsPoint(hole, x, y))
  )))

  if (!district) return undefined
  const [name] = district
  return { name, areaNo: areaCodes[name] }
}
