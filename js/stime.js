// Stime economiche e ambientali. Funzioni pure.
// Tutte le cifre sono STIME dimostrative: i coefficienti stanno in data/coefficienti.js e sono da validare.

import { tipoDi } from '../data/tassonomia.js';
import { PARAMETRI_ECONOMICI as P, COEFFICIENTI_AMBIENTALI as CA } from '../data/coefficienti.js';

const fmtIt = (opzioni) => new Intl.NumberFormat('it-IT', opzioni);

export const fmtNum = (n, decimali = 0) => {
  if (!Number.isFinite(n)) return '—';
  return fmtIt({ maximumFractionDigits: decimali, minimumFractionDigits: 0 }).format(n);
};

export const fmtEuro = (n) => {
  if (!Number.isFinite(n)) return '—';
  return fmtIt({ style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n);
};

export const fmtPct = (n) => `${Math.round((Number.isFinite(n) ? n : 0) * 100)}%`;

// Costo logistico annuo di andata e ritorno. Per acqua ed energia si usa una tariffa di rete (tubazioni):
// è un'approssimazione, perché un tubo non viaggia come un camion.
export function costoLogisticoAnnuo({ tipo, distanzaKm, quantita, costoTkm }) {
  const tariffa = tipo === 'acqua' || tipo === 'energia'
    ? P.costoTubazionePerUnitaKm[tipo]
    : costoTkm;
  return 2 * distanzaKm * quantita * tariffa;
}

// Convenienza: risparmio di chi cede + risparmio di chi riceve - costo logistico.
// Il punteggio economico vale 100 quando il vantaggio netto è almeno la metà del valore dei flussi coinvolti.
export function calcolaEconomia({ out, inp, qMatch, distanzaKm, costoTkm }) {
  const tipo = tipoDi(out);
  const risparmioCedente = qMatch * (out.costo || 0);
  const risparmioRicevente = qMatch * (inp.costo || 0) * P.quotaRisparmioRicevente;
  const logistica = costoLogisticoAnnuo({ tipo, distanzaKm, quantita: qMatch, costoTkm });
  const netto = risparmioCedente + risparmioRicevente - logistica;
  const valoreRiferimento = qMatch * ((out.costo || 0) + (inp.costo || 0));
  const scoreEconomico = netto <= 0 || valoreRiferimento <= 0
    ? 0
    : Math.min(100, (netto / (0.5 * valoreRiferimento)) * 100);
  return { risparmioCedente, risparmioRicevente, logistica, netto, valoreRiferimento, scoreEconomico };
}

export function calcolaAmbiente({ out, qMatch }) {
  const tipo = tipoDi(out);
  const materiale = tipo === 'materiale';
  const coefficiente = CA.co2PerUnita[out.categoria] ?? 0;
  return {
    discaricaEvitataT: materiale ? qMatch : 0,
    materiaPrimaSostituitaT: materiale ? qMatch : 0,
    acquaM3: tipo === 'acqua' ? qMatch : 0,
    energiaMWh: tipo === 'energia' ? qMatch : 0,
    co2T: qMatch * coefficiente,
  };
}

// Mesi di avvio: base normativa più un supplemento per investimento e onere amministrativo.
export function stimaTempiMesi(esito, barriere) {
  const base = P.tempiBaseMesi[esito] ?? 6;
  return base + Math.round(6 * (barriere.investimento ?? 0)) + Math.round(3 * (barriere.amministrativa ?? 0));
}
