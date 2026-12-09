import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { createNewsMiddleware } from './server/newsMiddleware.mjs'
import { createWeatherMiddleware } from './server/weatherProxy.mjs'

export default defineConfig(({ mode }) => {
  const { KMA_SERVICE_KEY } = loadEnv(mode, process.cwd(), 'KMA_')
  const weatherMiddleware = createWeatherMiddleware({ serviceKey: KMA_SERVICE_KEY })

  const newsMiddleware = createNewsMiddleware()

  return {
    plugins: [
      react(),
      {
        name: 'current-weather-api',
        configureServer: (server) => { server.middlewares.use(weatherMiddleware); server.middlewares.use(newsMiddleware) },
        configurePreviewServer: (server) => { server.middlewares.use(weatherMiddleware); server.middlewares.use(newsMiddleware) },
      },
    ],
  }
})
