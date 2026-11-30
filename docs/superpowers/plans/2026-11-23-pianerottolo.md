# Il Pianerottolo — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** construir la PWA de residentes y estudio, la vitrina pública con prueba gratuita y aviso por Telegram, y un único backend Supabase con aislamiento por edificio demostrado por tests.

**Architecture:** monorepo con npm workspaces.
- `apps/pianerottolo`: Vite + React, PWA.
- `apps/vetrina`: Astro en modo SSR con el adapter de Node.
- `supabase/`: migraciones con esquema, RLS, storage y funciones SQL.

Toda la seguridad la aplica Postgres (RLS). La vitrina lee `pagina_pubblica` en cada petición. Los avisos de avería pasan por una cola en IndexedDB con UUID generados en el cliente.

**Tech Stack:** versiones comprobadas en npm el 2026-11-23:
- Node 24, npm 11, Docker 29;
- supabase CLI 3.3.0, @supabase/supabase-js 2.119.2;
- vite 8.3.8, react 19.3.1, @vitejs/plugin-react 6.3.0, vite-plugin-pwa 2.0.0;
- astro 7.4.13, @astrojs/node 11.1.14;
- vitest 5.1.1, jsdom 31.0.1, @testing-library/react 16.3.3, fake-indexeddb 6.2.8;
- idb 8.0.4, qrcode 1.5.4, concurrently 10.0.7;
- área del estudio (Task 6b, comprobadas el 2026-11-30): lucide-react 1.84.0, @fontsource-variable/inter 5.3.0, @radix-ui/react-dialog 1.3.1, sonner 2.0.8.

**Spec:** `docs/superpowers/specs/2026-11-23-pianerottolo-design.md`

## Global Constraints

- **Metodología** (spec §8): el usuario no escribe código. Al final de cada tarea hay que parar, enseñar el diff, explicarlo y esperar su visto bueno antes del commit. Prohibido borrar, debilitar o saltarse (`skip`) un test para llegar al verde.
- **Registro IA**: añadir una entrada en `docs/registro-ia.md` en cada tarea con lo que propuso la IA, lo que rechazó el usuario, los errores detectados y qué se verificó a mano.
- **Versiones**: exactamente las de la Tech Stack, fijadas sin `^` en los `package.json`.
- **Idioma**: los textos de la interfaz en italiano; los mensajes de commit y la documentación técnica en español.
- **Accesibilidad para residentes**: texto base ≥ 18 px, objetivos táctiles ≥ 48 px, contraste AA, iconos siempre acompañados de texto y sin menú hamburguesa.
- **Fotos**: de 1 a 6 por aviso, lado mayor 1600 px, JPEG con calidad 0,7. La descripción tiene como máximo 280 caracteres.
- **Signed URL de los documentos**: 60 segundos.
- **Franjas de precio**: `fino_50` (1–50), `51_150` (51–150), `oltre_150` (≥ 151).
- **Puertos**: PWA 5173, vitrina 4321.
- **Background Sync**: no usarlo. Los reintentos de envío dependen de abrir la app, del evento `online` y de un intervalo de 15 segundos.
- **Email sintético de los residentes**: `${codice}@residenti.pianerottolo.local`.
- **URL del QR**: `/entra#c=${codice}.${segreto}`.

## Review Focus

1. **Foto que el navegador no consigue decodificar** (HEIC u otro formato): no se pierde. Se pone en la cola el original sin comprimir. Test en la Task 5.
2. **IndexedDB no disponible** (navegación privada o cuota agotada): el residente ve un error claro y la app **no** dice «inviato». Test en la Task 5 (`accoda` lanza `CodaNonDisponibile`).
3. **Teléfono escrito de formas distintas en la vitrina** (`+39 333 1234567`, `333-1234567`, `0303456789`): se acepta. Texto basura o menos de 6 cifras: se rechaza con un mensaje. Test en la Task 9.
4. **Número de condominios en los límites** (50/51, 150/151, 0, negativo, vacío): franja correcta o error. Test en la Task 9.
5. **Residente con pisos en dos edificios**: ve los documentos de los dos, y al enviar un aviso elige el edificio solo si tiene más de uno. Test en la Task 2 (aislamiento) y en la Task 6.

