declare namespace App {
  interface Locals {
    /** Il modulo da rimostrare dopo un invio non riuscito (vedi pages/api/prova.ts). */
    prova?: { valori: Record<string, string>; errori: Record<string, string>; nonSalvata?: boolean };
  }
}
