export const PALAZZINE: Record<'milano' | 'venezia' | 'gramsci', { id: string; nome: string; indirizzo: string }>;
export const RESIDENTI: { codice: string; nome: string; segreto: string; palazzine: ('milano' | 'venezia' | 'gramsci')[] }[];
export const STAFF: { email: string; nome: string; ruolo: 'dipendente' | 'titolare'; password: string }[];
export const DOCUMENTI: { id: string; palazzina: 'milano' | 'venezia' | 'gramsci'; tipo: 'verbale' | 'preventivo'; titolo: string; data_assemblea: string }[];
export function emailResidente(codice: string): string;
export function percorsoDocumento(palazzinaId: string, docId: string): string;