---

### Task 1: Monorepo, Supabase local y comandos del README

**Files:**
- Create: `package.json` (workspaces `apps/*`; scripts `setup`, `dev`, `test`, `env`)
- Create: `supabase/config.toml` (con `npx supabase init`)
- Create: `scripts/env.mjs`
- Create: `.gitignore`, `.nvmrc` (`24`), `README.md` (esqueleto), `docs/registro-ia.md`
- Create: `apps/pianerottolo/` (con `npm create vite@latest`, plantilla `react-ts`) y `apps/vetrina/` (con `npm create astro@latest`, plantilla minimal, TypeScript strict)

**Interfaces:**
- Produces:
  - `scripts/env.mjs` lee `npx supabase status -o json` y escribe:
    - `apps/pianerottolo/.env.local` con `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`;
    - `apps/vetrina/.env` con `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, y conserva `TELEGRAM_BOT_TOKEN` y `TELEGRAM_CHAT_ID` si ya existen;
    - `.env.test` en la raíz con las mismas tres claves de Supabase.
  - Scripts de la raíz:
    - `npm run setup` = `npx supabase start && npx supabase db reset && node scripts/env.mjs && node scripts/seed.mjs`;
    - `npm run dev` = `concurrently` de las dos apps;
    - `npm test` = `vitest run` (configuración raíz con `projects`).

- [ ] **Step 1:** crear el `package.json` raíz y las dos apps con las versiones exactas, y `npx supabase init`.
- [ ] **Step 2:** comprobar los nombres reales de los campos en `npx supabase status -o json` con la CLI 3.3.0. Pueden ser `ANON_KEY`/`SERVICE_ROLE_KEY` o `PUBLISHABLE_KEY`/`SECRET_KEY`. `env.mjs` lee los que existan. Anotar el resultado en `docs/registro-ia.md`.
- [ ] **Step 3:** escribir `scripts/env.mjs`. Mientras no exista `seed.mjs`, el script `setup` lo omite.
- [ ] **Step 4:** verificar. Ejecutar `npm install && npm run setup && npm run dev` y abrir `http://localhost:5173` y `http://localhost:4321`. Resultado esperado: las dos páginas por defecto cargan y existen los tres archivos `.env`.
- [ ] **Step 5:** parar para la revisión del usuario y luego hacer commit: `chore: monorepo con PWA Vite, vitrina Astro y Supabase local`.

### Task 2: Esquema, RLS, storage y tests de aislamiento (V3)

**Files:**
- Create: `supabase/migrations/20261123000001_schema.sql`, con las tablas de spec §7.2 y los enum `ruolo`, `tipo_documento`, `stato_segnalazione`.
- Create: `supabase/migrations/20261123000002_rls.sql`, con las funciones, las políticas, los buckets y la política de storage.
- Create: `supabase/migrations/20261123000003_funzioni.sql`, con el trigger de fechas de estado y `rigenera_codice`.
- Create: `supabase/seed.sql`, con los edificios, la fila de `pagina_pubblica` y las `residenze` (por codice).
- Create: `scripts/seed.mjs`, que crea los usuarios auth con secretos fijos, los `profili` y los PDF en storage, y escribe `CREDENZIALI.md`.
- Create: `tests/aislamiento.test.ts`, `tests/helpers.ts`.

