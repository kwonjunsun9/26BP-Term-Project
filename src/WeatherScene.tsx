import type { WeatherSky } from './sampleData'
import './weatherScene.css'

const layers: Record<WeatherSky, readonly string[]> = {
  sunny: ['sun', 'sun-flare'],
  clearNight: ['clouds', 'moon', 'stars'],
  partlyCloudy: ['clouds'],
  cloudy: ['clouds'],
  rain: ['precipitation-far', 'precipitation-near'],
  snow: ['precipitation-far', 'precipitation-near'],
}

export default function WeatherScene({ sky }: { sky: WeatherSky }) {
  return (
    <div className="weather-scene" aria-hidden="true">
      {layers[sky].map((layer) => <span key={layer} className={`weather-scene-${layer}`} />)}
      <span className="weather-scene-veil" />
    </div>
  )
}
