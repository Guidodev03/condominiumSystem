# Il Pianerottolo — Documento de diseño

Fecha: 2026-11-23 · Proyecto final, Módulo 9 (Scheda 03)

## 1. Intención y porqué

Studio Marelli & Bonetti (180 condominios, unos 4.200 residentes) quiere dos cosas a la vez:

1. **La herramienta real** que usan los residentes y los 7 empleados del estudio: documentos de la asamblea del propio edificio, avisos de avería con fotos y gestión de esos avisos por parte del estudio.
2. **Una vitrina** para vender el método a otros administradores. Un colega tiene que ver enseguida cuánto le costaría y poder pedir la prueba gratuita, y la solicitud tiene que llegar a Marelli al momento, sea domingo por la noche o esté de pie en el stand de la feria.

Las dos partes tienen **ritmos opuestos**. La vitrina cambia cada semana y la edita el propio Marelli. La app de residentes cambia una vez por trimestre y no debe moverse durante las asambleas. Toda la arquitectura sale de esta separación.

Además es el proyecto final del curso, con unas 30 horas de trabajo. Se entrega un repositorio Git con commits legibles, un README que se probará al pie de la letra en una máquina limpia, la memoria técnica y las credenciales de prueba.

## 2. Objetivos

- **R1**: el residente ve solo los verbales y presupuestos de la última asamblea de **su** edificio.
- **R2**: el residente envía un aviso de avería en menos de un minuto, con una descripción breve y de 1 a 6 fotos, aunque la red se corte.
- **R3**: un empleado sube un verbal o un presupuesto al edificio correspondiente.
- **R4**: el estudio ve los avisos abiertos y cambia su estado a «presa in carico» o «chiusa», con fecha.
- **R5**: una única página pública con unas líneas de Marelli y el precio de cada una de las tres franjas. El colega llega a **su** cifra sin leer una tabla ni hacer cuentas.
- **R6**: formulario de prueba (nombre, estudio, número de condominios, teléfono) que avisa a Marelli al instante en el teléfono.
- **Marelli edita** los precios y los textos de la vitrina desde el móvil, sin deploy y sin desarrollador.

## 3. Fuera de alcance

Todo lo de la sección 4 de la ficha, en particular: tablón de avisos, histórico de asambleas, cuotas, ubicación de la avería, otras páginas públicas, pagos, contabilidad, votaciones, SEO, multilenguaje.

Datos de demostración: **3 edificios de ejemplo** con los residentes necesarios para enseñarlos.

**Un solo estudio (single-tenant).** El soporte para varios estudios abonados no se construye; se declara en la sección 7.5 de la memoria como el primer límite.

## 4. Anti-objetivos (fallos aunque «funcione»)

- Un documento de un edificio visible, aunque sea solo una vez, para alguien de otro edificio. Esto incluye pedirlo por id o por URL directa.
- Una foto que se pierde **sin que el residente se entere**.
- Que Marelli necesite a alguien para cambiar un precio.
- Que un cambio en la vitrina toque o reinicie la app de residentes.
- Una pantalla que una persona de 71 años no entiende sin ayuda: textos pequeños, iconos sin texto, menús escondidos.
- Que el README pida al profesor algo que no está escrito en él.

## 5. Restricciones

Las restricciones V1–V8 de la ficha. Las que más pesan en el diseño:

- **V1:** móvil, personas mayores, ninguna ayuda.
- **V2:** fotos de 6–12 MB y red que va y viene.
- **V3:** aislamiento legal entre edificios.
- **V4:** dos ritmos de cambio.
- **V7:** coste proporcional al número de estudios.
- **V8:** nadie que mantenga servidores.

Restricción del curso: el proyecto tiene que arrancar en una máquina limpia siguiendo solo el README. Se acepta Docker como requisito.

## 6. Enfoques considerados