**Interfaces:**
- Produces, en SQL:
  - `profili.codice text unique` (ej. `ROSSI01`);
  - `es_staff() returns boolean` y `palazzine_mie() returns setof uuid`, ambas `security definer stable`;
  - `rigenera_codice(p_user uuid) returns text`: solo staff. Genera 24 bytes hex con `gen_random_bytes`, actualiza `auth.users.encrypted_password = crypt(segreto, gen_salt('bf'))`, borra `auth.sessions` de ese usuario y devuelve el secreto;
  - trigger `before update on segnalazioni`: al pasar a `presa_in_carico` rellena `presa_in_carico_at = now()`, al pasar a `chiusa` rellena `chiusa_at = now()`;
  - buckets privados `documenti` (`{palazzina_id}/{doc_id}.pdf`) y `foto` (`{palazzina_id}/{segnalazione_id}/{foto_id}.jpg`).
- Produces, en TypeScript: `tests/helpers.ts` → `clienteResidente(codice: string): Promise<SupabaseClient>`, `clienteStaff(email: string): Promise<SupabaseClient>`, `clienteAnon(): SupabaseClient`, `SEGRETI` (los secretos fijos del seed).
- Datos del seed:
  - edificios `Via Milano 12`, `Viale Venezia 45` y `Via Gramsci 3`;
  - residentes `ROSSI01` (Milano), `BIANCHI01` (Venezia), `VERDI01` (Milano + Gramsci) y uno más por edificio;
  - staff: `sara@studiomarelli.it` (dipendente) y `giancarlo@studiomarelli.it` (titolare).

- [ ] **Step 1: escribir los tests que fallan** en `tests/aislamiento.test.ts`:
  - `residente vede solo documenti della sua palazzina`: todos los `palazzina_id` de la lista son de Milano.
  - `select per id di un documento di un'altra palazzina → vuoto`.
  - `createSignedUrl su percorso di altra palazzina → errore`.
  - `insert segnalazione su altra palazzina → errore`.
  - `residente non può cambiare lo stato di una segnalazione`.
  - `residente in due palazzine vede i documenti di entrambe` (VERDI01).
  - `anon non legge richieste_prova; anon legge pagina_pubblica`.
  - `residente non può modificare pagina_pubblica; titolare sì; dipendente no`.
  - `staff: cambio stato a presa_in_carico imposta presa_in_carico_at`.
  - `rigenera_codice: il vecchio segreto non entra più, il nuovo sì; un residente non può chiamarla`.
- [ ] **Step 2:** ejecutar `npm test -- aislamiento`. Resultado esperado: FAIL (las tablas no existen).
- [ ] **Step 3:** escribir las tres migraciones, `seed.sql` y `seed.mjs`. Añadir `seed.mjs` al script `setup`.
- [ ] **Step 4:** ejecutar `npm run setup && npm test -- aislamiento`. Resultado esperado: todos en PASS. Además, una prueba a mano con `curl` y el JWT de ROSSI01 contra `/rest/v1/documenti?id=eq.<id de Venezia>` debe devolver `[]`. Guardar el comando y la salida en `docs/registro-ia.md`: es la evidencia para la pregunta 2 de la ficha.
- [ ] **Step 5:** revisión del usuario, en particular de cada política RLS explicada en lenguaje sencillo. Después, commit: `feat(db): esquema, RLS por palazzina y tests de aislamiento`.

### Task 3: Shell de la PWA y acceso (QR + staff)

**Files:**
- Create: `apps/pianerottolo/src/lib/supabase.ts`, `src/lib/accesso.ts`, `src/lib/accesso.test.ts`
- Create: `src/pages/Entra.tsx`, `src/pages/LoginStudio.tsx`, `src/App.tsx` (enrutado por rol), `src/stili.css` (tokens de accesibilidad)
- Modify: `apps/pianerottolo/vite.config.ts` (`VitePWA` con manifest «Il Pianerottolo», `registerType: 'autoUpdate'` y precache de la shell)

