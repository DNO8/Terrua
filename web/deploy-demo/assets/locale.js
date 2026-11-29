/* UI locale only: receipt bytes, signatures and metadata JSON are never changed. */
(() => {
const esToEn = new Map(Object.entries({
  "Por qué partir en Chile": "Why start in Chile",
  "En 2025, Chile exportó 692 millones de litros de vino por US$1.523 millones. El punto de partida de Terruá son las viñas chilenas que trabajan con embotelladores e importadores: un tercero puede comprobar quién firmó cada etapa sin pedir acceso al sistema de la viña.": "In 2025, Chile exported 692 million liters of wine worth US$1.523 billion. Terruá is starting with Chilean wineries that work with bottlers and importers: an outside party can check who signed each step without asking for access to the winery’s system.",
  "Fuente: Odepa, enero de 2026": "Source: Odepa, January 2026",
  "Fondo:": "Background:",
  "Compara con la prueba de laboratorio": "Compare with the lab run",
  "Explora el NFT de la botella de muestra 0401. Abre cada firma en Solana Explorer y descarga la metadata vinculada a la acuñación.": "Explore the NFT for sample bottle 0401. Open each signature in Solana Explorer and download the metadata linked to the mint.",
  "EL PROBLEMA": "THE PROBLEM",
  "Un historial que no dependa de un solo actor": "A record no single party controls",
  "El origen de un vino suele quedar repartido entre planillas, documentos y sistemas de la viña. Un QR puede mostrar una ficha, pero por sí solo no revela quién aprobó cada etapa ni si la ficha cambió después.": "A wine’s origin is often scattered across spreadsheets, documents and winery systems. A QR code can show a product page, but on its own it cannot tell buyers who signed off on each step or whether the record changed later.",
  "Para quién": "Who it is for",
  "Viñas pequeñas que quieren demostrar procedencia a compradores y distribuidores, especialmente cuando participan distintos productores, embotelladores o verificadores.": "Small wineries that need to show provenance to buyers and distributors, especially when growers, bottlers or verifiers work independently.",
  "Qué agrega Solana": "What Solana adds",
  "Cada participante firma su etapa. El NFT enlaza la botella numerada con esas firmas y con una huella del JSON. Un tercero puede comprobar las transacciones sin pedir acceso al sistema de la viña.": "Each participant signs their own step. The NFT links the numbered bottle to those signatures and a fingerprint of the metadata. Anyone can check the transactions without asking for access to the winery’s system.",
  "Cuándo basta un QR tradicional": "When a traditional QR is enough",
  "Si una sola viña administra todo y sus clientes confían en su registro, un QR y una base de datos son más simples. Terruá aporta cuando otras partes necesitan comprobar el historial por su cuenta. El QR no certifica por sí solo que la botella física sea auténtica.": "If one winery runs the whole process and buyers trust its record, a QR code and a database are simpler. Terruá adds value when other parties need to check the history independently. A QR code alone does not authenticate the physical bottle.",
  "Terruá: del sello en una botella a un registro de origen consultable en Solana.": "Terruá: from the seal on a wine bottle to a verifiable record of origin on Solana.",
  "Terruá / Pasaporte de origen": "Terruá / Origin Passport",
  "Terruá inicio": "Terruá home",
  "Secciones": "Sections",
  "Pasaporte": "Passport",
  "Verificar": "Verify",
  "Preguntas frecuentes": "Frequently asked questions",
  "PASAPORTE DE ORIGEN": "ORIGIN PASSPORT",
  "Cada botella": "Every bottle",
  "tiene": "has a",
  "historia.": "story.",
  "Del viñedo a la botella. Explora cómo se registra el origen de un vino y pruébalo con la botella 0401.": "From vineyard to bottle. See how a wine’s origin is recorded and try it with bottle 0401.",
  "Explorar la demo": "Explore the demo",
  "Comprobar la 0401": "Verify bottle 0401",
  "LOTE DE DEMOSTRACIÓN": "DEMO LOT",
  "IDENTIFICADOR DE EJEMPLO": "SAMPLE SERIAL",
  "Botella": "Bottle",
  "Pausar animación": "Pause animation",
  "Reanudar animación": "Resume animation",
  "PASAPORTE DE MUESTRA": "SAMPLE PASSPORT",
  "La historia de la": "The story of bottle",
  "Elige una etapa para seguir la historia y ver la botella desde otro ángulo.": "Choose a stage to follow the story and see the bottle from another angle.",
  "PRUEBA LOCAL · 4 ETAPAS": "LOCAL TEST · 4 STAGES",
  "LA BOTELLA · VISTA 3D": "THE BOTTLE · 3D VIEW",
  "ORIGEN &nbsp;·&nbsp; MUESTRA": "ORIGIN &nbsp;·&nbsp; SAMPLE",
  "Ilustración de una botella con sello, serie y QR": "Illustration of a bottle with a seal, serial number and QR code",
  "Partes de la botella": "Bottle details",
  "1. Sello": "1. Seal",
  "2. Etiqueta QR": "2. QR label",
  "3. Número de serie": "3. Serial number",
  "Botella Terruá 3D de referencia. Gira con las flechas izquierda y derecha o arrastrando.": "Terruá 3D reference bottle. Rotate using the left and right arrow keys or by dragging.",
  "Girar botella de referencia": "Rotate reference bottle",
  "Girar a la izquierda": "Rotate left",
  "Girar a la derecha": "Rotate right",
  "Serie 0401": "Serial 0401",
  "El número de la botella va al frente.": "The bottle’s serial number goes on the front.",
  "Etiqueta, QR y sello": "Label, QR code and seal",
  "Ver esquema de etiqueta": "View label diagram",
  "Caras de la botella": "Bottle views",
  "Frente · 0401": "Front · 0401",
  "Dorso · QR": "Back · QR",
  "Sello de la cápsula": "Capsule seal",
  "Ver QR de la 0401": "Show the QR code for bottle 0401",
  "Escanea para abrir el verificador.": "Scan to open the verifier.",
  "QR de acceso al verificador de la botella 0401": "QR code for the bottle 0401 verifier",
  "Abrir el verificador de la botella 0401": "Open the verifier for bottle 0401",
  "Arrastra para girar la botella. También puedes pasar al esquema.": "Drag to rotate the bottle. You can also switch to the diagram.",
  "Abrir modelo en Sketchfab.": "Open model on Sketchfab.",
  "Modelo 3D:": "3D model:",
  "de": "by",
  ". Texturas optimizadas y marcadores añadidos por Terruá.": ". Terruá optimized the textures and added the markers.",
  "ORIGEN DE MUESTRA": "SAMPLE ORIGIN",
  "Valle del Maipo": "Maipo Valley",
  "COSECHA": "VINTAGE",
  "De la vendimia a la emisión": "From harvest to mint",
  "Etapas de producción": "Production stages",
  "Anterior": "Back",
  "Siguiente": "Next",
  "Ver NFT y metadata": "View NFT and metadata",
  "Comprobar la botella": "Verify the bottle",
  "CONSULTA SIN BILLETERA": "NO WALLET REQUIRED",
  "Verificar una botella": "Verify a bottle",
  "Prueba con la botella 0401 del lote de muestra.": "Try bottle 0401 from the sample lot.",
  "Número de botella": "Bottle number",
  "Comprobar 0401": "Verify 0401",
  "Comprobar botella": "Verify bottle",
  "Modo demo · Sin conexión a Devnet": "Demo mode · Not connected to Devnet",
  "Herramientas del emisor": "Issuer tools",
  "Solo la billetera autorizada puede registrar el lote, emitir o retirar una botella de demostración.": "Only the authorized wallet can register the lot, issue a demo bottle or revoke it.",
  "Conectar Phantom": "Connect Phantom",
  "Registrar lote": "Register lot",
  "Emitir botella": "Issue bottle",
  "Retirar botella": "Revoke bottle",
  "QR que abre el verificador de esta botella": "QR code for this bottle’s verifier",
  "Abrir verificador": "Open verifier",
  "Programa Terruá desplegado": "Terruá program deployed",
  "El programa Rust está desplegado en Devnet. Este portal no firma transacciones: la emisión y las cuatro firmas de la botella 0401 se muestran como evidencia de una prueba local en LiteSVM.": "The Rust program is deployed on Devnet. This page does not sign transactions. The issuance and four signatures for bottle 0401 are evidence from a local LiteSVM test.",
  "Ver programa en Solana Explorer": "View program in Solana Explorer",
  "Ver transacción de despliegue": "View deployment transaction",
  "SOBRE EL PASAPORTE": "ABOUT THE PASSPORT",
  "¿Qué puedo probar hoy?": "What can I try?",
  "Explora la botella, abre su QR y comprueba que la ficha de la 0401 coincide con el recibo de la prueba local. Los datos son ficticios. Esta vista no confirma una emisión en Devnet.": "Explore the bottle, open its QR code and check that the metadata for bottle 0401 matches the local test receipt. The sample data is fictional. This view does not confirm minting on Devnet.",
  "¿Quién firma cada etapa?": "Who signs at each stage?",
  "En la prueba local, Vendimia, Fermentación, Crianza y Embotellado firman con billeteras distintas. La última transacción registra el embotellado y crea el NFT. La firma identifica la billetera autorizada, no a una persona ni la veracidad de lo declarado.": "In the local test, harvest, fermentation, aging and bottling each use a distinct wallet. The final transaction records bottling and mints the NFT. A signature identifies the authorized wallet, not a person, and does not prove that a claim is true.",
  "¿Qué guarda el NFT y para qué sirve Metaplex?": "What does the NFT record, and what does Metaplex do?",
  "La ficha incluye lote, serie y etapas de producción. El diseño vincula el NFT con la botella y registra una huella digital para detectar cambios en la ficha. Metaplex Core da al NFT un formato que otras herramientas compatibles pueden leer.": "The metadata includes the lot, serial number and production stages. The passport links the NFT to the bottle and records a hash to detect changes to the metadata. Metaplex Core lets compatible tools read the NFT.",
  "¿El QR garantiza que el vino sea auténtico?": "Does the QR code prove the wine is authentic?",
  "No. El QR puede copiarse: solo abre el registro. La serie va al frente y el QR al dorso. Un código oculto bajo la cápsula podría añadir otra comprobación después de abrirla, pero no está implementado. El NFT tampoco acredita propiedad de la botella física.": "No. The QR code can be copied and only opens the record. The serial number goes on the front, and the QR code on the back. A hidden code under the capsule could add a check after opening, but it is not implemented. The NFT does not prove ownership of the physical bottle.",
  "«Wine Bottle», de Sean Thomas, se usa bajo CC BY 4.0. Terruá optimizó las texturas y añadió los marcadores. Fondo": "“Wine Bottle” by Sean Thomas is used under CC BY 4.0. Terruá optimized the textures and added the markers. Background:",
  "de React Bits (": "by React Bits (",
  "licencia": "license",
  "¿Necesito una billetera para consultar?": "Do I need a wallet to verify a bottle?",
  "No. Puedes abrir la demostración, el QR y los comprobantes de laboratorio sin iniciar sesión. La firma de nuevas transacciones no está habilitada en esta edición pública.": "No. You can open the demo, use the QR code, and view the lab receipts without signing in. Signing new transactions is not enabled in this public edition.",
  "¿Puedo revisar las firmas y el archivo original?": "Can I see the signatures and the original file?",
  "Cada etapa muestra su billetera y firma al abrir «Ver firma». Aquí puedes comparar la ficha original con el recibo de laboratorio. No son transacciones de Devnet.": "Each stage shows its wallet and signature when you select “View signature.” Here you can compare the original metadata with the lab receipt. These are not Devnet transactions.",
  "Comparar la huella del JSON": "Verify the JSON hash",
  "Recibo local": "Local receipt",
  "JSON de laboratorio": "Lab JSON",
  "Prototipo de trazabilidad · Lote ficticio · Sin venta ni transferencia de activos": "Traceability prototype · Fictional lot · No sale or transfer of assets",
  "Terruá · Recorrido de acuñación": "Terruá · Mint walkthrough",
  "← Volver a Terruá": "← Back to Terruá",
  "Botella 0401 · Origen 1.200": "Bottle 0401 · Origen 1.200",
  "De la botella al NFT": "From bottle to NFT",
  "Sigue cuatro firmas de producción y comprueba qué datos quedan vinculados al pasaporte al acuñarlo.": "Follow four production signatures and see which details are linked to the passport when it is minted.",
  "Modo laboratorio.": "Lab mode.",
  "El recorrido reproduce una prueba ejecutada en LiteSVM. No firma ni acuña otra vez y no requiere billetera. El": "This walkthrough replays a LiteSVM test. It does not sign or mint again and does not require a wallet. The",
  "programa de Terruá está en Devnet": "Terruá program is on Devnet",
  "; este NFT se creó localmente.": "; this NFT was minted locally.",
  "NFT y metadata": "NFT and metadata",
  "Ilustración del pasaporte de la botella 0401": "Illustration of the passport for bottle 0401",
  "Ilustración de la 0401. El JSON original conserva la URL de laboratorio.": "Illustration of bottle 0401. The original JSON retains the lab URL.",
  "✓ El SHA-256 coincide con el comprobante": "✓ The SHA-256 hash matches the receipt",
  "Etapas registradas": "Recorded stages",
  "NFT de laboratorio comprobado": "Verified lab NFT",
  "En la prueba original, la cuarta firma registró el embotellado y acuñó el NFT de Metaplex Core en la misma transacción.": "In the original test, the fourth signature recorded bottling and minted the Metaplex Core NFT in the same transaction.",
  "Dirección del activo local": "Local asset address",
  "Firma local de embotellado y acuñación": "Local bottling and mint signature",
  "Ver huella SHA-256 y JSON original": "View SHA-256 hash and original JSON",
  "Esta huella se calculó sobre el archivo exacto de la prueba. Comprueba que los datos no cambiaron; no certifica el vino físico.": "This hash was computed from the exact test file. It verifies that the data has not changed; it does not certify the physical wine.",
  "Contenido JSON original": "Original JSON contents",
  "Descargar metadata": "Download metadata",
  "Descargar comprobante": "Download receipt",
  "Recorre las firmas": "Explore the signatures",
  "Comprobando el recibo y el JSON…": "Checking the receipt and JSON…",
  "Cuatro firmas de prueba": "Four test signatures",
  "Empezar recorrido": "Start walkthrough",
  "Reiniciar": "Restart",
  "Ver la otra ejecución local": "View the other local test",
  "Código en GitHub": "Code on GitHub",
  "Terruá · Prueba de cuatro firmas": "Terruá · Four-signature test",
  "De cuatro firmas a un NFT": "From four signatures to one NFT",
  "Recorre una prueba ejecutada en LiteSVM con el programa Terruá y Metaplex Core. Cada etapa se firmó con una billetera de prueba distinta.": "Explore a LiteSVM test using the Terruá program and Metaplex Core. Each stage was signed with a different test wallet.",
  "Prueba local, no Devnet.": "Local test, not Devnet.",
  "Esta página muestra los comprobantes de esa ejecución. No pide una billetera ni envía transacciones nuevas.": "This page shows receipts from that test. It does not ask for a wallet or send new transactions.",
  "Cargando el recibo…": "Loading the receipt…",
  "Siguiente etapa": "Next stage",
  "Volver a empezar": "Start over",
  "NFT acuñado en el laboratorio": "NFT minted in the lab",
  "Dirección del activo Metaplex Core": "Metaplex Core asset address",
  "SHA-256 de la metadata verificada": "Verified metadata SHA-256 hash",
  "Ver código integrado": "View merged code",
  "Vendimia": "Harvest",
  "Fermentación": "Fermentation",
  "Crianza": "Aging",
  "Embotellado": "Bottling",
  "Vendimia manual": "Hand harvesting",
  "Fermentación en acero": "Stainless steel fermentation",
  "Crianza en barrica": "Barrel aging",
  "Embotellado y etiqueta": "Bottling and labeling",
  "La uva se cosecha y se registra en un lote de origen. Fecha y región son de muestra.": "Grapes are harvested and recorded in an origin lot. The date and region are examples.",
  "El emisor registra el método de fermentación del lote en estanques de acero inoxidable.": "The issuer records that the lot was fermented in stainless steel tanks.",
  "La ficha de producción anota el fin de la crianza en barrica para este lote de demostración.": "The production record notes when barrel aging ended for this demo lot.",
  "Se asigna el número 0401. El código QR impreso abriría el verificador público de esa botella.": "The bottle is assigned number 0401. The printed QR code would open its public verifier.",
  "Equipo de vendimia": "Harvest team",
  "Equipo de enología": "Winemaking team",
  "Equipo de bodega": "Cellar team",
  "Equipo de embotellado y etiquetado": "Bottling and labeling team",
  "LA BOTELLA · ESQUEMA": "THE BOTTLE · DIAGRAM",
  "BOTELLA 3D · REFERENCIA TERRUÁ": "3D BOTTLE · TERRUÁ REFERENCE",
  "BOTELLA 3D · MODELO SKETCHFAB": "3D BOTTLE · SKETCHFAB MODEL",
  "Volver a la vista 3D": "Return to 3D view",
  "Modelo de referencia Terruá. Arrastra para girar.": "Terruá reference model. Drag to rotate.",
  "Aquí puedes explorar el sello, la etiqueta y el número de serie ilustrados.": "Explore the illustrated seal, label and serial number.",
  "Modelo original de Sketchfab con etiquetas de demostración de Terruá. Arrastra para girarlo.": "Original Sketchfab model with Terruá demo labels. Drag to rotate.",
  "Aquí iría el código oculto. Aún no se verifica.": "The hidden code would go here. It is not verified yet.",
  "Abre el registro de la botella.": "Opens the bottle record.",
  "La botella acompaña el recorrido de producción.": "The bottle follows the production walkthrough.",
  "Rol de ejemplo:": "Example role:",
  "Acción: registrar el embotellado y acuñar el NFT en una sola transacción.": "Action: record bottling and mint the NFT in one transaction.",
  "Acción: registrar esta etapa en una transacción propia.": "Action: record this stage in a separate transaction.",
  "Ver firma de laboratorio": "View lab signature",
  "Billetera del rol (prueba):": "Test wallet for this role:",
  "Copiar dirección": "Copy address",
  "Firma de laboratorio (no Devnet):": "Lab signature (not Devnet):",
  "Copiar firma": "Copy signature",
  "Copiado": "Copied",
  "Selecciona y copia el texto": "Select and copy the text",
  "El recibo local no está disponible en este momento.": "The local receipt is currently unavailable.",
  "No pudimos cargar la bitácora de muestra. El verificador sigue disponible.": "The sample production log could not be loaded. The verifier is still available.",
  "Comparando el archivo archivado…": "Checking the archived file…",
  "No pudimos comprobar el archivo local. No se mostrará como verificado.": "The local file could not be verified. It will not be shown as verified.",
  "Ver transacción en Solana Explorer": "View transaction in Solana Explorer",
  "Ver cuenta en Solana Explorer": "View account in Solana Explorer",
  "Consulta en Solana Devnet": "Verifying on Solana Devnet",
  "Consultar en Devnet": "Verify on Devnet",
  "Usa un número del 1 al 1200.": "Use a number from 1 to 1200.",
  "Escribe un número de botella entre 1 y 1200.": "Enter a bottle number from 1 to 1200.",
  "No se pudo comprobar la ficha de muestra. Inténtalo de nuevo.": "The sample metadata could not be verified. Try again.",
  "No se encontró el lote en Devnet. Todavía no se puede verificar esta botella.": "The lot was not found on Devnet. This bottle cannot be verified yet.",
  "No se pudo validar el registro. Revisa que Devnet esté disponible e inténtalo otra vez.": "The record could not be verified. Check that Devnet is available and try again.",
  "No se detectó Phantom. Usa un navegador con la extensión oficial.": "Phantom was not detected. Use a browser with the official extension.",
  "Emisor autorizado.": "Authorized issuer.",
  "No estás conectado como emisor.": "You are not connected as the issuer.",
  "Emisor autorizado. Las transacciones son solo para Solana Devnet.": "Authorized issuer. Transactions are on Solana Devnet only.",
  "Esta billetera no es el emisor configurado.": "This is not the configured issuer wallet.",
  "No se conectó la billetera.": "The wallet was not connected.",
  "Escribe el número de botella en el verificador primero.": "Enter the bottle number in the verifier first.",
  "Preparando transacción de Devnet…": "Preparing Devnet transaction…",
  "Enviada a Devnet. Esperando confirmación final…": "Sent to Devnet. Waiting for final confirmation…",
  "Devnet rechazó la transacción. El cambio no se aplicó.": "Devnet rejected the transaction. The change was not applied.",
  "Transacción finalizada en Devnet.": "Transaction finalized on Devnet.",
  "No se pudo confirmar el resultado desde aquí. Revisa la transacción antes de reintentar.": "The result could not be confirmed here. Check the transaction before trying again.",
  "Ese registro ya existe. No se emitió un duplicado.": "This record already exists. No duplicate was issued.",
  "La operación no se confirmó. Revisa la billetera, el saldo de prueba y la configuración de Devnet.": "The operation was not confirmed. Check your wallet, test balance and Devnet settings.",
  "Registrar embotellado y acuñar NFT": "Record bottling and mint the NFT",
  "todavía no firmada": "not signed yet",
  "Enviando solo la etapa seleccionada…": "Sending only the selected stage…",
  "Comprobando el historial en Devnet…": "Checking the Devnet history…",
  "Sesión cerrada. El historial en Solana no cambia.": "Session closed. Solana history remains unchanged.",
  "Invitación inválida o vencida. Verifica el código e inténtalo de nuevo.": "The invite is invalid or expired. Check the code and try again.",
  "La etapa ya cambió o no puede iniciarse. Comprueba el estado antes de continuar.": "The stage has already changed or cannot be started. Check the status before continuing.",
  "Hay demasiadas solicitudes. Espera y vuelve a comprobar el estado.": "Too many requests. Wait and check the status again.",
  "No se pudo confirmar el estado. Usa Comprobar estado antes de intentar otra firma.": "The status could not be confirmed. Check the status before attempting another signature.",
  "Hay una firma pendiente. Usa Comprobar estado; no vuelvas a firmar.": "A signature is pending. Check the status; do not sign again.",
  "Ingresa el código privado de 64 caracteres.": "Enter the 64-character private code.",
  "Lote": "Lot",
  "Origen de muestra": "Sample origin",
  "Valle del Maipo, Chile": "Maipo Valley, Chile",
  "Valle del Maipo / Chile": "Maipo Valley / Chile",
  "Cosecha": "Vintage",
  "Añada": "Vintage",
  "Zona ilustrativa": "Sample region",
  "Pasaporte de prueba. Describe un proceso de producción ficticio; no certifica vino ni titularidad.": "Test passport for a fictional production process. It does not certify wine or ownership.",
  "Pasaporte coleccionable de una botella de muestra de Origen 1.200, con cuatro etapas ilustrativas de producción. No representa vino físico ni otorga propiedad o derechos de rescate.": "Collectible passport for an Origen 1.200 sample bottle, with four illustrative production stages. It does not represent physical wine or grant ownership or redemption rights.",
  "✓ Mostrada": "✓ Shown",
  "Pendiente": "Pending",
  "Billetera:": "Wallet:",
  "Firma local:": "Local signature:",
  "4 de 4 firmas. La acuñación local está registrada.": "4 of 4 signatures. The local mint is recorded.",
  "Ver acuñación y firma final": "View mint and final signature",
  "Recorrido completo": "Walkthrough complete",
  "No se pudo comprobar la evidencia. El recorrido queda deshabilitado; recarga la página para volver a intentar.": "The evidence could not be verified. The walkthrough is disabled; reload to try again.",
  "4 de 4 firmas verificadas en la ejecución local.": "4 of 4 signatures verified in the local test.",
  "No se pudo comprobar el recibo. El recorrido queda deshabilitado.": "The receipt could not be verified. The walkthrough is disabled.",
  "ORIGEN  ·  MUESTRA": "ORIGIN  ·  SAMPLE",
  "ORIGEN · MUESTRA": "ORIGIN · SAMPLE"
}));
[
  ['Activar animación','Enable animation'],
  ['Descargar Phantom','Download Phantom'],
  ['Esta demo solo incluye la botella 0401.','This demo only includes bottle 0401.'],
  ['Comprobando la ficha de muestra…','Checking the sample metadata…'],
  ['0401 · La ficha coincide con el recibo de prueba local.','0401 · The metadata matches the local test receipt.'],
  ['Ver sus cuatro etapas','View all four stages'],
  ['Etiqueta QR','QR label'],
  ['Vista general','Overview'],
  ['Vista lateral','Side view'],
  ['QR al dorso','QR on the back'],
  ['confirmada','confirmed'],
  ['pendiente','pending'],
  ['finalizada','finalized'],
].forEach(([es,en])=>esToEn.set(es,en));
const enToEs = new Map([...esToEn].map(([es,en])=>[en,es]));
// Canonical identifiers/links are not translated. Regional formatting is display-only.
const stages = new Map([['vendimia','harvest'],['fermentación','fermentation'],['crianza','aging'],['embotellado','bottling']]);
const rolePart = '(vendimia|fermentación|crianza|embotellado)';
const dyn = [
  [/^Etapa (\d+) de 4$/,(_,n)=>`Stage ${n} of 4`],
  [/^Etapas finalizadas en Devnet: (\d+) de 4\.$/,(_,n)=>`Stages finalized on Devnet: ${n} of 4.`],
  [/^Las cuatro etapas están finalizadas\. Activo NFT: (.+)$/,(_,asset)=>`All four stages are finalized. NFT asset: ${asset}`],
  [/^Firmas mostradas: (\d+) de 4\.$/,(_,n)=>`Signatures shown: ${n} of 4.`],
  [/^(\d+) de 4 firmas mostradas\.$/,(_,n)=>`${n} of 4 signatures shown.`],
  [/^Rol de ejemplo: (.+)\.$/,(_,role)=>`Example role: ${(esToEn.get(role)||role).toLowerCase()}.`],
  [/^((?:\d{1,2}(?: \/ | · |\. ))?)(Vendimia(?: manual)?|Fermentación(?: en acero)?|Crianza(?: en barrica)?|Embotellado(?: y etiqueta)?)( · \d{4}-\d{2}-\d{2})?$/,(_,lead,stage,date)=>lead+(esToEn.get(stage)||stage)+(date||'')],
  [new RegExp('^Ver (firma|comprobante) de '+rolePart+'$'),(_,kind,role)=>`View ${stages.get(role)} ${kind==='firma'?'signature':'receipt'}`],
  [new RegExp('^Firmar '+rolePart+'$'),(_,role)=>`Sign ${stages.get(role)}`],
  [new RegExp('^Ver transacción de '+rolePart+' en Solana Explorer$'),(_,role)=>`View ${stages.get(role)} transaction in Solana Explorer`],
  [/^El JSON coincide con el recibo de cuatro roles \(SHA-256 (.+)\)\. No valida una emisión en Devnet\.$/,(_,hash)=>`The JSON matches the four-role receipt (SHA-256 ${hash}). This does not verify a mint on Devnet.`],
  [/^Consultando #(\d+) en Solana Devnet…$/,(_,n)=>`Looking up #${n} on Solana Devnet…`],
  [/^Registro emitido: botella #(\d+) · (.+)\.$/,(_,n,lot)=>`Record issued: bottle #${n} · ${lot}.`],
  [/^Registro retirado: botella #(\d+)\. No figura como emitida vigente\.$/,(_,n)=>`Record revoked: bottle #${n}. It is no longer listed as issued.`],
  [/^No hay un registro emitido para la botella #(\d+)\.$/,(_,n)=>`No record has been issued for bottle #${n}.`],
];
let language='en';
try { if(localStorage.getItem('terrua.locale')==='es') language='es'; } catch {}
const store = new WeakMap();
const attributes=['aria-label','alt','placeholder'];
const noTranslate='pre, code, script, style, [data-locale-toggle], [translate="no"], [lang="en"][data-evidence]';
function translate(value,lang) {
  const key=value.trim();
  if(!key) return value;
  let next=lang==='es'?enToEs.get(key):esToEn.get(key);
  if(!next && lang==='en') {
    const rule=dyn.find(([rx])=>rx.test(key));
    if(rule) next=key.replace(...rule);
  }
  return next ? value.replace(key,()=>next) : value;
}
function render(value, identity, prop, set) {
  let cache=store.get(identity);
  if(!cache) store.set(identity,cache=new Map());
  const prior=cache.get(prop);
  const src=prior&&prior.output===value?prior.source:value;
  const output=translate(src,language);
  cache.set(prop,{source:src,output});
  if(output!==value) set(output);
}
function text(node) {
  if(node.parentElement?.closest(noTranslate)) return;
  const date=node.parentElement;
  if(date?.tagName==='TIME' && /^\d{4}-\d{2}-\d{2}$/.test(date.dateTime)) {
    const formatted=new Intl.DateTimeFormat(language==='en'?'en-US':'es-CL',{year:'numeric',month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(date.dateTime+'T00:00:00Z'));
    if(node.data!==formatted) node.data=formatted;
    return;
  }
  render(node.data,node,0,output=>{node.data=output});
}
function attrs(node) {
  if(node.closest(noTranslate)) return;
  for(const attr of attributes) {
    const value=node.getAttribute(attr);
    if(value) render(value,node,attr,output=>node.setAttribute(attr,output));
  }
  if(node.matches('meta[name="description"]')) {
    render(node.content,node,'content',output=>{node.content=output});
  }
}
function walk(node) {
  if(node.nodeType===Node.TEXT_NODE) { text(node); return; }
  if(node.nodeType!==Node.ELEMENT_NODE||node.closest(noTranslate)) return;
  attrs(node);
  const walker=document.createTreeWalker(node,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
  for(let child; (child=walker.nextNode());) {
    if(child.nodeType===Node.TEXT_NODE) text(child); else attrs(child);
  }
}
function refresh() {
  document.documentElement.lang=language;
  walk(document.documentElement);
  const button=document.querySelector('[data-locale-toggle]');
  if(button) {
    const next=language==='en'?'es':'en';
    button.textContent=next.toUpperCase();
    button.lang=next;
    button.setAttribute('aria-label',next==='es'?'Cambiar a español':'Switch to English');
  }
}
document.querySelector('[data-locale-toggle]')?.addEventListener('click',()=>{
  language=language==='en'?'es':'en';
  try { localStorage.setItem('terrua.locale',language); } catch {}
  refresh();
});
refresh();
new MutationObserver(records=>{
  for(const record of records) {
    if(record.type==='characterData') text(record.target);
    else if(record.type==='attributes') attrs(record.target);
    else record.addedNodes.forEach(walk);
  }
}).observe(document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});
})();
