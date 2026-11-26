import { defineConfig } from 'vite'

export default defineConfig({
  // Resolve the browser implementation in dependency optimization as well as
  // the production build. Node's built-in Buffer is not available to Web3.js.
  resolve: { alias: [{ find: /^buffer$/, replacement: 'buffer/' }] },
})
