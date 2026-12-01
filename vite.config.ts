import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

// No GitHub Pages o site fica em /que-dor-sistema/.
export default defineConfig(({ mode }) => ({
  base: mode === 'production' ? '/que-dor-sistema/' : '/',
  plugins: [react()],
  test: { environment: 'jsdom', globals: true, setupFiles: ['./src/testes.setup.ts'], testTimeout: 20000 },
}));
