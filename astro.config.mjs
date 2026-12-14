import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import partytown from "@astrojs/partytown";
import { site } from './src/data/site.js';

export default defineConfig({
  site: site.url,
  trailingSlash: 'never',
  integrations: [react(), [partytown()]],
  vite: {
    assetsInclude: ['**/*.png'],
    build: {
      rollupOptions: {
        output: {
          // Keep the renderer cached independently of the rig and its shaders.
          manualChunks(id) {
            if (id.endsWith('/three/build/three.core.js')) return 'three-core';
            if (id.endsWith('/three/build/three.module.js')) return 'three-renderer';
          },
        },
      },
    },
  }
});
