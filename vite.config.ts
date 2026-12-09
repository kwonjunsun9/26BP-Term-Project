import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { createNewsMiddleware } from './server/newsMiddleware.mjs'
import { createWeatherMiddleware } from './server/weatherProxy.mjs'

export default defineConfig(({ mode }) => {
  const { KMA_SERVICE_KEY } = loadEnv(mode, process.cwd(), 'KMA_')
  const weatherMiddleware = createWeatherMiddleware({ serviceKey: KMA_SERVICE_KEY })

  const { NAVER_CLIENT_ID, NAVER_CLIENT_SECRET } = loadEnv(mode, process.cwd(), 'NAVER_')
  const newsMiddleware = createNewsMiddleware({
    naverClientId: NAVER_CLIENT_ID,
    naverClientSecret: NAVER_CLIENT_SECRET,
  })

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
