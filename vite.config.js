import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig(({ command }) => ({
  plugins: [svelte()],
  base: command === 'build' ? './' : '/',
  resolve: {
    alias: {
      $lib: fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      input: {
        main: fileURLToPath(new URL('./index.html', import.meta.url)),
        cerita: fileURLToPath(new URL('./cerita.html', import.meta.url)),
        quiz: fileURLToPath(new URL('./quiz.html', import.meta.url)),
        taxonomy: fileURLToPath(new URL('./taxonomy.html', import.meta.url)),
      },
    },
  },
}));