**Interfaces:**
- Produces:
  - `parseCodiceQR(hash: string): { codice: string; segreto: string } | null`
  - `emailResidente(codice: string): string`
  - `entraConQR(hash: string): Promise<'ok' | 'codice-non-valido' | 'errore-rete'>`
  - `useProfilo(): { profilo: Profilo | null; caricamento: boolean }` con `Profilo = { user_id: string; codice: string | null; nome: string; ruolo: 'residente' | 'dipendente' | 'titolare' }`
  - rutas `/entra`, `/studio/login`, `/` (residente) y `/studio` (staff).
- Dependencias: `react-router` (comprobar la versión en npm durante esta tarea y anotarla en el registro).

- [ ] **Step 1: tests que fallan** en `accesso.test.ts`:
  - `parseCodiceQR('#c=ROSSI01.abc123')` → `{codice:'ROSSI01', segreto:'abc123'}`;
  - devuelve `null` para `''`, `'#c='`, `'#c=ROSSI01'` y `'#x=1'`;
  - `emailResidente('ROSSI01')` → `'ROSSI01@residenti.pianerottolo.local'`.
- [ ] **Step 2:** ejecutar `npm test -- accesso`. Resultado esperado: FAIL.
- [ ] **Step 3:** implementar. `Entra.tsx` llama a `entraConQR(location.hash)`, después `history.replaceState` para quitar el secreto de la URL y navega a `/`. Mensajes en italiano: «Codice non valido: chiama lo studio al 030 …» y «Manca la rete: riprova tra poco».
- [ ] **Step 4:** `npm test -- accesso` debe dar PASS. A mano: abrir `/entra#c=ROSSI01.<segreto>` desde `CREDENZIALI.md`, recargar y comprobar que la sesión sigue abierta. Con `sara@…` en `/studio/login` debe aparecer el área del estudio.
- [ ] **Step 5:** revisión y commit: `feat(pwa): accesso residenti con QR e login studio`.

### Task 4: R1, los documentos de mi edificio

**Files:**
- Create: `apps/pianerottolo/src/lib/documenti.ts`, `src/lib/documenti.test.ts`, `src/pages/residente/Documenti.tsx`, `src/pages/residente/Home.tsx`

**Interfaces:**
- Produces:
  - `Documento = { id; palazzina_id; tipo: 'verbale'|'preventivo'; titolo; data_assemblea: string; storage_path }`
  - `ultimaAssemblea(docs: Documento[]): Map<string, Documento[]>`: por cada `palazzina_id`, solo los documentos con la `data_assemblea` máxima, con los verbales antes que los presupuestos.
  - `apriDocumento(path: string): Promise<string>` (signed URL de 60 s).

- [ ] **Step 1: tests que fallan:**
  - con 2 asambleas en el mismo edificio, solo devuelve la más reciente;
  - con dos edificios, devuelve dos entradas;
  - el verbal va antes que el presupuesto;
  - con una lista vacía devuelve un `Map` vacío.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. `Home.tsx` muestra los dos botones grandes («I documenti della mia palazzina», «Segnala un guasto»). `Documenti.tsx` muestra el nombre del edificio como título si son varios, y un botón «Apri» por documento.
- [ ] **Step 4:** PASS. A mano: ROSSI01 ve solo Milano; VERDI01 ve Milano y Gramsci; el PDF se abre en el móvil (DevTools, 390×844).
- [ ] **Step 5:** revisión y commit: `feat(pwa): documenti dell'ultima assemblea (R1)`.

### Task 5: compresión de fotos y cola de envío sin conexión (R2, V2)

**Files:**
- Create: `apps/pianerottolo/src/lib/foto.ts`, `src/lib/foto.test.ts`
- Create: `src/lib/coda.ts`, `src/lib/coda.test.ts` (con `fake-indexeddb/auto`)