| Decisión | Elegido | Descartado y por qué |
|---|---|---|
| Forma de la app de residentes | **PWA** | App nativa: exige instalarla desde una tienda (V1, V6), cada corrección pasa por revisión (V8) y supone dos bases de código en 30 horas. Lo que se pierde: en iOS no hay envío en segundo plano con la app cerrada. |
| Backend | **Supabase, local con Docker** para la entrega y gestionado en producción | Servidor propio (VPS): alguien tendría que mantenerlo (V8). Supabase en la nube para la entrega: el profesor necesitaría claves que no estén en el repositorio. |
| Framework de la PWA | **Vite + React** | Next.js: su punto fuerte (SSR para SEO) está fuera de alcance y complica la PWA. |
| Vitrina | **Astro en modo SSR** (`@astrojs/node`) | Astro estático con fetch desde el navegador: el precio llega con retraso y Astro aporta poco. Astro estático con rebuild por webhook: 1–2 min de espera y un rebuild que puede fallar el domingo por la noche sin que nadie lo vea. |
| Acceso de los residentes | **QR / enlace personal en carta** | SMS OTP: el salto del SMS a la app y su coste. Email y contraseña: contradice V1. |
| Acceso del estudio | **Email + contraseña** | Son 7 personas que trabajan desde el ordenador. |
| Aviso a Marelli | **Bot de Telegram** + guardado en la base de datos | Email: en el stand no se mira. Web Push: en iOS solo con la PWA instalada, y es frágil. |

## 7. El diseño

### 7.1 Estructura del repositorio

```
/
├── apps/
│   ├── vetrina/          Astro SSR: página pública + endpoint /api/prova
│   └── pianerottolo/     Vite + React PWA: residentes + área del estudio
├── supabase/
│   ├── config.toml
│   ├── migrations/       tablas, RLS, políticas de storage (V3 versionado)
│   └── seed.sql          datos SQL de demostración
├── scripts/seed.mjs      usuarios auth + PDF de ejemplo en storage
├── tests/                tests de aislamiento (Vitest contra Supabase local)
├── docs/
└── README.md
```

npm workspaces. Scripts en la raíz:
- `npm run setup`: instala, ejecuta `supabase start`, aplica las migraciones y ejecuta el seed.
- `npm run dev`: arranca las dos apps en paralelo.
- `npm test`: ejecuta los tests.

### 7.2 Modelo de datos

- `palazzine(id, nome, indirizzo)`
- `profili(user_id → auth.users, ruolo: 'residente'|'dipendente'|'titolare', nome)`
- `residenze(user_id, palazzina_id)`: **esta es la tabla donde está escrito quién vive dónde** (pregunta 2 de la ficha). Es N:M porque alguien puede tener dos pisos.
- `documenti(id, palazzina_id, tipo: 'verbale'|'preventivo', titolo, data_assemblea, storage_path, caricato_da, created_at)`. R1 muestra los documentos con la `data_assemblea` más reciente de ese edificio.
- `segnalazioni(id uuid generado en el cliente, palazzina_id, autore, descrizione ≤ 280 caracteres, stato: 'aperta'|'presa_in_carico'|'chiusa', created_at, presa_in_carico_at, chiusa_at)`
- `segnalazione_foto(id uuid generado en el cliente, segnalazione_id, storage_path, created_at)`
- `pagina_pubblica`: una sola fila con `testo`, `prezzo_fino_50`, `prezzo_51_150`, `prezzo_oltre_150`, `updated_at`, `updated_by`.
- `richieste_prova(id, nome, studio, n_condomini, telefono, created_at, notificata_at, errore_notifica)`

### 7.3 Seguridad y aislamiento (V3)

- **Quién verifica:** Postgres, en cada consulta, mediante RLS. Esto vale para la PWA y para cualquier llamada directa a la API. La interfaz no filtra nada que la base de datos no filtre ya.
- **Funciones auxiliares** `es_staff()` y `palazzine_mie()`, ambas `security definer`. Política sobre `documenti`, solo SELECT: `palazzina_id in (select palazzine_mie()) or es_staff()`. Solo el staff puede escribir.
- **Storage:** bucket privado `documenti` con rutas `{palazzina_id}/{doc_id}.pdf`. La política de storage comprueba el primer segmento de la ruta contra `palazzine_mie()`. La PWA abre los PDF con signed URLs de 60 segundos.
- **Fotos:** bucket privado `foto` con rutas `{palazzina_id}/{segnalazione_id}/{foto_id}.jpg`. El residente solo puede INSERT en sus propios edificios. Lectura: el staff y el propio autor.
- **`segnalazioni`:** el residente solo puede INSERT con `palazzina_id` en `palazzine_mie()` y `autore = auth.uid()`, y solo ve las suyas. Solo el staff cambia el estado.
- **`pagina_pubblica`:** SELECT público (anon). UPDATE solo para `titolare`.
- **`richieste_prova`:** ninguna política para anon. Solo escribe el endpoint de Astro con la service role, que vive en el servidor.
- **Prueba** (pregunta 2 de la ficha), con tests de Vitest contra el Supabase local y dos clientes autenticados (residente A del edificio 1 y residente B del edificio 2). El residente A:
  - lista `documenti` y solo obtiene los del edificio 1;
  - hace SELECT por id de un documento del edificio 2 y obtiene un resultado vacío;
  - pide `download` o `createSignedUrl` de una ruta del edificio 2 y obtiene un error;
  - hace INSERT de un aviso con `palazzina_id = 2` y obtiene un error;
  - lee `richieste_prova` como anon y obtiene un resultado vacío.

