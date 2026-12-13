import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcolaEconomia, calcolaAmbiente, costoLogisticoAnnuo, stimaTempiMesi } from '../js/stime.js';

const sottoprodotto = { id: 'O', categoria: 'scarto_tessile', costo: 180, quantita: 420 };
const fibre = { id: 'I', categoria: 'fibre_imballaggi', costo: 260, quantita: 380 };

test('economia: risparmio di chi cede più quello di chi riceve, meno la logistica', () => {
  const e = calcolaEconomia({ out: sottoprodotto, inp: fibre, qMatch: 380, distanzaKm: 5, costoTkm: 0.12 });
  assert.equal(e.risparmioCedente, 380 * 180);
  assert.equal(e.risparmioRicevente, 380 * 260 * 0.6);
  assert.equal(e.logistica, 2 * 5 * 380 * 0.12);
  assert.equal(e.netto, e.risparmioCedente + e.risparmioRicevente - e.logistica);
  assert.ok(e.scoreEconomico > 0 && e.scoreEconomico <= 100);
});

test('economia: con costi logistici superiori al risparmio il punteggio economico è zero', () => {
  const e = calcolaEconomia({ out: { ...sottoprodotto, costo: 0 }, inp: { ...fibre, costo: 0 }, qMatch: 380, distanzaKm: 50, costoTkm: 0.5 });
  assert.ok(e.netto < 0);
  assert.equal(e.scoreEconomico, 0);
});

test('logistica per l’acqua usa la tariffa di tubazione, non quella su gomma', () => {
  const acqua = costoLogisticoAnnuo({ tipo: 'acqua', distanzaKm: 10, quantita: 1000, costoTkm: 0.12 });
  const gomma = costoLogisticoAnnuo({ tipo: 'materiale', distanzaKm: 10, quantita: 1000, costoTkm: 0.12 });
  assert.ok(acqua < gomma);
});

test('ambiente: un flusso materiale evita discarica e materia prima; l’acqua conta i metri cubi', () => {
  const m = calcolaAmbiente({ out: sottoprodotto, qMatch: 380 });
  assert.equal(m.discaricaEvitataT, 380);
  assert.equal(m.materiaPrimaSostituitaT, 380);
  assert.ok(m.co2T > 0);
  const a = calcolaAmbiente({ out: { categoria: 'acque_trattate' }, qMatch: 90000 });
  assert.equal(a.acquaM3, 90000);
  assert.equal(a.discaricaEvitataT, 0);
});

test('tempi: l’investimento e l’onere amministrativo allungano l’avvio', () => {
  const leggeri = stimaTempiMesi('sottoprodotto', { investimento: 0, amministrativa: 0 });
  const pesanti = stimaTempiMesi('sottoprodotto', { investimento: 1, amministrativa: 1 });
  assert.ok(pesanti > leggeri);
});
