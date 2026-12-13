// Motore di matching (Vista SYMBIOSIS e riepilogo HUB4AIT). Funzioni pure, senza UI.
// Per ogni coppia (uscita di un'impresa, ingresso di un'altra) calcola un punteggio 0-100
// come media pesata di cinque criteri, poi applica barriere e fattori abilitanti.

import { COMPATIBILITA, CONTINUITA, tipoDi, unitaDi, etichettaCategoria } from '../data/tassonomia.js';
import { PARAMETRI_ECONOMICI } from '../data/coefficienti.js';
import { valutaQualificazione, ETICHETTE_ESITO } from './normativa.js';
import { calcolaEconomia, calcolaAmbiente, stimaTempiMesi, fmtNum, fmtEuro, fmtPct } from './stime.js';

// ---------- Parametri di default (visibili e regolabili nel pannello) ----------

export const PESI_DEFAULT = { flusso: 25, distanza: 20, quantita: 20, normativa: 15, economia: 20 };
export const BARRIERE_DEFAULT = { investimento: 0.4, tecnologica: 0.3, amministrativa: 0.5, normativa: 0.5 };
export const ABILITANTI_DEFAULT = { fiducia: 0.6, dati: 0.5, incentivi: 0.5, intermediario: 0.5, certezza: 0.5 };

export const PARAMETRI_DEFAULT = {
  pesi: PESI_DEFAULT,
  barriere: BARRIERE_DEFAULT,
  abilitanti: ABILITANTI_DEFAULT,
  configurazione: 'ASI',
  modello: 'continuo',
  distanzaMax: 60,
  costoTkm: PARAMETRI_ECONOMICI.costoTrasportoPerTkm,
};

// Effetto della configurazione territoriale sui fattori abilitanti di partenza (Cap. 1 e 2).
// Sono scelte del modello, non misure: vanno dichiarate come tali.
export const EFFETTI_CONFIGURAZIONE = {
  ASI: {
    fiducia: -0.1, dati: -0.1, incentivi: 0, intermediario: -0.15, certezza: 0,
    descrizione: 'Logica urbanistica: l’agglomerato nasce per localizzare le imprese, non per farle collaborare. Partono più in basso su fiducia, dati e intermediazione.',
  },
  distretto: {
    fiducia: 0.15, dati: 0.05, incentivi: 0, intermediario: 0, certezza: 0,
    descrizione: 'Logica socio-economica: il capitale sociale e la filiera aiutano la fiducia, ma non garantiscono la condivisione dei dati.',
  },
  APEA: {
    fiducia: 0.05, dati: 0.15, incentivi: 0.05, intermediario: 0.1, certezza: 0.1,
    descrizione: 'Logica ambientale: l’area crea il contesto ideale per gli scambi, senza imporli.',
  },
};

// Pesi con cui le barriere concorrono alla pressione. La normativa è la più rilevante (Cap. 2).
export const PESI_BARRIERE = { investimento: 1, tecnologica: 1, amministrativa: 1, normativa: 1.5 };
export const ETICHETTE_BARRIERE = {
  investimento: 'Investimento iniziale',
  tecnologica: 'Compatibilità tecnologica',
  amministrativa: 'Onere amministrativo',
  normativa: 'Qualificazione normativa',
};
export const ETICHETTE_ABILITANTI = {
  fiducia: 'Fiducia tra imprese',
  dati: 'Condivisione dei dati',
  incentivi: 'Incentivi disponibili',
  intermediario: 'Intermediario (ENEA, università, associazioni)',
  certezza: 'Certezza normativa',
};
export const ETICHETTE_CRITERI = {
  flusso: 'Compatibilità del flusso',
  distanza: 'Distanza e logistica',
  quantita: 'Quantità e continuità',
  normativa: 'Qualificazione normativa',
  economia: 'Convenienza economica',
};

export const SOGLIA_REALIZZABILE = 60;
export const SOGLIA_APPROFONDIRE = 50;
export const DISTANZA_NEUTRA_KM = 5;
// Nel modello batch la vicinanza conta meno: il limite di distanza si allarga di questo fattore.
export const DISTANZA_SCALA_BATCH = 1.5;
// Nel modello batch la fornitura è più precaria: la continuità vale questa quota.
export const FATTORE_PRECARIETA_BATCH = 0.85;

