// Persistenza in localStorage e validazione dei dati importati. Nessuna logica di calcolo.

import { CATEGORIE } from '../data/tassonomia.js';

export const CHIAVI = {
  SIMBIOSI: 'gaia.simbiosi.dataset.v1',
  HUB: 'gaia.hub4ait.dataset.v1',
  PARAMETRI: 'gaia.parametri.v1',
};

const copia = (x) => structuredClone(x);

export function leggi(chiave, predefinito, controllo = () => true) {
  try {
    const grezzo = window.localStorage.getItem(chiave);
    if (grezzo) {
      const valore = JSON.parse(grezzo);
      if (controllo(valore)) return valore;
    }
  } catch {
    // Dati corrotti: si torna al predefinito senza bloccare l'app.
  }
  return copia(predefinito);
}

export function scrivi(chiave, valore) {
  try {
    window.localStorage.setItem(chiave, JSON.stringify(valore));
    return true;
  } catch {
    return false;
  }
}

// Restituisce il messaggio di errore oppure null se il dataset è valido.
export function errore(ds) {
  if (!ds || typeof ds !== 'object') return 'Il file non contiene un oggetto JSON valido.';
  if (!Array.isArray(ds.imprese) || !Array.isArray(ds.flussi)) return 'Mancano gli elenchi "imprese" e "flussi".';
  const ids = new Set();
  for (const i of ds.imprese) {
    if (!i?.id || !i?.nome || !Number.isFinite(Number(i.lat)) || !Number.isFinite(Number(i.lon))) {
      return `Impresa non valida: ${i?.id ?? 'senza identificativo'}.`;
    }
    ids.add(i.id);
  }
  for (const f of ds.flussi) {
    if (!ids.has(f?.impresaId)) return `Il flusso ${f?.id ?? '?'} si riferisce a un’impresa inesistente.`;
    if (!['input', 'output'].includes(f.direzione)) return `Il flusso ${f.id} ha una direzione non valida.`;
    if (!CATEGORIE[f.categoria]) return `Il flusso ${f.id} ha una categoria sconosciuta: ${f.categoria}.`;
    if (!(Number(f.quantita) >= 0)) return `Il flusso ${f.id} ha una quantità non valida.`;
  }
  return null;
}

export const copiaDati = copia;
