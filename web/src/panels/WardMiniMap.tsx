import { useEffect, useMemo, useState } from 'react'
import type { WardGeometry } from '../api/service'
import { getSyntheticWardGeometry } from '../api/service'
import { config } from '../config'
import { loadDelhiWardGeometry } from '../api/delhiMap'

type Result = { status: 'loading' } | { status: 'ready'; geometry: WardGeometry['features'][number]['geometry'] } | { status: 'unavailable' }

function mercator(longitude: number, latitude: number): [number, number] {
  const limited = Math.max(-85, Math.min(85, latitude))
  return [longitude * Math.PI / 180, -Math.log(Math.tan(Math.PI / 4 + limited * Math.PI / 360))]
}

export default function WardMiniMap({ wardId, wardName }: { wardId: string; wardName: string }) {
  const [result, setResult] = useState<Result>({ status: 'loading' })
  useEffect(() => {
    const controller = new AbortController()
    setResult({ status: 'loading' })
    const source = async () => {
      if (config.mock) return getSyntheticWardGeometry()
      const path = config.wardGeoJson || (config.wardFallback ? `${config.wardFallback}/${encodeURIComponent(wardId)}.json` : '')
      if (!path) throw new Error('No ward geometry source is configured.')
      return loadDelhiWardGeometry(path, controller.signal)
    }
    void source().then((collection) => {
      if (controller.signal.aborted) return
      const matches = collection.features.filter((feature) => feature.properties.ward_id === wardId)
      setResult(matches.length === 1 ? { status: 'ready', geometry: matches[0].geometry } : { status: 'unavailable' })
    }).catch(() => { if (!controller.signal.aborted) setResult({ status: 'unavailable' }) })
    return () => controller.abort()
  }, [wardId])

  const path = useMemo(() => {
    if (result.status !== 'ready') return null
    const polygons = result.geometry.type === 'Polygon' ? [result.geometry.coordinates] : result.geometry.coordinates
    const rings = polygons.flatMap((polygon) => polygon.map((ring) => ring.map(([lon, lat]) => mercator(lon, lat))))
    const points = rings.flat()
    if (!points.length) return null
    const xs = points.map(([x]) => x), ys = points.map(([, y]) => y)
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
    const spanX = maxX - minX || 1, spanY = maxY - minY || 1
    const scale = Math.min(168 / spanX, 100 / spanY)
    const offsetX = (200 - spanX * scale) / 2, offsetY = (128 - spanY * scale) / 2
    return rings.map((ring) => ring.map(([x, y], index) =>
      `${index === 0 ? 'M' : 'L'} ${offsetX + (x - minX) * scale} ${offsetY + (y - minY) * scale}`,
    ).join(' ') + ' Z').join(' ')
  }, [result])

  return <figure className="brief-map">
    {path ? <svg viewBox="0 0 200 128" role="img" aria-label={`${wardName} ward boundary outline`}>
      <path d={path} fillRule="evenodd" className="brief-map-shape" />
    </svg> : <div className="brief-map-empty" role="status">{result.status === 'loading' ? 'Loading ward outline…' : 'Ward outline unavailable'}</div>}
    <figcaption><span>{wardName}</span><span>Ward boundary outline · no basemap</span></figcaption>
  </figure>
}
