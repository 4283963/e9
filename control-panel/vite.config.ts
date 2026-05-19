import { defineConfig } from 'vite';
import solidPlugin from 'vite-plugin-solid';

export default defineConfig({
  plugins: [solidPlugin()],
  server: {
    port: 5174,
    cors: true,
  },
  build: {
    target: 'esnext',
  },
});
