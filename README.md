# Terruá · Pasaporte de vino sobre Solana

Terruá muestra cómo vincular un número de botella a una bitácora firmada de vendimia, fermentación, crianza y embotellado. El ejemplo 0401 y el lote Origen 1.200 son ficticios. El QR abre el verificador sin billetera; no certifica el vino físico ni un sello.

## Qué se construyó y cuándo

Antes de la hackathon ya existían la web y el registro Rust, la prueba local de mint Core, el registro de cuatro roles, el backend privado y el primer visor. Referencias congeladas: prueba Core `qa/metaplex-core-passport` (PR #4), roles `1393c28d675b4e8f632f57a4ed98130c35c09c13` (PR #5), backend `a2795aa4bfeac47317d40b823ae1a463c1f5df2a` (PR #6) y frontend `5da86f30c927f507a0946622d03bc27df190b979` (PR #7).

Esta rama de integración consolida esas piezas, enlaza el estado verificado de las firmas al visor y preserva las dependencias y pruebas del backend y programa. No presenta trabajo previo como trabajo nuevo.

## Qué está comprobado

- Evidencia de laboratorio: cuatro firmas de roles distintos y mint final Metaplex Core en LiteSVM. El JSON de muestra corresponde al SHA-256 del recibo local. **No son transacciones de Solana Devnet**.
- El frontend no activa la firma privada sin la ruta HTTPS del mismo origen y un PDA de historial configurado. Solo muestra enlaces a Solana Explorer cuando el backend devuelve recibos verificados.
- El modelo original de Sean Thomas en Sketchfab no se incluye en esta rama. El sitio y verificador funcionan sin modelo; no se muestra una botella de reemplazo. Para habilitar el visor se requiere el GLB original autorizado en `web/public/models/sketchfab-wine-bottle.glb` y WebGL2. El QR 3D aparece al concluir las cuatro etapas en el flujo privado.

## Ejecutar

Con Node 24, `cd web && npm ci && npm test && npm run build`. Para el servidor de desarrollo, `npm run dev` dentro de `web`. Pruebas HTTP de backend: `cd backend && npm test` desde la raíz. El programa está en Rust y las pruebas locales con el runtime SBF se mantienen separadas.

Antes de servir el backend se necesita fondeo Devnet, un registro verificable, JSON de metadata sintética público por HTTPS y un host privado con disco persistente para SQLite. Consulta [backend/README.md](backend/README.md). No uses un sistema de archivos efímero ni publiques claves o invitaciones. El demo no opera en Mainnet ni mueve fondos reales.

No hay aún backend activo, NFT en Devnet ni enlace de transacción en el explorador para esta rama.
