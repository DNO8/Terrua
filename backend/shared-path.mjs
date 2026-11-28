import { existsSync } from 'node:fs'
const paired=new URL('../',import.meta.url)
const separate=new URL('../terrua-solana/',import.meta.url)
export const chainRoot=existsSync(new URL('web/src/production.js',paired))?paired:separate
export const chainFile=relative=>new URL(relative,chainRoot)
