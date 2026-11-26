import { devnetAdapter } from './solana.mjs'
try { process.stdout.write(devnetAdapter().metadataBytes) }
catch { console.error('Cannot produce metadata: invalid private configuration.');process.exitCode=1 }
