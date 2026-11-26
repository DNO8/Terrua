# Prueba reproducible de Terruá sobre Solana

El programa canónico sigue siendo el registro nativo en Rust. El PDA por botella es un comprobante verificable, no un NFT ni una transferencia de propiedad. No hace falta reescribir en Anchor ni incorporar Token-2022 para el MVP. Si un piloto pidiera un activo visible en una wallet, evaluar Metaplex Core como capa opcional que referencia el registro; nunca confundir un activo de wallet con la prueba de autenticidad física. La web conserva `@solana/web3.js`; Solana Kit se incorpora **solo como dependencia de pruebas** para importar transacciones firmadas en el runtime local.

## Repetir sin red de blockchain

Usamos Agave 4.3.2, `cargo-build-sbf 4.4.0`, platform-tools 1.57 y Node 24. Las dependencias pueden requerir acceso a sus repositorios al instalarse, pero la prueba no usa RPC, faucet, wallet personal ni redes Solana.

```bash
cargo build-sbf -- --locked
cd web
npm ci
npm run test:svm
```

El script carga el SBF compilado en LiteSVM, genera claves efímeras en memoria, comprueba las firmas Ed25519 y ejecuta ocho transacciones distintas. Vuelve a leer las cuentas con el mismo verificador del cliente web. Reporta SHA-256 de los bytes cargados, firmas y uso de cómputo para la ejecución local; **no** son transacciones de Devnet, finalización real ni enlaces de Explorer.

| Transacción | Resultado |
|---|---|
| Crear lote Origen 1.200 | Aceptada |
| Emitir 0401 | Aceptada; verificador devuelve `issued` |
| Emitir 0401 por segunda vez | Rechazada; estado original intacto |
| Retirar 0401 con una clave ajena | Rechazada; estado original intacto |
| Depositar lamports de prueba en PDA 0402 antes de emitir | Aceptada; el verificador sigue mostrando que no hay emisión |
| Emitir 0402 prefinanciada | Aceptada; valida creación aun si un tercero transfirió lamports a la dirección |
| Retirar 0402 con el emisor | Aceptada; verificador devuelve `withdrawn` |
| Volver a emitir 0402 | Rechazada; no resucita el registro |

**Qué queda para un demo público:** despliegue Devnet con identidad de prueba dedicada, transacciones confirmadas y enlazadas a Explorer, verificar el QR desde un segundo dispositivo sin Phantom, comprobar la billetera autorizada y registrar qué ocurrió durante el hackatón. LiteSVM no sustituye la prueba de red o interfaz.

Referencias: [Agave v4.3.2](https://github.com/anza-xyz/agave/releases/tag/v4.3.2) · [LiteSVM](https://github.com/LiteSVM/litesvm).
