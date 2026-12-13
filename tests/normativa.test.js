import { test } from 'node:test';
import assert from 'node:assert/strict';
import { valutaQualificazione } from '../js/normativa.js';

const tutti = (valore, extra = {}) => ({
  parteProcesso: valore, usoCerto: valore, usoDiretto: valore, usoLegale: valore,
  usoComune: valore, mercato: valore, specifiche: valore, impatti: valore, ...extra,
});

const materiale = (requisiti, stato = 'residuo') => ({
  id: 'F-T', impresaId: 'I-T', direzione: 'output', categoria: 'scarto_tessile',
  statoDichiarato: stato, requisiti,
});

test('materiale con tutte le condizioni del sottoprodotto soddisfatte: sottoprodotto riconoscibile', () => {
  const r = valutaQualificazione(materiale(tutti('si')));
  assert.equal(r.esito, 'sottoprodotto');
  assert.equal(r.conteggioSottoprodotto.si, 4);
  assert.equal(r.costo.importo, 0);
});

test('un solo dubbio sul sottoprodotto ma End of Waste non escluso: serve End of Waste caso per caso', () => {
  const r = valutaQualificazione(materiale(tutti('si', { usoCerto: 'dubbio' })));
  assert.equal(r.esito, 'end_of_waste');
  assert.equal(r.costo.periodicita, 'una tantum');
  assert.ok(r.costo.importo > 0);
});

test('un "no" su una condizione End of Waste e del sottoprodotto: resta rifiuto, con costo annuo', () => {
  const r = valutaQualificazione(materiale(tutti('si', { parteProcesso: 'no', impatti: 'no' })));
  assert.equal(r.esito, 'rifiuto');
  assert.equal(r.costo.periodicita, 'annuo');
});

test('energia e acqua non seguono il quadro dei materiali: verifica specifica', () => {
  const calore = { id: 'F-C', impresaId: 'I-C', direzione: 'output', categoria: 'calore_processo', statoDichiarato: 'residuo', requisiti: tutti('si') };
  assert.equal(valutaQualificazione(calore).esito, 'verifica_specifica');
});

test('requisiti mancanti sono trattati come dubbio, non come soddisfatti', () => {
  const r = valutaQualificazione(materiale({}));
  assert.notEqual(r.esito, 'sottoprodotto');
  assert.equal(r.conteggioSottoprodotto.si, 0);
});

test('dichiarato residuo ma condizioni soddisfatte: segnalata la distinzione tra residuo e sottoprodotto', () => {
  const r = valutaQualificazione(materiale(tutti('si'), 'residuo'));
  assert.match(r.discordanza, /residuo/i);
});

test('dichiarato End of Waste con le quattro condizioni dell’art. 184-ter soddisfatte: End of Waste rispettato, senza costi', () => {
  const r = valutaQualificazione(materiale(tutti('si'), 'end_of_waste'));
  assert.equal(r.esito, 'end_of_waste_rispettato');
  assert.equal(r.costo.importo, 0);
  assert.equal(r.discordanza, null);
});

test('dichiarato End of Waste ma con una condizione in dubbio: niente esito rispettato e discordanza esplicita', () => {
  const r = valutaQualificazione(materiale(tutti('si', { mercato: 'dubbio', usoCerto: 'dubbio' }), 'end_of_waste'));
  assert.equal(r.esito, 'end_of_waste');
  assert.match(r.discordanza, /End of Waste/);
});

test('dichiarato sottoprodotto ma condizioni non soddisfatte: discordanza esplicita', () => {
  const r = valutaQualificazione(materiale(tutti('si', { usoLegale: 'no' }), 'sottoprodotto'));
  assert.equal(r.esito, 'end_of_waste');
  assert.match(r.discordanza, /sottoprodotto/);
});
