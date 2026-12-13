import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE } from '../data/imprese.js';
import {
  analizzaRegistro, valutaCoppia, normalizzaParametri, PARAMETRI_DEFAULT, haversineKm,
  effettoBarriere, PESI_DEFAULT,
} from '../js/matching.js';

const trova = (r, id) => r.coppie.find((c) => c.id === id);
const esegui = (parametri = {}, ds = SAMPLE) => analizzaRegistro(ds, { ...PARAMETRI_DEFAULT, ...parametri });

test('coppia compatibile e vicina: candidata con punteggio e criteri spiegati', () => {
  const m = trova(esegui(), 'F-01__F-02');
  assert.ok(m.punteggio !== null, 'il match deve avere un punteggio');
  assert.ok(['realizzabile', 'da_approfondire', 'frenato_barriere'].includes(m.stato));
  for (const k of Object.keys(PESI_DEFAULT)) {
    assert.ok(m.criteri[k].spiegazione.length > 0, `spiegazione mancante per ${k}`);
  }
});

test('coppia incompatibile: scartata per categoria, senza punteggio', () => {
  const m = trova(esegui(), 'F-04__F-08'); // calore di processo non può alimentare acqua industriale
  assert.equal(m.stato, 'incompatibile');
  assert.equal(m.punteggio, null);
  assert.match(m.motivo, /non può alimentare/);
});

test('coppia troppo distante: scartata per distanza oltre il limite', () => {
  const m = trova(esegui(), 'F-03__F-02'); // Puglia → Campania, circa 130 km
  assert.equal(m.stato, 'troppo_distante');
  assert.ok(m.distanzaKm > 100);
});

test('flusso che richiede End of Waste: il punteggio normativo è inferiore al sottoprodotto', () => {
  const eow = trova(esegui(), 'F-15__F-16');
  const sp = trova(esegui(), 'F-01__F-02');
  assert.equal(eow.normativa.esito, 'end_of_waste');
  assert.ok(eow.criteri.normativa.score < sp.criteri.normativa.score);
});

test('flusso che resta rifiuto: bloccato dalla normativa', () => {
  const m = trova(esegui(), 'F-21__F-12');
  assert.equal(m.normativa.esito, 'rifiuto');
  assert.equal(m.stato, 'bloccato_normativa');
});

test('i pesi cambiano il punteggio: pesare solo la quantità porta alla quota di flusso integrata', () => {
  const base = trova(esegui(), 'F-07__F-09'); // il ricevente integra 60.000 m³ su 180.000 offerti = 33%
  const solo = trova(esegui({
    pesi: { flusso: 0, distanza: 0, quantita: 50, normativa: 0, economia: 0 },
  }), 'F-07__F-09');
  assert.ok(solo.punteggio < base.punteggio, 'con solo la quantità il match deve scendere');
  assert.ok(solo.criteri.quantita.score < 40);
});

test('quantità come integrazione: un flusso piccolo rispetto alla quota integrabile non è penalizzato', () => {
  const m = trova(esegui(), 'F-13__F-14'); // 65 t offerte, 500 t integrabili
  assert.equal(m.utilizzo, 1);
  assert.ok(m.copertura < 0.2, 'la quota dell’integrazione resta solo informativa');
  assert.ok(m.criteri.quantita.score >= 80);
});

test('moltiplicatore delle barriere: due barriere alte si amplificano più della somma dei singoli effetti', () => {
  const una = effettoBarriere({ investimento: 0.7, tecnologica: 0.4, amministrativa: 0.4, normativa: 0.3 });
  const due = effettoBarriere({ investimento: 0.7, tecnologica: 0.7, amministrativa: 0.4, normativa: 0.3 });
  assert.equal(una.moltiplicatore, 1);
  assert.ok(due.moltiplicatore > 1, 'con due barriere alte il moltiplicatore deve superare 1');
  assert.ok(due.penalita > una.penalita, 'più barriere alte, più penalità');
});

test('barriere più alte abbassano il punteggio finale', () => {
  const bassa = trova(esegui({ barriere: { investimento: 0.1, tecnologica: 0.1, amministrativa: 0.1, normativa: 0.1 } }), 'F-01__F-02');
  const alta = trova(esegui({ barriere: { investimento: 0.9, tecnologica: 0.9, amministrativa: 0.9, normativa: 0.9 } }), 'F-01__F-02');
  assert.ok(alta.punteggio < bassa.punteggio);
});

