import { defineConfig, loadEnv } from 'vite';
import { resolve } from 'node:path';
import { devApiMiddleware } from './server/dev-api.js';

export default defineConfig(({ command, mode }) => {
  if (command === 'serve') {
    const env = loadEnv(mode, process.cwd(), '');
    for (const key of ['DAILY_API_KEY', 'ROOM_PASSWORD', 'HOST_PASSWORD', 'DAILY_ROOM_NAME', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN']) {
      if (process.env[key] === undefined && env[key] !== undefined) process.env[key] = env[key];
    }
  }
  return {
    plugins: [{
      name: 'local-room-api',
      configureServer(server) { server.middlewares.use(devApiMiddleware); },
      configurePreviewServer(server) { server.middlewares.use(devApiMiddleware); }
    }],
    build: {
      rollupOptions: {
        input: { main: resolve('index.html'), legal: resolve('legal.html') }
      }
    }
  };
});
