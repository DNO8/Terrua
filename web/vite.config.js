import { defineConfig } from 'vite'
import { existsSync } from 'node:fs'

export default defineConfig({
  define: { __TERRUA_AUTHORIZED_ORIGINAL_GLB__: JSON.stringify(existsSync(new URL('./public/models/sketchfab-wine-bottle.glb', import.meta.url))) },
  // Resolve the browser implementation in dependency optimization as well as
  // the production build. Node's built-in Buffer is not available to Web3.js.
  resolve: { alias: [{ find: /^buffer$/, replacement: 'buffer/' }] },
})