test('il modello batch allarga il limite di distanza: un match a 70 km passa nel batch e cade nel continuo', () => {
  const ds = {
    imprese: [
      { id: 'A', nome: 'A', ateco: '13.20', dimensione: 'pmi', lat: 41.0, lon: 14.0, zona: 'Nord', configurazione: 'ASI' },
      { id: 'B', nome: 'B', ateco: '17.21', dimensione: 'pmi', lat: 41.0 + 70 / 111.2, lon: 14.0, zona: 'Nord', configurazione: 'ASI' },
    ],
    flussi: [
      { id: 'X1', impresaId: 'A', direzione: 'output', categoria: 'scarto_tessile', descrizione: 'x', quantita: 100, qualita: 2, continuita: 'continuo', costo: 100, statoDichiarato: 'sottoprodotto', requisiti: { parteProcesso: 'si', usoCerto: 'si', usoDiretto: 'si', usoLegale: 'si', usoComune: 'si', mercato: 'si', specifiche: 'si', impatti: 'si' } },
      { id: 'X2', impresaId: 'B', direzione: 'input', categoria: 'fibre_imballaggi', descrizione: 'y', quantita: 100, qualita: 2, continuita: 'continuo', costo: 200, statoDichiarato: null, requisiti: {} },
    ],
  };
  const continuo = analizzaRegistro(ds, { ...PARAMETRI_DEFAULT, modello: 'continuo', distanzaMax: 60 });
  const batch = analizzaRegistro(ds, { ...PARAMETRI_DEFAULT, modello: 'batch', distanzaMax: 60 });
  assert.equal(continuo.coppie[0].stato, 'troppo_distante');
  assert.notEqual(batch.coppie[0].stato, 'troppo_distante');
});

test('un match in cui il costo logistico supera il risparmio è non conveniente', () => {
  const ds = {
    imprese: [
      { id: 'A', nome: 'A', ateco: '13.20', dimensione: 'pmi', lat: 41.0, lon: 14.0, zona: 'Nord', configurazione: 'ASI' },
      { id: 'B', nome: 'B', ateco: '17.21', dimensione: 'pmi', lat: 41.0, lon: 14.2, zona: 'Nord', configurazione: 'ASI' },
    ],
    flussi: [
      { id: 'X1', impresaId: 'A', direzione: 'output', categoria: 'scarto_tessile', descrizione: 'x', quantita: 100, qualita: 2, continuita: 'continuo', costo: 0, statoDichiarato: 'sottoprodotto', requisiti: { parteProcesso: 'si', usoCerto: 'si', usoDiretto: 'si', usoLegale: 'si', usoComune: 'si', mercato: 'si', specifiche: 'si', impatti: 'si' } },
      { id: 'X2', impresaId: 'B', direzione: 'input', categoria: 'fibre_imballaggi', descrizione: 'y', quantita: 100, qualita: 2, continuita: 'continuo', costo: 0, statoDichiarato: null, requisiti: {} },
    ],
  };
  const m = analizzaRegistro(ds, PARAMETRI_DEFAULT).coppie[0];
  assert.equal(m.stato, 'non_conveniente');
});

test('parametri incompleti vengono completati con i default', () => {
  const p = normalizzaParametri({ modello: 'batch' });
  assert.equal(p.modello, 'batch');
  assert.equal(p.pesi.quantita, PESI_DEFAULT.quantita);
  assert.equal(p.barriere.normativa, PARAMETRI_DEFAULT.barriere.normativa);
});

test('valutaCoppia restituisce comunque un oggetto coerente per una coppia scartata', () => {
  const p = normalizzaParametri({});
  const impA = SAMPLE.imprese[0];
  const impB = SAMPLE.imprese[3];
  const out = SAMPLE.flussi.find((f) => f.id === 'F-01');
  const inp = SAMPLE.flussi.find((f) => f.id === 'F-04');
  const m = valutaCoppia({ out, inp, impOut: impA, impIn: impB }, p);
  assert.equal(m.stato, 'incompatibile');
  assert.equal(m.punteggio, null);
});

test('il riepilogo quadra: candidati più scartati uguale alle coppie valutate', () => {
  const an = esegui();
  assert.equal(an.candidati.length + an.scartati.length, an.riepilogo.valutate);
  assert.ok(an.candidati.length > 0);
});

test('le ordinazioni dei candidati sono in ordine decrescente di punteggio', () => {
  const an = esegui();
  for (let i = 1; i < an.candidati.length; i += 1) {
    assert.ok(an.candidati[i - 1].punteggio >= an.candidati[i].punteggio);
  }
});

test('la distanza di Haversine è coerente: un grado di longitudine a 41° vale circa 84 km', () => {
  const d = haversineKm({ lat: 41, lon: 14 }, { lat: 41, lon: 15 });
  assert.ok(d > 83 && d < 85, `valore ottenuto: ${d}`);
});
