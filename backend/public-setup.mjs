import { devnetAdapter } from './solana.mjs'
try {
  // Instantiating the SDK does not invoke any RPC or sign an instruction.
  const { expected }=devnetAdapter()
  process.stdout.write(JSON.stringify({cluster:'devnet',serial:'0401',...expected},null,2)+'\n')
} catch {
  console.error('Cannot produce public setup: invalid private configuration.');process.exitCode=1
}
