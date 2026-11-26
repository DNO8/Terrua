# Terruá · Pasaporte del vino (Solana)

**Origen 1.200:** un QR por botella abre un verificador público. Un emisor autorizado registra el lote y emite o retira el registro de cada botella. El público consulta el registro sin instalar una wallet. Es una demostración de trazabilidad, no una certificación del vino físico, de su propiedad ni un activo financiero.

**Estado:** implementación inicial; no hay dirección de contrato o despliegue Devnet registrado en este repo. La web muestra un estado no configurado si faltan direcciones y nunca simula una verificación exitosa.

## Declaración para Dev3pack

- **Previo al kickoff (26 de noviembre de 2026 UTC):** diseño, programa inicial nativo Rust para Solana, interfaz QR/Phantom, manifiesto de ejemplo y pruebas locales en este repositorio. Asistencia de IA utilizada para la implementación y revisión.
- **Referencia previa:** existió Terruá Passport para Stellar en un repositorio independiente. Del anterior se retoma la idea de trazabilidad del vino; no se incorporó código, claves, datos, diseño ni imágenes de ese repositorio. Origen 1.200 es un lote ficticio.
- **Construido durante Dev3pack (a completar):** registrar cambios y pruebas hechos entre el kickoff y el cierre, con sus commits; añadir programa y transacciones Devnet verificadas, demo en vivo, enlace público del repo y video de menos de 3 minutos.
- [FAQ global](https://hack.dev3pack.xyz/faq) · [Evento Chile](https://luma.com/ovbwi0fj)

## Arquitectura

- Programa Rust en `programs/terrua`. El PDA de lote deriva de `terrua-lot-v1 + issuer + lotIdLE16`. El PDA de botella deriva de `terrua-bottle-v1 + lotPDA + serialLE16`. La cuenta del lote contiene el hash SHA-256 del manifiesto de muestra, capacidad y clave pública del emisor. Solo el emisor que creó el lote puede emitir o retirar botellas de ese lote. Una persona ajena podría crear su propio lote bajo otro PDA: el verificador confía en el programa y emisor configurados por Terruá, no en claves venidas en el QR.
- Alta única por número entre 1 y la capacidad declarada. Rechaza intentos duplicados y retiros repetidos; un retiro no elimina historial ni permite volver a emitir un número. El programa no maneja venta de tokens, NFTs transferibles o transferencias de fondos entre usuarios: las operaciones de escritura sí pagan comisión y depósito de cuentas Devnet.
- La web deriva las dos cuentas localmente, las consulta juntas con compromiso `finalized` y valida dueño de programa, formato, emisor, lote, huella del manifiesto y número antes de mostrar un resultado. Si falla la red, no presenta el registro como verificado.
- El QR contiene exclusivamente un enlace HTTPS del verificador y un número público de botella. No contiene identidad del comprador, claves, coordenadas ni número de teléfono. El manifiesto de origen se mantiene fuera de la cadena; su huella se valida en la consulta. Un QR copiado sigue siendo un QR válido para el mismo registro: un futuro piloto físico necesitaría sello inviolable, códigos de un solo uso o un mecanismo de autenticación comparable.
- El panel de la viña solo se habilita al conectar la dirección pública del emisor con Phantom. Las transacciones se construyen y envían a la RPC oficial de **Devnet**, se espera confirmación final y se enlazan a Solana Explorer. La clave privada nunca se solicita ni se guarda.

## Ejecutar y probar

Requiere Node.js ≥22 y Rust. No copies claves privadas a variables Vite.

```sh
cargo test --locked --workspace   # tests nativos del programa; no son prueba de despliegue
cd web
npm ci
npm test
npm run dev
npm run build
```

### Publicación Devnet y demostración

1. Con Agave/Solana CLI y herramientas SBF compatibles, ejecutar `cargo build-sbf -- --locked` y validar el binario con un validador local antes de desplegar. Registrar versiones de herramientas.
2. Usar dos identidades **solo Devnet**: identificador de programa gestionado por su responsable y wallet Phantom del emisor. Mantener sus claves fuera del repositorio. Usar SOL de prueba y fijar Devnet explícitamente al ejecutar `solana --url devnet program deploy --program-id <archivo-programa-local> target/deploy/terrua_program.so`. Revisar y registrar autoridad de actualización; no asumir inmutabilidad.
3. Configurar `VITE_TERRUA_PROGRAM_ID` y `VITE_TERRUA_ISSUER` a partir de direcciones públicas (ver `web/.env.example`). Configurar Phantom en Devnet y regenerar build antes de publicar como sitio estático HTTPS. No publicar código ni demo como entrega hasta revisar licencias y evidencia de pruebas.
4. En la web el emisor registra el lote, emite `0401` y prueba que la segunda emisión falla sin duplicar estado. Escanear el QR mostrado con un segundo dispositivo sin wallet y comprobar el registro y enlace a la cuenta. Emitir y retirar `0402`; comprobar que aparece retirado. Revisar también una botella sin emitir, fuera de rango, un emisor no autorizado y un error RPC.
5. Grabar 80–120 s: problema físico y límite del QR (15 s), emisión y Explorer (30 s), escaneo desde otro dispositivo (25 s), intento duplicado y retiro (25 s), cierre con enlace al repo (10 s). El visual de portada ambienta; no se debe ofrecer como prueba.

## Alcance que se dejó fuera

Sin venta, alcohol real, piloto con viña, custodia, acreditación de procedencia física, NFT especulativo, ni conexión con Stellar. Sin datos privados. Un piloto real requiere acuerdo con viña, evidencia confiable de fabricación y etiquetado, y decisión explícita sobre actualización y gobernanza del programa.
