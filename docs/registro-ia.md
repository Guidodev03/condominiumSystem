# Registro IA

Diario de trabajo con la IA (Claude Code, modelo Claude Opus 5.5), para la sección 7.6 de la memoria.
Una entrada por tarea: qué hizo la IA, qué decidió el usuario (incluido lo que rechazó), errores detectados y qué se verificó a mano.

## 2026-11-23 — Análisis, diseño y plan

- **IA:** analizó la ficha, propuso PWA frente a app nativa, el stack y el esquema de seguridad, y escribió el diseño y el plan.
- **Usuario:**
  - eligió Astro para la vitrina (para aprenderlo) en lugar de hacerlo todo con Vite como sugería la IA;
  - eligió Supabase local con Docker;
  - eligió el acceso con QR para los residentes y email + contraseña para el estudio;
  - eligió Telegram para los avisos;
  - eligió la metodología Augmented Coding + AI Pair Programming, y que él no escribe código.
- **Verificado a mano:** versiones en el registro npm (`npm view`) y compatibilidad de las peer dependencies (vite-plugin-pwa 2.0 admite Vite 8; @astrojs/node 11 requiere Astro ≥ 7.2).

## 2026-11-23 — Task 1: monorepo y Supabase local

- **IA:** creó el monorepo con npm workspaces, las dos apps mínimas, `supabase init` y `scripts/env.mjs`.
- **Comprobado:** `supabase status -o json` (CLI 3.3.0) devuelve **tanto** `ANON_KEY`/`SERVICE_ROLE_KEY` (JWT) **como** `PUBLISHABLE_KEY`/`SECRET_KEY`. `env.mjs` usa las primeras y, si faltan, las segundas.
- **Decisión de la IA, para revisar:**
  - `enable_signup = false` en `supabase/config.toml`: nadie puede registrarse por su cuenta y todas las cuentas las crea el estudio (o el seed);
  - se quitó `dotenv`, que la IA había añadido en un primer momento, porque no hacía falta.
- **Incidencia:** Docker (OrbStack) estaba apagado. `supabase start` falla sin Docker en marcha, así que el README tiene que decirlo.
- **Descubierto:** cuando `astro dev` (Astro 7) detecta que lo ejecuta un agente de IA (variables `AI_AGENT`, `CLAUDECODE`), arranca **en segundo plano** y se detiene con `astro dev stop`. Desde la terminal del usuario arranca normal, en primer plano. Se comprobó lanzándolo sin esas variables. Ojo al verificar los servidores desde la IA.
- **Verificado:** `npm run setup` termina con código 0; la PWA responde en :5173 («Il Pianerottolo») y la vitrina en :4321; `npm test` no encuentra tests y sale con código 0, como se esperaba en esta tarea.

## 2026-11-23 — Task 2: esquema, RLS y tests de aislamiento (V3)

- **IA:** escribió primero 17 tests de integración contra el Supabase local (en rojo: 17/17 fallan porque no hay tablas ni usuarios). Después escribió las 3 migraciones (esquema, RLS + storage, funciones) y el seed. Resultado: 17/17 en verde, también al ejecutarlos varias veces seguidas.
- **Error de la IA detectado por los tests:** en dos tests buscaba el usuario por email en mayúsculas (`ROSSI01@…`), pero Supabase Auth guarda los emails **en minúsculas**. Se corrigió el test, que ahora busca por `codice` en `profili`. El código de producción no se tocó.
- **Prueba de que los tests sirven (sabotaje):** se cambió a mano la política de lectura de `documenti` por `using (true)`, es decir, «todos ven todo». Resultado: **3 tests en rojo** (`residente vede solo documenti della sua palazzina`, `select per id … → vuoto`, `residente in due palazzine …`). Después, `npm run reset` y otra vez 17/17.
- **Prueba a mano con curl** (evidencia para la pregunta V3 de la ficha), como ROSSI01 (Via Milano):
  - `GET /rest/v1/documenti?id=eq.<doc de Viale Venezia>` → `[]`
  - `GET /storage/v1/object/authenticated/documenti/<palazzina Venezia>/<doc>.pdf` → `404 Object not found`. Storage no dice «prohibido», dice «no existe»: no revela ni siquiera que el archivo está ahí.
  - Control: un documento de Via Milano → devuelve el título.
- **Decisiones de la IA, para revisar:**
  - todos los datos de demostración en un solo archivo (`scripts/dati-demo.mjs`), compartido por el seed y los tests; no hay `seed.sql`;
  - emails del personal en el dominio `.test` (reservado, no existe), para no usar un dominio real;
  - los precios iniciales (90/160/240 €) los propuso la IA y **el usuario los confirmó**.

## 2026-11-23 — Task 3: shell de la PWA y acceso

- **IA:** tests de `parseCodiceQR` y `emailResidente` (rojo → verde, 10 tests); manifest PWA, service worker (`vite-plugin-pwa`), rutas por rol, pantallas Entra / Benvenuto / Login studio, CSS de accesibilidad (texto de 20 px, botones ≥ 56 px, foco amarillo visible).
- **Decisiones de la IA, para revisar:**
  - icono generado con un script (tres escalones blancos sobre verde);
  - teléfono del estudio de ejemplo `030 1234567`;
  - si el QR no es válido, el mensaje no habla de «error» sino de qué hacer («Chiama lo studio»);
  - el secreto se borra de la barra de direcciones en cuanto la entrada funciona.
- **Verificado:** `tsc` sin errores; `vite build` genera `sw.js` con 13 archivos en caché (477 KB); suite completa 27/27.
- **Pendiente de verificar a mano** (la IA no tiene navegador en esta sesión): el recorrido QR → sesión persistente y el login del estudio, en el navegador del usuario.
