import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { createWeatherMiddleware } from './server/weatherProxy.mjs'

export default defineConfig(({ mode }) => {
  const { KMA_SERVICE_KEY } = loadEnv(mode, process.cwd(), 'KMA_')
  const weatherMiddleware = createWeatherMiddleware({ serviceKey: KMA_SERVICE_KEY })

  return {
    plugins: [
      react(),
      {
        name: 'current-weather-api',
        configureServer: (server) => { server.middlewares.use(weatherMiddleware) },
        configurePreviewServer: (server) => { server.middlewares.use(weatherMiddleware) },
      },
    ],
  }
})
