# Cuatro wallets hasta el NFT

Las cuatro etapas de **Origen 1.200 · botella 0401** van en orden: Vendimia manual, Fermentación en acero, Crianza en barrica y Embotellado. Cada etapa tiene una wallet distinta como autoridad. Los datos de producción son sintéticos; ni una firma ni el NFT certifican una botella física.

## Protocolo

1. El emisor crea el lote, emite la botella y registra **una vez** las cuatro direcciones elegibles mediante `configureRoles(config, serial, roles, payer?)`. La historia PDA deriva de `terrua-history-v1 + Bottle PDA`. Solo el emisor puede configurarla; la wallet de pagos puede ser distinta y cubrir comisiones y depósito sin tener autoridad sobre las etapas.
2. El dApp calcula cada SHA con `stageMessage(config, serial, stage, record, manifestHash)` de `web/src/production.js`. La lista y las fechas de demo están en `PRODUCTION_STEPS`. El programa verifica firma de rol, orden y estado activo de la botella, y conserva la huella de cada etapa. Rechaza firmantes fuera de rol, duplicados y saltos.
3. Etapas 1–3: `buildStage(config, serial, stage, sha256Bytes, {actor})` en una transacción por etapa, con firma de su wallet. El sponsor puede pagar sin actuar como rol.
4. Para la etapa 4, el JSON exacto de metadatos debe estar listo en una URI HTTPS autorizada. `buildStage(config, serial, 4, digest, {actor, payer, asset, metadataSha256})` debe ir **inmediatamente seguido** por un `CreateV2` oficial de Metaplex Core para el mismo asset en la misma transacción. El programa Solana comprueba eso y que las posiciones de autoridad/pagador/propietario inicial/autoridad de actualización coincidan con embotellado/sponsor/emisor/emisor respectivamente. El asset nuevo también firma como cuenta nueva. No hay un quinto rol o una firma de mensaje de usuario. Si falla el mint, se revierte la etapa de embotellado.
5. El JSON incluye `terrua.production.history`, los cuatro `commitments`, `aggregate_sha256` y `role_wallets`. El verificador rederiva hashes y compara el SHA-256 de los bytes exactos con el historial y con el atributo Core. El asset Core inicia bajo propiedad del emisor, con `ImmutableMetadata` y sin regalías. Un NFT sin la asociación canónica que otro emisor copie no cuenta. Usar `verifyStagedBinding` para verificar el asset; estado de la botella se obtiene del PDA original y puede pasar a retirado sin borrar el NFT.

La preparación y custodia de identidades del backend, su autenticación de demo y la publicación de la URI están fuera de este PR de protocolo. Un backend nunca debe ofrecer un firmador arbitrario, usar wallets personales ni representar a una viña real sin autorización.

## Prueba sin fondos

Con las herramientas de [Metaplex Core](METAPLEX-PASSPORT.md):

```bash
cargo build-sbf -- --locked
npm --prefix nft run test:production -- /ruta/mpl_core_program.so
```

El ensayo usa el SBF Rust y el binario oficial Core 0.15.3 verificado por SHA-256, con firmas efímeras y sin RPC. Comprueba que cuatro wallets diferentes firmen, que el sponsor sea distinto y que ni el sponsor ni un rol equivocado puedan registrar otra etapa. El hash archivado y el atributo Core de metadata se verifican por separado. Incluye rechazo de reconfiguración, cierre sin Core, rollback por un error real del mint y detección de metadatos alterados.

El JSON `metadata/origen-1200-0401.production-local-receipt.json` es de LiteSVM, no es Solana Devnet y no tiene enlaces de Explorer. Para un demo Devnet falta publicación autorizada de metadata/arte, saldo de prueba y desplegar este SBF; no gastar SOL real.