**Interfaces:**
- Produces:
  - `comprimiFoto(file: Blob, maxLato = 1600, qualita = 0.7): Promise<Blob>`. Si la decodificación falla, devuelve el `file` original sin lanzar error.
  - `SegnalazioneInCoda = { id: string; palazzina_id: string; descrizione: string; foto: { id: string; blob: Blob; inviata: boolean }[]; creata: boolean }`
  - `accoda(s: { palazzina_id: string; descrizione: string; foto: Blob[] }): Promise<SegnalazioneInCoda>`. Genera los UUID con `crypto.randomUUID()`. Lanza `CodaNonDisponibile` si IndexedDB falla.
  - `sincronizza(client: SupabaseClient): Promise<{ inviate: number; inAttesa: number }>`. Primero hace upsert de `segnalazioni` con `id`. Después, para cada foto no enviada: `storage.upload(path, blob, { upsert: false })`, tratando el error «already exists» como éxito, y luego upsert de `segnalazione_foto`. Marca `inviata` foto a foto. Borra la entrada de IndexedDB cuando todo está confirmado.
  - `elencoCoda(): Promise<SegnalazioneInCoda[]>`
  - `avviaSincronizzazione(client): () => void`. Lanza la sincronización al arrancar, con `online` y cada 15 s mientras haya algo pendiente. Devuelve una función para detenerla.

- [ ] **Step 1: tests que fallan** (cliente Supabase falso cuya subida puede fallar a partir de la enésima llamada):
  - `rete cade dopo 2 foto su 4 → inviate 2, inAttesa 2, niente perso in coda`;
  - `seconda sincronizza → 4 foto inviate, upload chiamato 4 volte in totale, nessun duplicato di segnalazione` (cuenta las llamadas al upsert con el mismo id);
  - `upload risponde "already exists" → contata come inviata`;
  - `entrata rimossa dalla coda solo quando tutto confermato`;
  - `IndexedDB non disponibile → accoda lancia CodaNonDisponibile` (Review Focus 2);
  - `comprimiFoto con blob non decodificabile → restituisce l'originale` (Review Focus 1);
  - `accoda rifiuta 0 o 7 foto e descrizione > 280 caratteri`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar con `idb` y `createImageBitmap` + `OffscreenCanvas`, usando `<canvas>` como alternativa.
- [ ] **Step 4:** `npm test -- coda foto` debe dar PASS.
- [ ] **Step 5:** revisión (la lógica de reintento se explica paso a paso al usuario) y commit: `feat(pwa): coda offline e compressione foto (R2)`.

### Task 6: UI «Segnala un guasto» y «Le mie segnalazioni»

**Files:**
- Create: `apps/pianerottolo/src/pages/residente/Segnala.tsx`, `src/pages/residente/MieSegnalazioni.tsx`, `src/pages/residente/Segnala.test.tsx`
- Modify: `src/App.tsx` (llama a `avviaSincronizzazione` una sola vez tras el login)

**Interfaces:**
- Consumes: `accoda`, `elencoCoda`, `avviaSincronizzazione` (Task 5) y `palazzine_mie` mediante `residenze`.

- [ ] **Step 1: tests que fallan** (Testing Library + jsdom, con `coda` mockeado):
  - `con una sola palazzina non mostra la scelta; con due sì` (Review Focus 5);
  - `pulsante «Invia» disabilitato senza foto o senza descrizione`;
  - `dopo invio mostra "Foto 0 di 4 inviate" e il messaggio di rete`;
  - `CodaNonDisponibile → messaggio "Non riesco a salvare sul telefono…" e nessun "inviato"`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar.
  - Input: `<input type="file" accept="image/*" capture="environment" multiple>`.
  - Previsualizaciones con un botón «Togli».
  - Contador de caracteres.
  - Textos exactos: «Le foto partiranno da sole quando torna la rete. Puoi chiudere: riapri l'app quando sei di sopra.»; «✓ Inviata» / «⏳ In attesa di rete»; estados del aviso «Aperta», «Presa in carico il …», «Chiusa il …».
- [ ] **Step 4:** PASS. A mano en DevTools: activar Offline, enviar 4 fotos de más de 6 MB, comprobar que aparece «in attesa», volver a Online y comprobar que llegan las 4 al bucket `foto`. Anotar en el registro las MB y los tiempos medidos (sirven para la sección 7.7 de la memoria).
- [ ] **Step 5:** revisión y commit: `feat(pwa): segnalazione guasto con stato per foto`.

