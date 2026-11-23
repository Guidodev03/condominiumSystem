# Credenziali di prova

Dati di dimostrazione, generati da `scripts/seed.mjs`. Valgono solo sul Supabase locale.

## Residenti (accesso con il link della lettera / QR)

Aprire il link sul telefono (o nel browser con la vista mobile). Basta una volta: la sessione resta aperta.

| Residente | Codice | Palazzine | Link di accesso |
|---|---|---|---|
| Maria Rossi | ROSSI01 | Condominio Via Milano 12 | http://localhost:5173/entra#c=ROSSI01.r1-6f1c2a9d4b7e83f0c5a1d2e3b4c5d6e7 |
| Luigi Esposito | ESPOSITO01 | Condominio Via Milano 12 | http://localhost:5173/entra#c=ESPOSITO01.r2-0b9a8c7d6e5f4a3b2c1d0e9f8a7b6c5d |
| Giulia Bianchi | BIANCHI01 | Condominio Viale Venezia 45 | http://localhost:5173/entra#c=BIANCHI01.r3-9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b |
| Franco Colombo | COLOMBO01 | Condominio Viale Venezia 45 | http://localhost:5173/entra#c=COLOMBO01.r4-1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d |
| Anna Verdi | VERDI01 | Condominio Via Milano 12, Condominio Via Gramsci 3 | http://localhost:5173/entra#c=VERDI01.r5-7c6b5a4f3e2d1c0b9a8f7e6d5c4b3a2f |
| Pietro Ferrari | FERRARI01 | Condominio Via Gramsci 3 | http://localhost:5173/entra#c=FERRARI01.r6-3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c |

## Studio (accesso con email e password su http://localhost:5173/studio/login)

| Persona | Ruolo | Email | Password |
|---|---|---|---|
| Sara Lombardi | dipendente | sara@studio-marelli.test | Pianerottolo-Sara-2026 |
| Giancarlo Marelli | titolare | giancarlo@studio-marelli.test | Pianerottolo-Marelli-2026 |

Solo il titolare (Giancarlo Marelli) può modificare la pagina pubblica.