// End of Waste rispettato vale quanto il sottoprodotto: il materiale non è più rifiuto e non resta procedura da avviare.
const PUNTI_NORMATIVI = { sottoprodotto: 100, end_of_waste_rispettato: 100, verifica_specifica: 70, end_of_waste: 55, rifiuto: 15 };

export const STATI = {
  realizzabile: { label: 'Realizzabile', tono: 'verde' },
  da_approfondire: { label: 'Da approfondire', tono: 'ocra' },
  frenato_barriere: { label: 'Frenato dalle barriere', tono: 'terra' },
  bloccato_normativa: { label: 'Bloccato dalla normativa', tono: 'bordeaux' },
  non_conveniente: { label: 'Non conveniente', tono: 'grigio' },
  troppo_distante: { label: 'Troppo distante', tono: 'grigio' },
  incompatibile: { label: 'Incompatibile', tono: 'grigio' },
};

// ---------- Funzioni di supporto ----------

const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
const clamp01 = (x) => clamp(x, 0, 1);
const arrotonda1 = (x) => Math.round(x * 10) / 10;

export function haversineKm(a, b) {
  const R = 6371;
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Qualità: il livello offerto deve essere almeno quello richiesto. Un gradino sotto vale 0,6; due o più gradini sotto vale 0,2.
export function qualitaFactor(qualitaOfferta = 1, qualitaRichiesta = 1) {
  if (qualitaOfferta >= qualitaRichiesta) return 1;
  if (qualitaOfferta === qualitaRichiesta - 1) return 0.6;
  return 0.2;
}

export function normalizzaParametri(p = {}) {
  return {
    ...PARAMETRI_DEFAULT,
    ...p,
    pesi: { ...PESI_DEFAULT, ...(p.pesi ?? {}) },
    barriere: { ...BARRIERE_DEFAULT, ...(p.barriere ?? {}) },
    abilitanti: { ...ABILITANTI_DEFAULT, ...(p.abilitanti ?? {}) },
  };
}

// Fattori abilitanti dopo l'effetto della configurazione territoriale.
export function fattoriEffettivi(p) {
  const effetti = EFFETTI_CONFIGURAZIONE[p.configurazione] ?? {};
  const valori = {};
  for (const chiave of Object.keys(ABILITANTI_DEFAULT)) {
    valori[chiave] = clamp01((p.abilitanti[chiave] ?? 0) + (effetti[chiave] ?? 0));
  }
  const chiavi = Object.keys(ABILITANTI_DEFAULT);
  valori.media = chiavi.reduce((s, k) => s + valori[k], 0) / chiavi.length;
  return valori;
}

// Il modello continuo richiede investimenti congiunti più pesanti (+0,1 sull'investimento).
export function barriereEffettive(p) {
  const b = { ...p.barriere };
  if (p.modello === 'continuo') b.investimento = clamp01(b.investimento + 0.1);
  return b;
}

// Moltiplicatore: ogni coppia di barriere "alte" (>0,6) si rafforza a vicenda: +20% per coppia.
export function effettoBarriere(barriere) {
  const pesi = Object.values(PESI_BARRIERE);
  const somma = Object.entries(PESI_BARRIERE).reduce((s, [k, w]) => s + w * (barriere[k] ?? 0), 0);
  const pressione = somma / pesi.reduce((a, b) => a + b, 0);
  const nAlte = Object.keys(PESI_BARRIERE).filter((k) => (barriere[k] ?? 0) > 0.6).length;
  const coppie = (nAlte * (nAlte - 1)) / 2;
  const moltiplicatore = 1 + 0.2 * coppie;
  const penalita = Math.min(0.9, pressione * moltiplicatore * 0.6);
  return { pressione, nAlte, coppie, moltiplicatore, penalita };
}

// ---------- Valutazione di una coppia ----------

export function valutaCoppia({ out, inp, impOut, impIn }, p) {
  const base = {
    id: `${out.id}__${inp.id}`,
    flussoOut: out.id,
    flussoIn: inp.id,
    out,
    inp,
    cedente: impOut,
    ricevente: impIn,
    categoria: out.categoria,
    tipo: tipoDi(out),
    unita: unitaDi(out),
    distanzaKm: null,
    limiteKm: null,
    punteggio: null,
    criteri: null,
    stato: null,
    motivo: null,
  };

  const compat = COMPATIBILITA[inp.categoria]?.[out.categoria];
  if (compat === undefined) {
    return {
      ...base,
      stato: 'incompatibile',
      motivo: `«${etichettaCategoria(out.categoria)}» non può alimentare «${etichettaCategoria(inp.categoria)}»: le categorie non sono compatibili.`,
    };
  }

  const distanzaKm = haversineKm(impOut, impIn);
  const scala = p.modello === 'batch' ? DISTANZA_SCALA_BATCH : 1;
  const limiteKm = p.distanzaMax * scala;
  if (distanzaKm > limiteKm) {
    return {
      ...base,
      distanzaKm,
      limiteKm,
      stato: 'troppo_distante',
      motivo: `I siti distano ${fmtNum(distanzaKm, 1)} km, oltre il limite di ${fmtNum(limiteKm)} km per questo modello.`,
    };
  }

  // La quantità in ingresso è la quota di materia prima seconda che il ricevente può integrare
  // accanto alla materia vergine, non il suo fabbisogno totale: il flusso non deve coprire il fabbisogno.
  // Il criterio misura quindi quanta parte del flusso offerto trova impiego presso il ricevente.
  const qMatch = Math.min(out.quantita, inp.quantita);
  const utilizzo = out.quantita > 0 ? qMatch / out.quantita : 0;
  // Quota dell'integrazione possibile occupata dal flusso: solo informativa, non entra nel punteggio.
  const copertura = inp.quantita > 0 ? Math.min(1, out.quantita / inp.quantita) : 0;
  const qf = qualitaFactor(out.qualita, inp.qualita);
  const contPair = Math.min(CONTINUITA[out.continuita] ?? 0.5, CONTINUITA[inp.continuita] ?? 0.5)
    * (p.modello === 'batch' ? FATTORE_PRECARIETA_BATCH : 1);

  const normativa = valutaQualificazione(out);
  const economia = calcolaEconomia({ out, inp, qMatch, distanzaKm, costoTkm: p.costoTkm });
  const ambiente = calcolaAmbiente({ out, qMatch });

  const punteggiCriteri = {
    flusso: 100 * compat * qf,
    distanza: distanzaKm <= DISTANZA_NEUTRA_KM
      ? 100
      : clamp(100 * (1 - (distanzaKm - DISTANZA_NEUTRA_KM) / Math.max(1, limiteKm - DISTANZA_NEUTRA_KM)), 0, 100),
    quantita: 100 * utilizzo * contPair,
    normativa: PUNTI_NORMATIVI[normativa.esito],
    economia: economia.scoreEconomico,
  };

  const spiegazioni = {
    flusso: `Affinità tra le categorie ${fmtPct(compat)}; qualità ${qf === 1 ? 'sufficiente' : qf >= 0.6 ? 'di poco sotto la richiesta' : 'insufficiente'}.`,
    distanza: `${fmtNum(distanzaKm, 1)} km in linea d’aria, su un limite di ${fmtNum(limiteKm)} km.`,
    quantita: `Il ricevente integra il ${fmtPct(utilizzo)} del flusso offerto, a parziale sostituzione della materia vergine; continuità del rapporto ${fmtPct(contPair)}.`,
    normativa: `Esito: ${ETICHETTE_ESITO[normativa.esito]}.`,
    economia: `Vantaggio netto stimato ${fmtEuro(economia.netto)} l’anno.`,
  };

  const somma = Object.values(p.pesi).reduce((a, b) => a + b, 0) || 1;
  let totalePesato = 0;
  const criteri = {};
  for (const chiave of Object.keys(punteggiCriteri)) {
    const score = punteggiCriteri[chiave];
    criteri[chiave] = { score: arrotonda1(score), peso: p.pesi[chiave] ?? 0, spiegazione: spiegazioni[chiave] };
    totalePesato += (p.pesi[chiave] ?? 0) * score;
  }
  const punteggioBase = totalePesato / somma;

  const barriere = barriereEffettive(p);
  const effBarriere = effettoBarriere(barriere);
  const abilitanti = fattoriEffettivi(p);
  const moltiplicatoreAbilitanti = 0.8 + 0.4 * abilitanti.media;
  const punteggio = Math.round(clamp(punteggioBase * (1 - effBarriere.penalita) * moltiplicatoreAbilitanti, 0, 100));

  let stato;
  let motivo = null;
  if (normativa.esito === 'rifiuto') {
    stato = 'bloccato_normativa';
    motivo = 'Il flusso resta rifiuto: lo scambio richiede adempimenti completi.';
  } else if (economia.netto <= 0) {
    stato = 'non_conveniente';
    motivo = 'Il costo logistico supera il risparmio stimato.';
  } else if (punteggio >= SOGLIA_REALIZZABILE) {
    stato = 'realizzabile';
  } else if (punteggio >= SOGLIA_APPROFONDIRE) {
    stato = 'da_approfondire';
  } else {
    stato = 'frenato_barriere';
    motivo = 'Il punteggio resta sotto soglia per effetto delle barriere.';
  }

  return {
    ...base,
    distanzaKm,
    limiteKm,
    qMatch,
    utilizzo,
    copertura,
    contPair,
    qf,
    compat,
    criteri,
    punteggioBase: arrotonda1(punteggioBase),
    barriere,
    effettoBarriere: effBarriere,
    fattoriAbilitanti: abilitanti,
    moltiplicatoreAbilitanti,
    punteggio,
    stato,
    motivo,
    normativa,
    economia,
    ambiente,
    tempiMesi: stimaTempiMesi(normativa.esito, barriere),
  };
}

// ---------- Analisi di un intero registro ----------

export function analizzaRegistro(dataset, parametriGrezzi) {
  const p = normalizzaParametri(parametriGrezzi);
  const imprese = new Map(dataset.imprese.map((i) => [i.id, i]));
  const uscite = dataset.flussi.filter((f) => f.direzione === 'output');
  const entrate = dataset.flussi.filter((f) => f.direzione === 'input');

  const coppie = [];
  for (const out of uscite) {
    for (const inp of entrate) {
      if (out.impresaId === inp.impresaId) continue;
      const impOut = imprese.get(out.impresaId);
      const impIn = imprese.get(inp.impresaId);
      if (!impOut || !impIn) continue;
      coppie.push(valutaCoppia({ out, inp, impOut, impIn }, p));
    }
  }

  const candidati = coppie
    .filter((c) => c.punteggio !== null)
    .sort((a, b) => b.punteggio - a.punteggio || a.id.localeCompare(b.id));
  const scartati = coppie.filter((c) => c.punteggio === null);

  const conta = (stato) => coppie.filter((c) => c.stato === stato).length;
  const attivi = coppie.filter((c) => c.stato === 'realizzabile' || c.stato === 'da_approfondire');
  const somma = (f) => attivi.reduce((s, c) => s + f(c), 0);
  const tempi = attivi.map((c) => c.tempiMesi);

  const riepilogo = {
    valutate: coppie.length,
    candidati: candidati.length,
    realizzabili: conta('realizzabile'),
    daApprofondire: conta('da_approfondire'),
    frenati: conta('frenato_barriere'),
    bloccatiNormativa: conta('bloccato_normativa'),
    nonConvenienti: conta('non_conveniente'),
    incompatibili: conta('incompatibile'),
    troppoDistanti: conta('troppo_distante'),
    benefici: {
      economiciAnnui: somma((c) => c.economia.netto),
      co2T: somma((c) => c.ambiente.co2T),
      discaricaT: somma((c) => c.ambiente.discaricaEvitataT),
      materiaPrimaT: somma((c) => c.ambiente.materiaPrimaSostituitaT),
      acquaM3: somma((c) => c.ambiente.acquaM3),
      energiaMWh: somma((c) => c.ambiente.energiaMWh),
      tempoMedioMesi: tempi.length ? Math.round(tempi.reduce((a, b) => a + b, 0) / tempi.length) : null,
    },
  };

  return { parametri: p, coppie, candidati, scartati, riepilogo };
}