### Task 6b: layout del estudio estilo dashboard

Estilo de referencia: Brevo (sidebar fijo, tarjetas blancas, botones redondeados). Se copian la estructura y el tono visual, **no** el logo ni las ilustraciones. La parte de residentes no cambia: su CSS y sus reglas de accesibilidad siguen intactos.

**Files:**
- Create: `apps/pianerottolo/src/pages/studio/LayoutStudio.tsx`, `src/pages/studio/LayoutStudio.test.tsx`, `src/pages/studio/studio.css`
- Modify: `apps/pianerottolo/package.json` (las 4 dependencias de la Tech Stack, sin `^`), `src/App.tsx` (las rutas `/studio/*` se envuelven en `LayoutStudio`, cargado con `React.lazy` para que `studio.css` vaya en un chunk aparte y los residentes no lo descarguen)

**Interfaces:**
- Produces:
  - `LayoutStudio({ profilo }: { profilo: Profilo }): JSX.Element`, con un `<Outlet />` de `react-router`.
  - Sidebar con las voces «Segnalazioni», «Documenti», «Residenti» y, solo si `profilo.ruolo === 'titolare'`, «Pagina pubblica». Cada voz lleva un icono de `lucide-react` **y** su texto. Abajo: nombre del usuario y «Esci».
  - `<Toaster />` de `sonner` montado una sola vez en el layout; las Task 7 y 8 llaman a `toast(...)`.
  - Tokens en `studio.css` bajo `.studio { … }`: fuente Inter, texto base 16 px, tarjetas con borde de 1 px y `border-radius` de 16 px, voz activa en píldora `--verde-chiaro`.
- Consumes: `useProfilo` (Task 3).

- [ ] **Step 1: tests que fallan** en `LayoutStudio.test.tsx`:
  - `dipendente non vede «Pagina pubblica»; titolare sì`;
  - `la voce della rotta corrente ha aria-current="page"`;
  - `ogni voce del menu ha un testo visibile, non solo l'icona`.
  - hamburger: `aria-expanded` y `aria-controls`; se abre y se cierra con el botón, al elegir una opción, con Esc (el foco vuelve al botón) y tocando el fondo.
- [ ] **Step 2:** `npm test -- LayoutStudio`. Resultado esperado: FAIL.
- [ ] **Step 3:** instalar las dependencias con versión exacta e implementar. En móvil (< 768 px), el sidebar se oculta detrás de un botón hamburguesa «Menu» (icono + texto) que abre un drawer lateral; se cierra con Esc, tocando el fondo o eligiendo una opción. La regla «sin menú hamburguesa» de las Global Constraints vale solo para los residentes.
- [ ] **Step 4:** PASS. A mano: entrar como Sara y como Giancarlo y comparar los menús; navegar con el teclado (Tab y foco visible); abrir y cerrar el drawer a 390×844; comprobar en la pestaña Network que un residente en `/` **no** descarga `studio.css` ni Inter.
- [ ] **Step 5:** revisión y commit: `feat(pwa): layout area studio stile dashboard`.

### Task 7: área del estudio (R3, R4, códigos de los residentes)

**Files:**
- Create: `apps/pianerottolo/src/pages/studio/Segnalazioni.tsx`, `src/pages/studio/CaricaDocumento.tsx`, `src/pages/studio/Residenti.tsx`, `src/lib/studio.ts`, `src/lib/studio.test.ts`

**Interfaces:**
- Produces:
  - `prossimoStato(s: 'aperta'|'presa_in_carico'|'chiusa'): 'presa_in_carico'|'chiusa'|null`
  - `percorsoDocumento(palazzina_id: string, doc_id: string): string` → `${palazzina_id}/${doc_id}.pdf`
  - `urlAccesso(origin: string, codice: string, segreto: string): string` → `${origin}/entra#c=${codice}.${segreto}`
