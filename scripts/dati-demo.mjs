// Dati di dimostrazione: 3 palazzine, residenti, staff, documenti.
// Unica fonte per lo script di seed e per i test: se cambia qui, cambia ovunque.
// I segreti sono fissi apposta, così README e CREDENZIALI.md restano validi.

export const PALAZZINE = {
  milano: { id: '00000000-0000-4000-a000-000000000001', nome: 'Condominio Via Milano 12', indirizzo: 'Via Milano 12, Brescia' },
  venezia: { id: '00000000-0000-4000-a000-000000000002', nome: 'Condominio Viale Venezia 45', indirizzo: 'Viale Venezia 45, Brescia' },
  gramsci: { id: '00000000-0000-4000-a000-000000000003', nome: 'Condominio Via Gramsci 3', indirizzo: 'Via Gramsci 3, Rezzato (BS)' },
};

export const RESIDENTI = [
  { codice: 'ROSSI01', nome: 'Maria Rossi', segreto: 'r1-6f1c2a9d4b7e83f0c5a1d2e3b4c5d6e7', palazzine: ['milano'] },
  { codice: 'ESPOSITO01', nome: 'Luigi Esposito', segreto: 'r2-0b9a8c7d6e5f4a3b2c1d0e9f8a7b6c5d', palazzine: ['milano'] },
  { codice: 'BIANCHI01', nome: 'Giulia Bianchi', segreto: 'r3-9e8d7c6b5a4f3e2d1c0b9a8f7e6d5c4b', palazzine: ['venezia'] },
  { codice: 'COLOMBO01', nome: 'Franco Colombo', segreto: 'r4-1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d', palazzine: ['venezia'] },
  { codice: 'VERDI01', nome: 'Anna Verdi', segreto: 'r5-7c6b5a4f3e2d1c0b9a8f7e6d5c4b3a2f', palazzine: ['milano', 'gramsci'] },
  { codice: 'FERRARI01', nome: 'Pietro Ferrari', segreto: 'r6-3f2e1d0c9b8a7f6e5d4c3b2a1f0e9d8c', palazzine: ['gramsci'] },
];

export const STAFF = [
  { email: 'sara@studio-marelli.test', nome: 'Sara Lombardi', ruolo: 'dipendente', password: 'Pianerottolo-Sara-2026' },
  { email: 'giancarlo@studio-marelli.test', nome: 'Giancarlo Marelli', ruolo: 'titolare', password: 'Pianerottolo-Marelli-2026' },
];

// Due assemblee per palazzina: R1 deve mostrare solo i documenti della più recente.
export const DOCUMENTI = Object.entries(PALAZZINE).flatMap(([chiave, p], i) => [
  { id: `00000000-0000-4000-b000-00000000${i}001`, palazzina: chiave, tipo: 'verbale', titolo: `Verbale assemblea ordinaria 2025 — ${p.nome}`, data_assemblea: '2025-04-10' },
  { id: `00000000-0000-4000-b000-00000000${i}002`, palazzina: chiave, tipo: 'verbale', titolo: `Verbale assemblea ordinaria 2026 — ${p.nome}`, data_assemblea: '2026-04-15' },
  { id: `00000000-0000-4000-b000-00000000${i}003`, palazzina: chiave, tipo: 'preventivo', titolo: `Preventivo rifacimento facciata — ${p.nome}`, data_assemblea: '2026-04-15' },
]);

export const emailResidente = (codice) => `${codice}@residenti.pianerottolo.local`;
export const percorsoDocumento = (palazzinaId, docId) => `${palazzinaId}/${docId}.pdf`;
