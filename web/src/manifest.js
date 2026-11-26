export const LOT = Object.freeze({
  schema: 'terrua.demo.lot.v1',
  id: 1,
  name: 'Origen 1.200',
  vintage: 2025,
  origin: 'Chile',
  bottles: 1200,
  demo: true,
})
export function digestManifest() {
  return globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(LOT)))
}
