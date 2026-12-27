import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
/** relative paths: the build works in any folder of any static host */
export default defineConfig({ base: './', plugins: [react()], build: { outDir: 'dist', target: 'es2022', chunkSizeWarningLimit: 1400, rollupOptions: { output: { manualChunks: (id: string) => /node_modules\/(three|@react-three|three-stdlib)/.test(id) ? 'three' : /node_modules/.test(id) ? 'vendor' : undefined } } }, server: { port: 5199 } });
