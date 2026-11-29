# Terruá · Wine provenance on Solana

Terruá gives small wineries and their buyers a bottle-level record of who signed each production step. A QR code opens the record without a wallet. A QR backed by a private database is simpler when a single winery controls the process; Solana is useful when importers or other parties need to check signed events independently.

## Dev3pack submission

- [Public demo](https://terrua-solana.vercel.app/) · [Bottle 0401 and NFT evidence](https://terrua-solana.vercel.app/acunar/) · [Deployed frontend snapshot](https://github.com/DNO8/Terrua/tree/release/dev3pack-demo/web/deploy-demo)
- [Terruá program on Solana Devnet](https://explorer.solana.com/address/6bsL2bmrcNbschx8fHaYVmC2tQot5VeqEgHrkgBMX5bc?cluster=devnet) · [Rust source](programs/terrua/src/lib.rs)
- [Harvest](https://explorer.solana.com/tx/4HgHN7dNTMF871uEZhc5CtAQ78AQiRGtZdBC1kt1AVxx5Xp6gnR5WFgnjeSmoPgSNCbuRqi9ozJudnoT2MU5Sqto?cluster=devnet) · [Fermentation](https://explorer.solana.com/tx/2sVR3pQ8pt7TbW1REC6Zdz3wmB1wDtcYJiUn8ALjzwxhARHmMZgH4T9oxU1mQ6KvuJzuftrqT4Fy1UBrh9ZctGWz?cluster=devnet) · [Aging](https://explorer.solana.com/tx/4HnJZ1wLFkkGhv7s27amtRaCtMi4zfemcXv7s26Dh5sTRSvsjRw4qUyqJiLG4AQGnHtnyMmUfa5HqnKLZTD228yY?cluster=devnet) · [Bottling + mint](https://explorer.solana.com/tx/23ZbYyuTbRsDXsznvqRk9b4JKoYf4UjhGqxABiCLChpgHsjVdG53ad3LNqh1CXUWDWRX1yWhuuiA5WD6FZt1DDCP?cluster=devnet)
- [Metaplex Core NFT](https://explorer.solana.com/address/EqHMybM44N89nch8ANsgZunT9QbDN4Sgn3CBt64QpidF?cluster=devnet) · [Exact JSON metadata](https://terrua-solana.vercel.app/nft/devnet/0401.json) · SHA-256 `2aba21ede444d447bd0e19487036dc31157ea344f397720fa0d7547d251da22d`

The four Devnet transactions were finalized and used four distinct test wallets. The final transaction recorded bottling and created the NFT atomically. The public demo shows the completed run and does not sign or mint again; the separate lab walkthrough and pitch show an earlier LiteSVM run. Origen 1.200 and bottle 0401 are fictitious. The proof does not authenticate physical wine or imply that the four test keys represent independent organizations.

## Qué se construyó y cuándo

Antes de la hackathon ya existían la web y el registro Rust, la prueba local de mint Core, el registro de cuatro roles, el backend privado y el primer visor. Referencias congeladas: prueba Core `qa/metaplex-core-passport` (PR #4), roles `1393c28d675b4e8f632f57a4ed98130c35c09c13` (PR #5), backend `a2795aa4bfeac47317d40b823ae1a463c1f5df2a` (PR #6) y frontend `5da86f30c927f507a0946622d03bc27df190b979` (PR #7).

Durante la hackathon se integró esa base en la demo, se desplegó el programa en Devnet y se ejecutaron y verificaron las cuatro firmas y la acuñación. El trabajo previo no se presenta como trabajo nuevo.

## Evidencia previa y desarrollo local

- Evidencia de laboratorio: cuatro firmas de roles distintos y mint final Metaplex Core en LiteSVM. El JSON de muestra corresponde al SHA-256 del recibo local. **No son transacciones de Solana Devnet**.
- El frontend no activa la firma privada sin la ruta HTTPS del mismo origen y un PDA de historial configurado. Solo muestra enlaces a Solana Explorer cuando el backend devuelve recibos verificados.
- El modelo original de Sean Thomas en Sketchfab no se incluye en esta rama. El sitio y verificador funcionan sin modelo; no se muestra una botella de reemplazo. Para habilitar el visor se requiere el GLB original autorizado en `web/public/models/sketchfab-wine-bottle.glb` y WebGL2. El QR 3D aparece al concluir las cuatro etapas en el flujo privado.

## Ejecutar

Con Node 24, `cd web && npm ci && npm test && npm run build`. Para el servidor de desarrollo, `npm run dev` dentro de `web`. Pruebas HTTP de backend: `cd backend && npm test` desde la raíz. El programa está en Rust y las pruebas locales con el runtime SBF se mantienen separadas.

Antes de servir el backend se necesita fondeo Devnet, un registro verificable, JSON de metadata sintética público por HTTPS y un host privado con disco persistente para SQLite. Consulta [backend/README.md](backend/README.md). No uses un sistema de archivos efímero ni publiques claves o invitaciones. El demo no opera en Mainnet ni mueve fondos reales.