- Consumes: el RPC `rigenera_codice` (Task 2).
- Consumes: `LayoutStudio` y `toast` (Task 6b); el modal del QR usa `@radix-ui/react-dialog`.
- Dependencia: `qrcode`.

- [ ] **Step 1: tests que fallan** para las tres funciones: transiciones válidas, `chiusa` → `null`, y formato exacto de la ruta y de la URL.
- [ ] **Step 2:** FAIL. **Step 3:** implementar las pantallas:
  - **Segnalazioni:** lista de avisos abiertos y en curso, con fotos (signed URL), edificio, fecha y un botón con el siguiente estado.
  - **CaricaDocumento:** selector de edificio, tipo, título, fecha de asamblea y PDF. Sube el archivo y después inserta la fila.
  - **Residenti:** lista con un botón «Rigenera codice» que muestra el QR y la URL, imprimible con `window.print()` y CSS `@media print`.
- [ ] **Step 4:** PASS. A mano:
  - Sara cambia un aviso a «presa in carico» y ROSSI01 ve la fecha.
  - Sara sube un PDF a Venezia y ROSSI01 no lo ve, pero BIANCHI01 sí.
  - Se regenera el código de ROSSI01: el QR antiguo da «Codice non valido» y el nuevo entra.
- [ ] **Step 5:** revisión y commit: `feat(pwa): area studio — segnalazioni, documenti, codici residenti`.

### Task 8: editor de la página pública (solo titolare)

**Files:**
- Create: `apps/pianerottolo/src/pages/studio/PaginaPubblica.tsx`, `src/lib/pagina.ts`, `src/lib/pagina.test.ts`

**Interfaces:**
- Produces:
  - `PaginaPubblica = { testo: string; prezzo_fino_50: number; prezzo_51_150: number; prezzo_oltre_150: number; updated_at: string }`
  - `validaPagina(p: Partial<PaginaPubblica>): string[]`: devuelve los errores en italiano. Los precios deben ser enteros > 0 y el texto no puede estar vacío y tiene como máximo 1200 caracteres.

- [ ] **Step 1: tests que fallan:** un precio de 0, negativo, decimal o vacío produce un error; un texto vacío produce un error; una página válida devuelve `[]`.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. Formulario de una sola columna con campos `inputmode="numeric"` y el botón «Salva». Al guardar muestra «Salvato alle 22:04 — è già online». El enlace del menú ya lo oculta `LayoutStudio` (Task 6b) a quien no es titolare, aunque la seguridad real es la RLS de la Task 2. El mensaje de guardado se muestra con `toast` (Task 6b).
- [ ] **Step 4:** PASS. A mano: Giancarlo cambia un precio, y en la Task 9 se comprobará que la vitrina lo muestra al recargar.
- [ ] **Step 5:** revisión y commit: `feat(pwa): modifica pagina pubblica per il titolare`.

### Task 9: vitrina Astro (R5, R6)

**Files:**
- Modify: `apps/vetrina/astro.config.mjs` (`output: 'server'`, `adapter: node({ mode: 'standalone' })`, puerto 4321)
- Create: `apps/vetrina/src/lib/prezzi.ts`, `src/lib/prova.ts`, `src/lib/telegram.ts`, junto con sus `*.test.ts`
- Create: `src/pages/index.astro`, `src/pages/api/prova.ts`, `src/pages/grazie.astro`
- Create: `tests/vetrina.test.ts` (integración: POST real contra `astro dev`, o llamando directamente al handler exportado)