### 7.4 Acceso de los residentes con QR

- Cada residente es un usuario de Supabase Auth con un email sintético (`r-<id>@residenti.pianerottolo.local`) y como contraseña un **secreto aleatorio largo** (≥ 32 caracteres).
- El QR de la carta lleva a `https://<app>/entra#c=<id>.<segreto>`. Se usa el fragmento `#` para que el secreto no acabe en los logs del servidor. La PWA hace `signInWithPassword` y luego limpia la URL.
- La sesión es persistente (refresh token), así que **el residente escanea una sola vez**.
- **Revocar** significa que el estudio genera un secreto nuevo, lo que invalida el anterior, e imprime una carta nueva. Desde el área del estudio, botón «Rigenera codice» con la carta en PDF/QR: ver §7.10.
- El personal del estudio entra con email y contraseña normales.

### 7.5 Avisos de avería sin conexión (R2, V2)

1. El residente escribe la descripción y elige de 1 a 6 fotos (`<input type="file" accept="image/*" capture multiple>`).
2. **Compresión en el móvil**: lado mayor de 1600 px, JPEG con calidad de unos 0,7, lo que deja unos 300–500 KB por foto.
3. **Primero se guarda todo en IndexedDB**: el aviso y los blobs, con UUID generados en el cliente. El aviso ya existe en el teléfono antes de cualquier llamada a la red.
4. **Bucle de sincronización**:
   1. upsert del aviso;
   2. para cada foto: subida a storage (si el archivo ya existe, se da por hecho) y luego upsert de la fila en `segnalazione_foto`.
   
   Todo es idempotente, así que los reintentos no crean duplicados.
5. **Cuándo se reintenta**: al abrir la app, con el evento `online` y cada 15 segundos mientras quede algo pendiente. Sin Background Sync, porque no existe en iOS.
6. **Lo que ve el residente**: un estado claro para cada foto (✓ inviata / ⏳ in attesa di rete) y un mensaje en italiano sencillo: «Le foto partiranno da sole quando torna la rete. Puoi chiudere: riapri l'app quando sei di sopra.»
7. **Al estudio llegan las 4 fotos**, quizá más tarde. Lo que no se ha enviado se queda en el teléfono y no se borra hasta que el servidor confirma la recepción.

### 7.6 PWA: pantallas y accesibilidad (V1)

- `vite-plugin-pwa`: manifest + service worker que guarda la shell de la app en caché, de modo que se abre también sin red.
- **Residente**: una pantalla de inicio con dos botones grandes, «I documenti della mia palazzina» y «Segnala un guasto», y la lista de sus avisos con su estado.
- **Estudio**: avisos abiertos con su estado y fechas, subida de documentos (edificio, tipo, título, fecha de asamblea, PDF) y, solo para el `titolare`, el apartado «Pagina pubblica» con un formulario pensado para el móvil (tres precios y el texto).
- **Reglas de accesibilidad**: texto base ≥ 18–20 px, botones ≥ 48 px, contraste AA, siempre texto junto a los iconos, ningún menú hamburguesa para residentes, frases en italiano sencillo.

### 7.7 Vitrina con Astro (R5, R6, V4, V6)