**Interfaces:**
- Produces:
  - `Fascia = 'fino_50' | '51_150' | 'oltre_150'`
  - `fasciaPer(n: number): Fascia | null`: `null` si `n < 1` o no es un entero.
  - `RichiestaProva = { nome: string; studio: string; n_condomini: number; telefono: string }`
  - `validaRichiesta(form: FormData): { ok: true; dati: RichiestaProva } | { ok: false; errori: Record<string, string> }`
  - `normalizzaTelefono(s: string): string | null`: deja solo dígitos y un `+` inicial; necesita entre 6 y 15 dígitos.
  - `testoTelegram(r: RichiestaProva): string`: texto plano, sin `parse_mode`.
  - `notificaTelegram(r: RichiestaProva, env: { token?: string; chatId?: string }, fetchFn = fetch): Promise<'inviata' | 'non-configurata' | 'errore'>`

- [ ] **Step 1: tests que fallan:**
  - `fasciaPer`: 1→`fino_50`, 50→`fino_50`, 51→`51_150`, 150→`51_150`, 151→`oltre_150`; 0, −3, 2.5 y NaN → `null` (Review Focus 4).
  - `normalizzaTelefono`: `'+39 333 1234567'`→`'+393331234567'`, `'333-1234567'`→`'3331234567'`, `'0303456789'` correcto; `'ciao'` y `'12345'` → `null` (Review Focus 3).
  - `validaRichiesta`: campos vacíos dan errores con mensaje en italiano por campo.
  - `testoTelegram`: contiene el nombre, el estudio, «N condomini» y el teléfono.
  - `notificaTelegram`: sin token → `'non-configurata'` y `fetch` no se llama; un `fetch` que responde 500 → `'errore'`; un 200 → `'inviata'` con POST a `https://api.telegram.org/bot<token>/sendMessage`.
  - Integración: un POST válido a `/api/prova` deja una fila en `richieste_prova` (con `errore_notifica = 'non configurata'` cuando no hay token) y redirige a `/grazie`; un POST no válido vuelve a mostrar el formulario con los errores.
- [ ] **Step 2:** FAIL. **Step 3:** implementar.
  - `index.astro` lee `pagina_pubblica` con la clave anon en cada petición (`export const prerender = false`). Contiene el texto de Marelli, tres botones de franja y un único precio grande, con un `<script>` inline sin framework. Sin JS se ve la lista de los tres precios.
  - Debajo va el formulario con `method="post" action="/api/prova"`.
  - El endpoint usa la service role solo en el servidor.
- [ ] **Step 4:** PASS. A mano:
  - Giancarlo guarda un precio en la PWA (Task 8), se recarga la vitrina y se ve el precio nuevo. Medir los segundos y anotarlos (son la respuesta a la pregunta 1 de la ficha).
  - Con un bot de Telegram de prueba, el mensaje llega al móvil.
  - Lighthouse móvil en `/`: rendimiento y accesibilidad ≥ 95. Anotar las cifras.
- [ ] **Step 5:** revisión y commit: `feat(vetrina): prezzo per fascia e richiesta prova con Telegram`.

### Task 10: README, credenciales y verificación en una máquina limpia

**Files:**
- Modify: `README.md`: requisitos (Node 24, Docker), `npm install`, `npm run setup`, `npm run dev`, URL, `npm test`, cómo activar Telegram (BotFather y chat id, opcional) y cómo probar el modo sin conexión.
- Create: `CREDENZIALI.md` (generado por el seed y commiteado: son solo datos de demostración)
- Modify: `docs/registro-ia.md` (resumen final)

- [ ] **Step 1:** clonar el repositorio en una carpeta nueva del scratchpad, con `npx supabase stop --no-backup` previo, y seguir el README **al pie de la letra**. Resultado esperado: las dos apps funcionan y `npm test` pasa entero. Cada desviación encontrada se corrige en el README.
- [ ] **Step 2:** recorrido completo en un viewport de 390×844 siguiendo los tres escenarios de la sección 6 de la ficha: domingo 22:00 con el precio, el garaje con 4 fotos y la feria con un colega.
- [ ] **Step 3:** revisión y commit: `docs: README verificato su macchina pulita e credenziali di prova`.