- Astro en modo `output: 'server'` con el adapter de Node (`standalone`).
- En cada petición, la página `/` lee `pagina_pubblica` con la clave anon, así que la cifra que ve el colega es siempre la última guardada.
- **Selector de franja**: tres botones grandes («Fino a 50», «Da 51 a 150», «Oltre 150»). Al pulsar uno se muestra **un solo precio**, grande, con un poco de JS inline sin framework. Sin JS, los tres precios aparecen igualmente en una lista legible.
- **Formulario de prueba** en la misma página, que envía un POST a `/api/prova` y funciona también sin JavaScript. El endpoint hace esto:
  1. valida los datos (teléfono, número de condominios > 0);
  2. guarda la solicitud con la service role;
  3. llama a `sendMessage` de Telegram con nombre, estudio, número de condominios y el teléfono pulsable;
  4. guarda `notificata_at` o `errore_notifica`;
  5. responde con una página de confirmación: «Marelli ti richiama oggi».
- **Sin token de Telegram configurado**: la solicitud se guarda igualmente, el log dice «notifica Telegram non configurata» y la solicitud aparece en el panel del estudio. El profesor puede probarlo todo sin crear un bot.
- **Pensada para el móvil del colega en el stand**: página ligera, prácticamente sin JS y sin imágenes pesadas.

### 7.8 Datos de demostración y credenciales

- 3 edificios con 2–3 residentes cada uno (uno de ellos en dos edificios, para probar el N:M), 2 empleados y el titular.
- 2–3 PDF de ejemplo por edificio y algunos avisos en estados distintos.
- Secretos **fijos** en el seed, para que el README y `CREDENZIALI.md` puedan listar las URL de acceso y las contraseñas del estudio.
- `scripts/seed.mjs` crea los usuarios de Auth y sube los PDF, porque Storage no se puede llenar desde `seed.sql`.

### 7.9 Calendario respecto a V5 y V6 (para la memoria)

- **Listo para el 12 de marzo**: la vitrina, el formulario de prueba y Telegram probados desde el móvil, un QR impreso en el stand y la demo de la PWA con los 3 edificios.
- **La app de residentes en producción**: o se congela antes de mediados de febrero, o se lanza en junio. Nunca en las 12 semanas de asambleas.

### 7.10 Decisiones tomadas por mí (corregibles)

- Monorepo con npm workspaces y el CLI de Supabase como devDependency (`npx supabase`).
- Compresión de fotos a 1600 px / JPEG 0,7.
- Signed URLs de 60 segundos.
- Tests de seguridad con Vitest (en lugar de pgTAP), para usar una sola herramienta.
- La carta con QR **no** se genera como PDF: el área del estudio muestra el QR y la URL, y se imprime desde el navegador.
- Versiones: las últimas estables de Astro, Vite, React, vite-plugin-pwa y Supabase CLI, que se comprobarán al escribir el plan.

## 8. Metodología de trabajo: Augmented Coding + AI Pair Programming

- **Pasos pequeños con TDD**: test en rojo → código mínimo → verde → refactor → commit. Cada commit es una unidad que se entiende por sí sola, y así la ficha recibe una historia legible.
- **Roles de pair programming**: el estudiante es *navigator* y **no escribe código**. Decide, revisa cada diff y elige entre alternativas en las partes con decisiones de negocio (políticas RLS, lógica de reintento, selector de franja), con las opciones explicadas en lenguaje sencillo. La IA es *driver*: escribe todo el código, explica qué ha hecho y no hace commit sin el visto bueno del estudiante.
- **Señales de alarma de la IA**, que se vigilan activamente:
  - tests borrados, debilitados o con `skip` para conseguir el verde;
  - funcionalidad no pedida;
  - dependencias añadidas sin motivo;
  - versiones o APIs inventadas.
  
  Las versiones y APIs se comprueban siempre contra la documentación oficial.
- **Registro IA** (`docs/registro-ia.md`), que se actualiza en cada sesión. Anota:
  - qué hizo la IA;
  - qué se rechazó y por qué;
  - dónde se equivocó y cómo se detectó;
  - qué se verificó a mano.
  
  Es la materia prima de la sección 7.6 de la memoria.

## 9. Qué se deja al builder

- Estilo visual concreto (paleta, tipografía) dentro de las reglas de §7.6.
- Cómo se pasan las claves locales de Supabase a las apps (por ejemplo, leyéndolas de `supabase status -o env` durante el `setup`), siempre que el README siga siendo de un par de comandos.
- Librería de IndexedDB (idb, Dexie o API nativa) y librería de compresión (canvas nativo o `browser-image-compression`).
- Contenido de los textos de ejemplo de la vitrina, en italiano y con la voz de Marelli.
