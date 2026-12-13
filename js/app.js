// Interfaccia: stato, viste, eventi. Nessuna formula di calcolo qui: tutto passa dai moduli puri.

import { SAMPLE } from '../data/imprese.js';
import { REALI } from '../data/imprese-reali.js';
import { SCENARI } from '../data/scenari.js';
import {
  CATEGORIE, TIPI, CONTINUITA, ETICHETTE_CONTINUITA, DIMENSIONI, CONFIGURAZIONI, DIVISIONI_ATECO,
  STATI_FLUSSO, tipoDi, unitaDi, etichettaCategoria,
} from '../data/tassonomia.js';
import { ADDETTI_PER_DIMENSIONE, PARAMETRI_ECONOMICI } from '../data/coefficienti.js';
import {
  analizzaRegistro, normalizzaParametri, PARAMETRI_DEFAULT, EFFETTI_CONFIGURAZIONE, STATI,
  fattoriEffettivi, barriereEffettive, effettoBarriere, ETICHETTE_BARRIERE, ETICHETTE_ABILITANTI,
  ETICHETTE_CRITERI, DISTANZA_SCALA_BATCH, SOGLIA_REALIZZABILE, SOGLIA_APPROFONDIRE,
} from './matching.js';
import { CONDIZIONI_SOTTOPRODOTTO, CONDIZIONI_END_OF_WASTE, ETICHETTE_ESITO } from './normativa.js';
import { costruisciScheda, AVVISO_MATCH, limitiPer } from './narrativa.js';
import { fmtEuro, fmtNum, fmtPct } from './stime.js';
import { leggi, scrivi, errore, copiaDati, CHIAVI } from './store.js';

// ---------- Costanti di presentazione ----------

const FASI = [
  { n: 1, romano: 'I', titolo: 'Analisi del territorio', lede: 'Il territorio come database: ogni impresa è un punto, ogni flusso una freccia. La mappa mostra cosa esce e cosa entra, dove.' },
  { n: 2, romano: 'II', titolo: 'Workshop con le imprese', lede: 'Ogni impresa dichiara i propri flussi in uscita (ciò che cede) e in entrata (ciò che le serve). Qui si modifica il registro.' },
  { n: 3, romano: 'III', titolo: 'Fattibilità tecnica, normativa ed economica', lede: 'Per ogni match candidato, le tre analisi restano separate: il fatto che una tecnologia funzioni non dice che il flusso sia un sottoprodotto, né che lo scambio convenga.' },
  { n: 4, romano: 'IV', titolo: 'Scheda del match e manuale operativo', lede: 'La scheda racconta il match in prosa: il processo, cosa pesa sul punteggio, i vantaggi, le barriere, i rischi e i passi successivi con i soggetti da coinvolgere.' },
];

const QUALITA_TESTO = { 1: 'grezzo o non trattato', 2: 'trattato in parte', 3: 'pronto all’uso' };
const TONO_ESITO = { sottoprodotto: 'verde', end_of_waste_rispettato: 'verde', end_of_waste: 'ocra', rifiuto: 'bordeaux', verifica_specifica: 'grigio' };
const SI_NO_DUBBIO = { si: 'Sì', no: 'No', dubbio: 'Dubbio' };

const INFORMAZIONI_PARAMETRI = {
  'pesi.flusso': 'Cap. 1: compatibilità di categoria e livello di qualità.',
  'pesi.distanza': 'Cap. 1: la prossimità è decisiva perché i costi logistici non annullino il beneficio.',
  'pesi.quantita': 'Cap. 1-2: la fornitura deve coprire la domanda, con una continuità adeguata.',
  'pesi.normativa': 'Cap. 2: sottoprodotto, End of Waste o rifiuto, con tempi e costi.',
  'pesi.economia': 'Cap. 2: risparmio di chi cede e di chi riceve, meno il costo logistico.',
  'abilitanti.fiducia': 'Cap. 2, fattore socio-culturale: fiducia e apertura alla collaborazione.',
  'abilitanti.dati': 'Cap. 2, fattore informativo: dati sui flussi, piattaforme, LCA.',
  'abilitanti.incentivi': 'Cap. 2, fattore economico e istituzionale: incentivi disponibili.',
  'abilitanti.intermediario': 'Cap. 2: università, associazioni ed ENEA come intermediari.',
  'abilitanti.certezza': 'Cap. 2: certezza normativa e procedure semplici.',
  'barriere.investimento': 'Cap. 2: investimenti iniziali, soprattutto per le PMI.',
  'barriere.tecnologica': 'Cap. 2: compatibilità tra i flussi e i processi.',
  'barriere.amministrativa': 'Cap. 2: adempimenti amministrativi, più pesanti per le PMI.',
  'barriere.normativa': 'Cap. 2: la barriera più rilevante. Pesa 1,5× e si somma alle altre.',
  configurazione: 'Cap. 1: agglomerato ASI, distretto o APEA hanno logiche diverse e partono da fattori abilitanti diversi.',
  modello: 'Cap. 1: il continuo è top-down e stabile ma vulnerabile; il batch è bottom-up, flessibile e precario.',
  distanzaMax: 'Cap. 1: oltre questa distanza in linea d’aria il match è escluso. Nel batch il limite si allarga.',
  costoTkm: 'Cap. 1-2: costo del trasporto per tonnellata-km. È un’ipotesi da validare.',
};

// Dataset caricabili dal pannello. Il primo è quello predefinito alla prima apertura.
const DATASET_PRONTI = {
  reali: { nome: 'imprese reali (ASI Campania)', dati: REALI },
  fittizio: { nome: 'caso fittizio «Volturno Sud»', dati: SAMPLE },
};

// ---------- Stato ----------

const S = {
  vista: 'simbiosi',
  fase: 1,
  filtri: { tipo: 'tutti', zona: 'tutte' },
  impresaId: null,
  matchId: null,
  tabMatch: 'candidati',
  scenarioA: 'kalundborg',
  scenarioB: 'santa-croce',
  dataset: leggi(CHIAVI.SIMBIOSI, REALI, (v) => !errore(v)),
  hub: leggi(CHIAVI.HUB, REALI, (v) => !errore(v)),
  parametri: normalizzaParametri(leggi(CHIAVI.PARAMETRI, PARAMETRI_DEFAULT, (v) => v && typeof v === 'object')),
  mappa: null,
  raf: 0,
};

let dopoRender = null;

const $ = (sel, radice = document) => radice.querySelector(sel);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const dataOggi = () => new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

const impresaDi = (ds, id) => ds.imprese.find((i) => i.id === id) ?? null;
const timbro = (stato) => `<span class="timbro tono-${STATI[stato].tono}">${esc(STATI[stato].label)}</span>`;
const analisi = (ds = S.dataset) => analizzaRegistro(ds, S.parametri);

function nuovoId(prefisso, lista) {
  const massimo = lista.reduce((m, x) => {
    const n = parseInt(String(x.id).split('-').pop(), 10);
    return Number.isFinite(n) ? Math.max(m, n) : m;
  }, 0);
  return `${prefisso}-${String(massimo + 1).padStart(2, '0')}`;
}

function setPath(oggetto, percorso, valore) {
  const chiavi = percorso.split('.');
  let o = oggetto;
  for (const k of chiavi.slice(0, -1)) o = o[k];
  o[chiavi[chiavi.length - 1]] = valore;
}

function salva() {
  scrivi(CHIAVI.SIMBIOSI, S.dataset);
  scrivi(CHIAVI.HUB, S.hub);
  scrivi(CHIAVI.PARAMETRI, S.parametri);
}

function notifica(testo, errore = false) {
  const box = $('#avvisi');
  if (!box) return;
  box.textContent = testo;
  box.classList.toggle('errore', errore);
}

// ---------- Scheletro: navigazione, pannello, vista principale ----------

function renderNav() {
  document.querySelectorAll('[data-vista]').forEach((b) => {
    const attiva = b.dataset.vista === S.vista;
    b.setAttribute('aria-current', attiva ? 'page' : 'false');
    b.classList.toggle('attiva', attiva);
  });
}

function campoRange({ percorso, valore, min, max, step, scala = 1, etichetta, formato, tip }) {
  const mostrato = formato(valore);
  return `
    <label class="campo campo-range">
      <span class="etichetta">${esc(etichetta)}
        <span class="info" tabindex="0" data-tip="${esc(tip ?? INFORMAZIONI_PARAMETRI[percorso] ?? '')}" aria-label="${esc(tip ?? INFORMAZIONI_PARAMETRI[percorso] ?? '')}">i</span>
      </span>
      <span class="riga-range">
        <input type="range" min="${min}" max="${max}" step="${step}" value="${Math.round(valore * scala * 100) / 100}" data-param="${percorso}" data-scala="${scala}">
        <output>${esc(mostrato)}</output>
      </span>
    </label>`;
}

function renderPannello() {
  const p = S.parametri;
  const sommaPesi = Object.values(p.pesi).reduce((a, b) => a + b, 0) || 1;
  const pesi = Object.keys(ETICHETTE_CRITERI).map((k) => campoRange({
    percorso: `pesi.${k}`, valore: p.pesi[k], min: 0, max: 50, step: 1, scala: 1,
    etichetta: ETICHETTE_CRITERI[k], formato: () => `${Math.round((p.pesi[k] / sommaPesi) * 100)}%`,
  })).join('');
  const abilitanti = Object.keys(ETICHETTE_ABILITANTI).map((k) => campoRange({
    percorso: `abilitanti.${k}`, valore: p.abilitanti[k], min: 0, max: 100, step: 5, scala: 100,
    etichetta: ETICHETTE_ABILITANTI[k], formato: (v) => fmtPct(v),
  })).join('');
  const barriere = Object.keys(ETICHETTE_BARRIERE).map((k) => campoRange({
    percorso: `barriere.${k}`, valore: p.barriere[k], min: 0, max: 100, step: 5, scala: 100,
    etichetta: ETICHETTE_BARRIERE[k], formato: (v) => fmtPct(v),
  })).join('');

  $('#pannello').innerHTML = `
    <div class="pannello-testa">
      <p class="kicker">Parametri di simulazione</p>
      <p class="nota-pannello">Ogni valore ricalcola i risultati. I default sono scelte del modello, non misure.</p>
    </div>

    <details open class="sezione-parametri">
      <summary><span>P.1 Pesi del punteggio</span><small>${sommaPesi} pt</small></summary>
      ${pesi}
    </details>

    <details class="sezione-parametri">
      <summary><span>P.2 Fattori abilitanti</span><small>Cap. 2</small></summary>
      ${abilitanti}
    </details>

    <details class="sezione-parametri">
      <summary><span>P.3 Barriere</span><small>si rafforzano a vicenda</small></summary>
      ${barriere}
      <p class="nota-piccola">Ogni coppia di barriere alte (oltre il 60%) amplifica l’effetto del 20%. La normativa pesa 1,5×.</p>
    </details>

    <details open class="sezione-parametri">
      <summary><span>P.4 Territorio</span><small>Cap. 1</small></summary>
      <label class="campo">
        <span class="etichetta">Configurazione ${'<span class="info" tabindex="0" data-tip="' + esc(INFORMAZIONI_PARAMETRI.configurazione) + '" aria-label="' + esc(INFORMAZIONI_PARAMETRI.configurazione) + '">i</span>'}</span>
        <select data-param="configurazione">
          ${Object.entries(CONFIGURAZIONI).map(([k, v]) => `<option value="${k}" ${p.configurazione === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}
        </select>
        <small class="nota-piccola">${esc(EFFETTI_CONFIGURAZIONE[p.configurazione]?.descrizione ?? '')}</small>
      </label>
    </details>

    <details open class="sezione-parametri">
      <summary><span>P.5 Modello di rete e logistica</span><small>Cap. 1</small></summary>
      <fieldset class="campo">
        <legend class="etichetta">Modello di rete ${'<span class="info" tabindex="0" data-tip="' + esc(INFORMAZIONI_PARAMETRI.modello) + '" aria-label="' + esc(INFORMAZIONI_PARAMETRI.modello) + '">i</span>'}</legend>
        <label class="opzione"><input type="radio" name="modello" value="continuo" data-param="modello" ${p.modello === 'continuo' ? 'checked' : ''}> Continuo <small>top-down, stabile, vulnerabile all’uscita di un membro</small></label>
        <label class="opzione"><input type="radio" name="modello" value="batch" data-param="modello" ${p.modello === 'batch' ? 'checked' : ''}> Batch <small>bottom-up, flessibile, precario, vicinanza meno decisiva</small></label>
      </fieldset>
      <label class="campo">
        <span class="etichetta">Distanza massima (km) ${'<span class="info" tabindex="0" data-tip="' + esc(INFORMAZIONI_PARAMETRI.distanzaMax) + '" aria-label="' + esc(INFORMAZIONI_PARAMETRI.distanzaMax) + '">i</span>'}</span>
        <input type="number" min="1" max="300" step="1" value="${p.distanzaMax}" data-param="distanzaMax">
      </label>
      <label class="campo">
        <span class="etichetta">Costo logistico (€ per t·km) ${'<span class="info" tabindex="0" data-tip="' + esc(INFORMAZIONI_PARAMETRI.costoTkm) + '" aria-label="' + esc(INFORMAZIONI_PARAMETRI.costoTkm) + '">i</span>'}</span>
        <input type="number" min="0" max="5" step="0.01" value="${p.costoTkm}" data-param="costoTkm">
      </label>
    </details>

    <section class="lettura-live" aria-live="polite">
      <p class="kicker">Lettura dei parametri</p>
      <div id="live"></div>
    </section>

    <section class="azioni-pannello">
      <p class="kicker">Dati</p>
      <div class="gruppo-bottoni">
        <button class="btn" data-action="esporta">Esporta JSON</button>
        <button class="btn" data-action="importa">Importa JSON</button>
        <button class="btn" data-action="ripristina-parametri">Ripristina parametri</button>
      </div>
      <p class="kicker">Carica in SYMBIOSIS</p>
      <div class="gruppo-bottoni">
        ${Object.entries(DATASET_PRONTI).map(([k, v]) => `<button class="btn pericolo" data-action="carica-dataset" data-id="${k}">${esc(v.nome[0].toUpperCase() + v.nome.slice(1))}</button>`).join('')}
      </div>
    </section>`;
  aggiornaLive();
}

function aggiornaLive() {
  const box = $('#live');
  if (!box) return;
  const p = S.parametri;
  const f = fattoriEffettivi(p);
  const eb = effettoBarriere(barriereEffettive(p));
  const scala = p.modello === 'batch' ? DISTANZA_SCALA_BATCH : 1;
  box.innerHTML = `
    <p>Fattori abilitanti effettivi: media <b>${fmtPct(f.media)}</b>, dopo l’effetto della configurazione «${esc(CONFIGURAZIONI[p.configurazione])}».</p>
    <p>Barriere: pressione <b>${fmtPct(eb.pressione)}</b>, ${eb.nAlte} alte, moltiplicatore <b>×${fmtNum(eb.moltiplicatore, 2)}</b>, penalità sul punteggio <b>${fmtPct(eb.penalita)}</b>.</p>
    <p>Distanza massima effettiva: <b>${fmtNum(p.distanzaMax * scala)} km</b> nel modello ${p.modello}.</p>
    <p>Soglie: realizzabile da ${SOGLIA_REALIZZABILE}/100, da approfondire da ${SOGLIA_APPROFONDIRE}/100.</p>`;
}

function renderMain() {
  const main = $('#main');
  dopoRender = null;
  let html;
  switch (S.vista) {
    case 'hub': html = vistaHub(); break;
    case 'scenari': html = vistaScenari(); break;
    case 'report': html = vistaReport(); break;
    case 'limiti': html = vistaLimiti(); break;
    default: html = vistaSimbiosi();
  }
  main.innerHTML = html;
  if (dopoRender) dopoRender();
}

function render() {
  renderNav();
  renderMain();
}

// ---------- SYMBIOSIS ----------

function vistaSimbiosi() {
  const fase = FASI[S.fase - 1];
  const stazioni = FASI.map((f) => `
    <li>
      <button class="stazione ${S.fase === f.n ? 'attiva' : ''} ${S.fase > f.n ? 'fatta' : ''}" data-fase="${f.n}" ${S.fase === f.n ? 'aria-current="step"' : ''}>
        <span class="romano">${f.romano}</span>
        <span class="titolo-fase">${esc(f.titolo)}</span>
      </button>
    </li>`).join('');
  const corpo = [fase1, fase2, fase3, fase4][S.fase - 1]();
  return `
    <section class="simbiosi" aria-labelledby="titolo-vista">
      <header class="intestazione-vista">
        <p class="kicker">SYMBIOSIS · livello impresa · fase ${S.fase} di 4</p>
        <h2 id="titolo-vista">${esc(fase.titolo)}</h2>
        <p class="lede">${esc(fase.lede)}</p>
      </header>
      <ol class="stazioni" style="--avanzamento: ${((S.fase - 1) / 3) * 100}%" aria-label="Avanzamento della metodologia">${stazioni}</ol>
      ${corpo}
    </section>`;
}

function fase1() {
  const ds = S.dataset;
  const { tipo, zona } = S.filtri;
  const zone = [...new Set(ds.imprese.map((i) => i.zona))].sort();
  const flussoOk = (f) => tipo === 'tutti' || tipoDi(f) === tipo;
  const visibili = ds.imprese.filter((i) => (zona === 'tutte' || i.zona === zona)
    && (tipo === 'tutti' || ds.flussi.some((f) => f.impresaId === i.id && flussoOk(f))));
  const righe = visibili.map((i) => {
    const flussi = ds.flussi.filter((f) => f.impresaId === i.id && flussoOk(f));
    const uscite = flussi.filter((f) => f.direzione === 'output').length;
    return `<tr>
      <td><button class="link-tabella" data-action="apri-impresa" data-id="${i.id}"><span class="codice">${i.id}</span> ${esc(i.nome)}</button></td>
      <td class="mono">${esc(i.ateco)}</td>
      <td>${DIMENSIONI[i.dimensione]}</td>
      <td>${esc(i.zona)}</td>
      <td class="num">${uscite}</td>
      <td class="num">${flussi.length - uscite}</td>
    </tr>`;
  }).join('');
  dopoRender = () => disegnaMappa(visibili);
  return `
    <div class="barra-filtri">
      <label>Tipo di flusso
        <select data-filtro="tipo">
          <option value="tutti">Tutti i tipi</option>
          ${Object.entries(TIPI).map(([k, v]) => `<option value="${k}" ${tipo === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}
        </select>
      </label>
      <label>Zona
        <select data-filtro="zona">
          <option value="tutte">Tutte le zone</option>
          ${zone.map((z) => `<option value="${esc(z)}" ${zona === z ? 'selected' : ''}>${esc(z)}</option>`).join('')}
        </select>
      </label>
      <p class="conteggio">${visibili.length} imprese</p>
    </div>
    <div class="territorio">
      <figure class="mappa-figura">
        <div id="mappa" class="mappa" role="region" aria-label="Mappa delle imprese dell’area"></div>
        <figcaption>
          <span class="pin-legenda pin-out"></span> con flussi in uscita
          <span class="pin-legenda pin-in"></span> solo in entrata.
          Il numero è l’identificativo dell’impresa. Clic per aprire la scheda.
        </figcaption>
      </figure>
      <div class="registro-wrap">
        <table class="registro">
          <caption>Registro imprese · ${esc(ds.area.nome)}</caption>
          <thead><tr><th scope="col">Impresa</th><th scope="col">ATECO</th><th scope="col">Dimensione</th><th scope="col">Zona</th><th scope="col">Uscite</th><th scope="col">Entrate</th></tr></thead>
          <tbody>${righe || '<tr><td colspan="6" class="vuoto">Nessuna impresa per questi filtri.</td></tr>'}</tbody>
        </table>
      </div>
    </div>`;
}

function disegnaMappa(imprese) {
  const el = document.getElementById('mappa');
  if (!el) return;
  if (S.mappa) {
    S.mappa.remove();
    S.mappa = null;
  }
  if (!window.L) {
    el.innerHTML = '<p class="vuoto">La mappa richiede Leaflet e le tile OpenStreetMap: serve una connessione attiva.</p>';
    return;
  }
  const map = window.L.map(el, { scrollWheelZoom: false }).setView([41.06, 14.33], 12);
  window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18,
    attribution: '© OpenStreetMap',
  }).addTo(map);
  const punti = [];
  for (const imp of imprese) {
    const flussi = S.dataset.flussi.filter((f) => f.impresaId === imp.id
      && (S.filtri.tipo === 'tutti' || tipoDi(f) === S.filtri.tipo));
    const uscite = flussi.filter((f) => f.direzione === 'output').length;
    const entrate = flussi.length - uscite;
    const icona = window.L.divIcon({
      className: 'pin-wrap',
      html: `<span class="pin ${uscite > 0 ? 'pin-out' : 'pin-in'}">${esc(imp.id.split('-')[1])}</span>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15],
    });
    window.L.marker([imp.lat, imp.lon], { icon: icona, title: imp.nome, alt: imp.nome })
      .addTo(map)
      .bindPopup(`<strong>${esc(imp.nome)}</strong><br>${esc(imp.zona)} · ${uscite} in uscita, ${entrate} in entrata<br><button class="link" data-action="apri-impresa" data-id="${imp.id}">Apri scheda</button>`);
    punti.push([imp.lat, imp.lon]);
  }
  if (punti.length) map.fitBounds(punti, { padding: [30, 30], maxZoom: 14 });
  S.mappa = map;
}

function fase2() {
  const ds = S.dataset;
  if (!impresaDi(ds, S.impresaId)) S.impresaId = ds.imprese[0]?.id ?? null;
  const imp = impresaDi(ds, S.impresaId);
  const elenco = ds.imprese.map((i) => `
    <li>
      <button class="voce-impresa ${i.id === S.impresaId ? 'attiva' : ''}" data-action="apri-impresa" data-id="${i.id}" ${i.id === S.impresaId ? 'aria-current="true"' : ''}>
        <span class="codice">${i.id}</span><span>${esc(i.nome)}</span>
      </button>
    </li>`).join('');
  return `
    <div class="workshop">
      <aside class="elenco-imprese" aria-label="Elenco imprese">
        <div class="testa-elenco">
          <h3>Imprese</h3>
          <button class="btn" data-action="nuova-impresa">+ Nuova impresa</button>
        </div>
        <ol>${elenco}</ol>
      </aside>
      <div class="scheda-workshop">${imp ? schedaImpresa(imp) : '<p class="vuoto">Nessuna impresa nel registro. Creane una.</p>'}</div>
    </div>`;
}

function schedaImpresa(imp) {
  const flussi = S.dataset.flussi.filter((f) => f.impresaId === imp.id);
  const uscite = flussi.filter((f) => f.direzione === 'output');
  const entrate = flussi.filter((f) => f.direzione === 'input');
  const zone = [...new Set(S.dataset.imprese.map((i) => i.zona))];
  const riga = (f) => `
    <li class="flusso-riga ${f.direzione}">
      <span class="codice">${f.id}</span>
      <div class="flusso-corpo">
        <p class="flusso-titolo"><strong>${esc(etichettaCategoria(f.categoria))}</strong> <span class="tag">${esc(TIPI[tipoDi(f)])}</span>${f.ipotesi ? ' <span class="tag">ipotesi da verificare</span>' : ''}</p>
        <p>${esc(f.descrizione)}</p>
        <dl class="meta">
          <div><dt>Quantità</dt><dd>${fmtNum(f.quantita)} ${unitaDi(f)} / anno</dd></div>
          <div><dt>Qualità</dt><dd>L${f.qualita} ${f.direzione === 'output' ? 'dichiarata' : 'minima'}</dd></div>
          <div><dt>Continuità</dt><dd>${ETICHETTE_CONTINUITA[f.continuita]}</dd></div>
          <div><dt>${f.direzione === 'output' ? 'Smaltimento evitato' : 'Prezzo d’acquisto'}</dt><dd>${fmtNum(f.costo, 2)} € / ${unitaDi(f)}</dd></div>
          ${f.direzione === 'output' ? `<div><dt>Stato dichiarato</dt><dd>${esc(STATI_FLUSSO[f.statoDichiarato] ?? '—')}</dd></div>` : ''}
        </dl>
      </div>
      <div class="flusso-azioni">
        <button class="btn" data-action="modifica-flusso" data-id="${f.id}">Modifica</button>
        <button class="btn pericolo" data-action="elimina-flusso" data-id="${f.id}">Elimina</button>
      </div>
    </li>`;
  return `
    <form class="form-impresa" data-form="impresa" data-id="${imp.id}">
      <div class="testa-sezione">
        <h3>Anagrafica <span class="codice">${imp.id}</span></h3>
      </div>
      ${imp.attivita || imp.comune || imp.consorzio ? `<p class="nota-piccola">${[imp.attivita, imp.comune, imp.consorzio].filter(Boolean).map(esc).join(' · ')}${imp.fonte ? ` · <a href="${esc(imp.fonte)}" target="_blank" rel="noopener">sito</a>` : ''}${imp.coordinateIndicative ? ' · coordinate indicative dell’agglomerato' : ''}</p>` : ''}
      <datalist id="zone-elenco">${zone.map((z) => `<option value="${esc(z)}"></option>`).join('')}</datalist>
      <div class="griglia-campi">
        <label class="largo">Nome <input name="nome" required maxlength="120" value="${esc(imp.nome)}"></label>
        <label>Codice ATECO <input name="ateco" pattern="[0-9]{2}\\.[0-9]{2}" placeholder="10.71" value="${esc(imp.ateco)}"></label>
        <label>Dimensione
          <select name="dimensione">${Object.entries(DIMENSIONI).map(([k, v]) => `<option value="${k}" ${imp.dimensione === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
        </label>
        <label>Zona <input name="zona" list="zone-elenco" value="${esc(imp.zona)}"></label>
        <label>Configurazione territoriale
          <select name="configurazione">${Object.entries(CONFIGURAZIONI).map(([k, v]) => `<option value="${k}" ${imp.configurazione === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
        </label>
        <label>Latitudine <input name="lat" type="number" step="0.001" min="-90" max="90" required value="${imp.lat}"></label>
        <label>Longitudine <input name="lon" type="number" step="0.001" min="-180" max="180" required value="${imp.lon}"></label>
      </div>
      <div class="azioni">
        <button class="btn primario" type="submit">Salva anagrafica</button>
        <button class="btn pericolo" type="button" data-action="elimina-impresa" data-id="${imp.id}">Elimina impresa</button>
      </div>
    </form>

    <section class="flussi-impresa" aria-labelledby="titolo-flussi">
      <div class="testa-sezione">
        <h3 id="titolo-flussi">Flussi</h3>
        <div class="gruppo-bottoni">
          <button class="btn" data-action="nuovo-flusso" data-direzione="output" data-impresa="${imp.id}">+ In uscita</button>
          <button class="btn" data-action="nuovo-flusso" data-direzione="input" data-impresa="${imp.id}">+ In entrata</button>
        </div>
      </div>
      <h4>In uscita <small>ciò che cede</small></h4>
      <ul class="elenco-flussi">${uscite.map(riga).join('') || '<li class="vuoto">Nessun flusso in uscita.</li>'}</ul>
      <h4>In entrata <small>ciò che le serve</small></h4>
      <ul class="elenco-flussi">${entrate.map(riga).join('') || '<li class="vuoto">Nessun flusso in entrata.</li>'}</ul>
    </section>`;
}

function cardMatch(m) {
  const attiva = S.matchId === m.id;
  return `
    <li>
      <button class="match-card ${attiva ? 'attiva' : ''}" data-match="${m.id}" aria-pressed="${attiva}">
        <span class="match-codice">${m.flussoOut} → ${m.flussoIn}</span>
        <span class="match-titolo">${esc(m.cedente.nome)} <span class="freccia" aria-hidden="true">→</span> ${esc(m.ricevente.nome)}</span>
        <span class="match-sotto">${esc(etichettaCategoria(m.categoria))} · ${fmtNum(m.distanzaKm, 1)} km</span>
        <span class="match-foot">
          ${timbro(m.stato)}
          <span class="punteggio-mini">${m.punteggio ?? '—'}<small>/100</small></span>
        </span>
      </button>
    </li>`;
}

function fase3() {
  const an = analisi();
  const candidati = an.candidati;
  if (!an.coppie.some((c) => c.id === S.matchId)) S.matchId = (candidati[0] ?? an.coppie[0])?.id ?? null;
  const sel = an.coppie.find((c) => c.id === S.matchId) ?? null;

  const scartatiPerStato = {};
  for (const c of an.scartati) (scartatiPerStato[c.stato] ??= []).push(c);
  const scartati = Object.entries(scartatiPerStato).map(([stato, voci]) => `
    <details class="gruppo-scartati">
      <summary>${timbro(stato)} <b>${voci.length}</b></summary>
      <ul>${voci.map((c) => `<li><button class="link-tabella" data-match="${c.id}"><span class="codice">${c.id.replace('__', ' → ')}</span> ${esc(c.cedente.nome)} → ${esc(c.ricevente.nome)}</button><p class="nota-piccola">${esc(c.motivo)}</p></li>`).join('')}</ul>
    </details>`).join('') || '<p class="vuoto">Nessuna coppia scartata.</p>';

  return `
    <div class="avviso-banda" role="note">${esc(AVVISO_MATCH)}</div>
    <div class="fattibilita">
      <aside class="elenco-match" aria-label="Match">
        <div class="schede-tab" role="tablist">
          <button role="tab" aria-selected="${S.tabMatch === 'candidati'}" data-tab="candidati">Candidati <b>${candidati.length}</b></button>
          <button role="tab" aria-selected="${S.tabMatch === 'scartati'}" data-tab="scartati">Scartati <b>${an.scartati.length}</b></button>
        </div>
        ${S.tabMatch === 'candidati'
          ? `<ol class="lista-match">${candidati.map(cardMatch).join('') || '<li class="vuoto">Nessun match candidato con i parametri scelti.</li>'}</ol>`
          : `<div class="lista-scartati">${scartati}</div>`}
        <p class="riepilogo-coppie">${an.riepilogo.valutate} coppie valutate: ${candidati.length} candidati, ${an.scartati.length} scartate.</p>
      </aside>
      <div class="dettaglio-wrap">${sel ? dettaglioMatch(sel, an.parametri) : '<p class="vuoto">Nessuna coppia da valutare.</p>'}</div>
    </div>`;
}

function barraPunteggio(score) {
  return `<span class="barra" role="img" aria-label="${fmtNum(score, 0)} su 100"><span style="width:${Math.max(0, Math.min(100, score))}%"></span></span>`;
}

function dettaglioMatch(m, p) {
  if (m.punteggio === null) {
    return `
      <article class="dettaglio scartato">
        <p class="kicker">Coppia scartata · ${m.flussoOut} → ${m.flussoIn}</p>
        <h2>${esc(m.cedente.nome)} → ${esc(m.ricevente.nome)}</h2>
        ${timbro(m.stato)}
        <p class="motivo-grande">${esc(m.motivo)}</p>
        <p class="nota-piccola">Le analisi tecnica, normativa ed economica si calcolano solo per i match che superano i filtri di categoria e distanza.</p>
      </article>`;
  }
  const normativa = m.normativa;
  const row = (c) => `
    <li class="condizione ${c.valore}">
      <span class="lettera">${c.lettera})</span>
      <span class="testo-cond">${esc(c.testo)}</span>
      <span class="esito-cond">${SI_NO_DUBBIO[c.valore]}</span>
    </li>`;
  const criteriRighe = Object.entries(m.criteri).map(([k, c]) => `
    <tr>
      <th scope="row">${esc(ETICHETTE_CRITERI[k])}</th>
      <td class="num">${fmtNum(c.peso)}</td>
      <td>${barraPunteggio(c.score)}</td>
      <td class="num">${fmtNum(c.score, 0)}</td>
      <td class="spiegazione-cella">${esc(c.spiegazione)}</td>
    </tr>`).join('');

  return `
    <article class="dettaglio">
      <header class="dett-testa">
        <div>
          <p class="kicker">Match ${m.flussoOut} → ${m.flussoIn}</p>
          <h2>${esc(m.cedente.nome)} → ${esc(m.ricevente.nome)}</h2>
          ${timbro(m.stato)}${m.motivo ? `<span class="nota-piccola">${esc(m.motivo)}</span>` : ''}
        </div>
        <div class="punteggio-grande" aria-label="Punteggio ${m.punteggio} su 100">
          <span>${m.punteggio}</span><small>/100</small>
        </div>
      </header>

      <div class="linea-flusso" aria-label="Schema del flusso">
        <span class="nodo-impresa">${esc(m.cedente.nome)}<small>cede</small></span>
        <span class="tratto">
          <em>${esc(etichettaCategoria(m.categoria))}</em>
          <b>${fmtNum(m.qMatch)} ${m.unita} / anno</b>
          <i>${fmtNum(m.distanzaKm, 1)} km · limite ${fmtNum(m.limiteKm)} km</i>
        </span>
        <span class="nodo-impresa">${esc(m.ricevente.nome)}<small>riceve</small></span>
      </div>

      <div class="tre-analisi">
        <section class="analisi" aria-labelledby="a-tec-${m.id}">
          <h3 id="a-tec-${m.id}">Tecnica</h3>
          <dl class="dati-analisi">
            <div><dt>Affinità delle categorie</dt><dd>${fmtPct(m.compat)}</dd></div>
            <div><dt>Qualità</dt><dd>L${m.out.qualita} offerto / L${m.inp.qualita} richiesto</dd></div>
            <div><dt>Flusso integrato dal ricevente</dt><dd>${fmtPct(m.utilizzo)}</dd></div>
            <div><dt>Quota dell’integrazione possibile</dt><dd>${fmtPct(m.copertura)}</dd></div>
            <div><dt>Continuità del rapporto</dt><dd>${fmtPct(m.contPair)}</dd></div>
            <div><dt>Distanza</dt><dd>${fmtNum(m.distanzaKm, 1)} km su ${fmtNum(m.limiteKm)} km</dd></div>
          </dl>
          <p class="nota-piccola">Compatibilità e qualità sono dichiarazioni del workshop: la verifica tecnica richiede campioni e prove di laboratorio.</p>
        </section>

        <section class="analisi" aria-labelledby="a-norm-${m.id}">
          <h3 id="a-norm-${m.id}">Normativa</h3>
          <p class="esito-norma"><span class="timbro tono-${TONO_ESITO[normativa.esito]}">${esc(ETICHETTE_ESITO[normativa.esito])}</span></p>
          <p class="sotto-titolo">Sottoprodotto · art. 184-bis</p>
          <ol class="condizioni">${normativa.sottoprodotto.map(row).join('')}</ol>
          <p class="sotto-titolo">End of Waste · art. 184-ter</p>
          <ol class="condizioni">${normativa.endOfWaste.map(row).join('')}</ol>
          <dl class="dati-analisi">
            <div><dt>Tempi indicativi</dt><dd>${m.tempiMesi} mesi</dd></div>
            <div><dt>Costo aggiuntivo</dt><dd>${normativa.costo.importo ? `${fmtEuro(normativa.costo.importo)} ${normativa.costo.periodicita}` : 'nessuno nel modello'}</dd></div>
          </dl>
          ${normativa.discordanza ? `<p class="discordanza">${esc(normativa.discordanza)}</p>` : ''}
          <p class="nota-piccola">Condizioni in sintesi: da verificare sul testo di legge prima di citarle.</p>
        </section>

        <section class="analisi" aria-labelledby="a-eco-${m.id}">
          <h3 id="a-eco-${m.id}">Economica</h3>
          <dl class="dati-analisi">
            <div><dt>Risparmio di chi cede</dt><dd>${fmtEuro(m.economia.risparmioCedente)} / anno</dd></div>
            <div><dt>Risparmio di chi riceve</dt><dd>${fmtEuro(m.economia.risparmioRicevente)} / anno</dd></div>
            <div><dt>Costo logistico</dt><dd>− ${fmtEuro(m.economia.logistica)} / anno</dd></div>
            <div class="totale"><dt>Vantaggio netto</dt><dd>${fmtEuro(m.economia.netto)} / anno</dd></div>
          </dl>
          <p class="nota-piccola">Stime dimostrative: il costo trasporto (${fmtNum(p.costoTkm, 2)} €/t·km) e la quota di risparmio sono ipotesi da validare.</p>
          <p class="sotto-titolo">Effetto delle barriere</p>
          <p class="nota-piccola">Penalità ${fmtPct(m.effettoBarriere.penalita)} per pressione delle barriere (moltiplicatore ×${fmtNum(m.effettoBarriere.moltiplicatore, 1)}); fattori abilitanti ×${fmtNum(m.moltiplicatoreAbilitanti, 2)}.</p>
        </section>
      </div>

      <details class="spiegazione">
        <summary>Come si calcola il punteggio</summary>
        <p>Il punteggio di base è la media dei cinque criteri pesata con i pesi del pannello (${fmtNum(m.punteggioBase, 1)}/100). Poi le barriere riducono il punteggio di ${fmtPct(m.effettoBarriere.penalita)}, e i fattori abilitanti lo modulano di ×${fmtNum(m.moltiplicatoreAbilitanti, 2)}.</p>
        <table class="tabella-criteri">
          <thead><tr><th scope="col">Criterio</th><th scope="col">Peso</th><th scope="col">Valore</th><th scope="col">Punti</th><th scope="col">Spiegazione</th></tr></thead>
          <tbody>${criteriRighe}</tbody>
        </table>
      </details>
    </article>`;
}

function fase4() {
  const an = analisi();
  const candidati = an.candidati;
  if (!candidati.some((c) => c.id === S.matchId)) S.matchId = candidati[0]?.id ?? null;
  const sel = candidati.find((c) => c.id === S.matchId) ?? null;
  if (!sel) {
    return '<p class="vuoto">Nessun match candidato: non c’è una scheda da scrivere con i parametri attuali.</p>';
  }
  const s = costruisciScheda(sel, an.parametri);
  const opzioni = candidati.map((c) => `<option value="${c.id}" ${c.id === sel.id ? 'selected' : ''}>${esc(c.cedente.nome)} → ${esc(c.ricevente.nome)} · ${c.punteggio}/100</option>`).join('');
  const elenco = (xs) => `<ul class="elenco-prosa">${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  return `
    <div class="barra-filtri">
      <label class="scelta-match">Match
        <select data-scelta-match>${opzioni}</select>
      </label>
      <button class="btn" data-action="stampa-scheda">Stampa scheda</button>
    </div>
    <article class="scheda-finale" id="scheda-finale">
      <header class="scheda-testa">
        <p class="kicker">Scheda del match · ${sel.flussoOut} → ${sel.flussoIn}</p>
        <h2>${esc(s.titolo)}</h2>
        <p class="sotto">${esc(s.sottotitolo)}</p>
        <div class="scheda-stato">${timbro(sel.stato)} <span class="nota-piccola">Esito normativo: ${esc(s.esito)}</span></div>
      </header>

      <section class="blocco-prosa">
        <h3>1 · Il processo</h3>
        ${s.processo.map((p) => `<p>${esc(p)}</p>`).join('')}
      </section>

      <section class="blocco-prosa">
        <h3>2 · Cosa pesa sul punteggio</h3>
        <p>${esc(s.punteggio)}</p>
      </section>

      <section class="blocco-prosa">
        <h3>3 · Vantaggi</h3>
        <p class="nota-piccola">Stime dimostrative con coefficienti da validare.</p>
        <div class="tre-vantaggi">
          <div><h4>Economici</h4>${elenco(s.vantaggi.economico)}</div>
          <div><h4>Ambientali</h4>${elenco(s.vantaggi.ambientale)}</div>
          <div><h4>Sociali</h4>${elenco(s.vantaggi.sociale)}</div>
        </div>
      </section>

      <section class="blocco-prosa">
        <h3>4 · Barriere incontrate</h3>
        ${elenco(s.barriere)}
      </section>

      <section class="blocco-prosa">
        <h3>5 · Rischi</h3>
        ${elenco(s.rischi)}
      </section>

      <section class="blocco-prosa">
        <h3>Criticità del quadro normativo (Cap. 2)</h3>
        ${elenco(s.criticita)}
      </section>

      <section class="blocco-prosa">
        <h3>6 · Prossimi passi</h3>
        <ol class="passi">${s.passi.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
      </section>

      <section class="blocco-prosa">
        <h3>Soggetti da coinvolgere</h3>
        <table class="tabella-soggetti">
          <thead><tr><th scope="col">Ruolo</th><th scope="col">Chi</th><th scope="col">Perché</th></tr></thead>
          <tbody>${s.soggetti.map((x) => `<tr><td>${esc(x.ruolo)}</td><td>${esc(x.chi)}</td><td>${esc(x.perche)}</td></tr>`).join('')}</tbody>
        </table>
      </section>

      <p class="avviso-banda" role="note">${esc(s.avviso)}</p>
    </article>`;
}

// ---------- HUB4AIT ----------

const INFRASTRUTTURE = [
  ['depuratore', 'Depuratore consortile', 'Chiude il ciclo dell’acqua: rende possibile il riuso industriale delle acque trattate.'],
  ['reteCalore', 'Rete di calore', 'Permette di scambiare calore di processo tra imprese vicine.'],
  ['piattaformaEcologica', 'Piattaforma ecologica', 'Raccolta, stoccaggio e avvio al recupero dei rifiuti in comune.'],
];

function aggregaFlussi(flussi) {
  const mappa = new Map();
  for (const f of flussi) {
    const chiave = f.categoria;
    const voce = mappa.get(chiave) ?? { categoria: chiave, label: etichettaCategoria(chiave), quantita: 0, n: 0, unita: unitaDi(f), tipo: tipoDi(f) };
    voce.quantita += f.quantita;
    voce.n += 1;
    mappa.set(chiave, voce);
  }
  return [...mappa.values()];
}

function graficoBarre(voci, titolo) {
  if (!voci.length) return '<p class="vuoto">Nessun flusso in questa direzione.</p>';
  const gruppi = {};
  for (const v of voci) (gruppi[v.unita] ??= []).push(v);
  return Object.entries(gruppi).map(([unita, lista]) => {
    const massimo = Math.max(...lista.map((v) => v.quantita), 1);
    const etichettaW = 230;
    const barraW = 240;
    const righe = 28;
    const altezza = lista.length * righe + 8;
    const corpo = lista.map((v, i) => {
      const y = i * righe + 6;
      const w = Math.max(3, (v.quantita / massimo) * barraW);
      return `
        <text x="0" y="${y + 15}" class="svg-etichetta">${esc(v.label)}</text>
        <rect x="${etichettaW}" y="${y + 3}" width="${w.toFixed(1)}" height="16" rx="1" class="svg-barra tipo-${v.tipo}"/>
        <text x="${(etichettaW + w + 8).toFixed(1)}" y="${y + 15}" class="svg-valore">${fmtNum(v.quantita)} ${esc(unita)} · ${v.n} ${v.n === 1 ? 'flusso' : 'flussi'}</text>`;
    }).join('');
    return `
      <figure class="grafico">
        <figcaption>${esc(titolo)} · unità: ${esc(unita)}</figcaption>
        <svg viewBox="0 0 ${etichettaW + barraW + 170} ${altezza}" role="img" aria-label="${esc(titolo)} in ${esc(unita)}">${corpo}</svg>
      </figure>`;
  }).join('');
}

function reteSvg(imprese, candidati) {
  const lat = imprese.map((i) => i.lat);
  const lon = imprese.map((i) => i.lon);
  const minLat = Math.min(...lat);
  const maxLat = Math.max(...lat);
  const minLon = Math.min(...lon);
  const maxLon = Math.max(...lon);
  const k = Math.cos((((minLat + maxLat) / 2) * Math.PI) / 180);
  const W = 640;
  const H = 420;
  const pad = 46;
  const spanX = Math.max(0.01, (maxLon - minLon) * k);
  const spanY = Math.max(0.01, maxLat - minLat);
  const scala = Math.min((W - 2 * pad) / spanX, (H - 2 * pad) / spanY);
  const offX = (W - 2 * pad - spanX * scala) / 2;
  const offY = (H - 2 * pad - spanY * scala) / 2;
  const x = (l) => pad + offX + (l - minLon) * k * scala;
  const y = (l) => pad + offY + (maxLat - l) * scala;
  const pos = new Map(imprese.map((i) => [i.id, { x: x(i.lon), y: y(i.lat) }]));

  const archi = candidati
    .filter((c) => c.stato === 'realizzabile' || c.stato === 'da_approfondire')
    .map((c) => {
      const a = pos.get(c.cedente.id);
      const b = pos.get(c.ricevente.id);
      if (!a || !b) return '';
      return `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" class="arco ${c.stato}" stroke-width="${(1.2 + c.punteggio / 14).toFixed(1)}">
        <title>${esc(c.cedente.nome)} → ${esc(c.ricevente.nome)}: ${esc(etichettaCategoria(c.categoria))}, punteggio ${c.punteggio}</title></line>`;
    }).join('');

  const nodi = imprese.map((i) => {
    const p = pos.get(i.id);
    return `<g class="nodo-g">
      <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="7" class="nodo dim-${i.dimensione}"><title>${esc(i.nome)}</title></circle>
      <text x="${(p.x + 10).toFixed(1)}" y="${(p.y + 4).toFixed(1)}" class="svg-nodo">${i.id}</text>
    </g>`;
  }).join('');

  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Mappa delle sinergie possibili tra le imprese dell’area">
    <rect x="0" y="0" width="${W}" height="${H}" class="fondo-rete"/>
    ${archi}${nodi}
  </svg>`;
}

function vistaHub() {
  const ds = S.hub;
  const an = analisi(ds);
  const area = ds.area;
  const addetti = ds.imprese.reduce((s, i) => s + (ADDETTI_PER_DIMENSIONE[i.dimensione] ?? 0), 0);
  const haSuperficie = Number(area.superficieHa) > 0;
  const densita = haSuperficie ? ds.imprese.length / (area.superficieHa / 100) : null;
  const uscite = ds.flussi.filter((f) => f.direzione === 'output');
  const attivi = new Set(an.candidati.filter((c) => c.stato === 'realizzabile' || c.stato === 'da_approfondire').map((c) => c.flussoOut));
  const quotaChiusi = uscite.length ? uscite.filter((f) => attivi.has(f.id)).length / uscite.length : 0;

  const settori = {};
  for (const i of ds.imprese) {
    const div = String(i.ateco ?? '').slice(0, 2) || 'nd';
    settori[div] = (settori[div] ?? 0) + 1;
  }
  const elencoSettori = Object.entries(settori).sort((a, b) => b[1] - a[1])
    .map(([div, n]) => `<li><span>${esc(div === 'nd' ? 'ATECO non indicato' : (DIVISIONI_ATECO[div] ?? 'Altro'))}</span><b>${n}</b></li>`).join('');

  const infra = INFRASTRUTTURE.map(([k, nome, testo]) => {
    const valore = area.infrastrutture?.[k];
    const ignoto = valore === null || valore === undefined;
    const presente = !!valore;
    return `<li class="infra ${presente ? 'presente' : 'assente'}">
      <span class="stato-infra">${ignoto ? 'Da rilevare' : presente ? 'Presente' : 'Mancante'}</span>
      <b>${esc(nome)}</b>
      <span class="nota-piccola">${esc(testo)}</span>
    </li>`;
  }).join('');

  const flussiIn = aggregaFlussi(ds.flussi.filter((f) => f.direzione === 'input'));
  const flussiOut = aggregaFlussi(uscite);
  const sinergie = an.candidati
    .filter((c) => c.stato === 'realizzabile' || c.stato === 'da_approfondire')
    .slice(0, 8)
    .map((c) => `<tr><td>${esc(c.cedente.nome)}</td><td>${esc(c.ricevente.nome)}</td><td>${esc(etichettaCategoria(c.categoria))}</td><td class="num">${c.punteggio}</td><td>${timbro(c.stato)}</td></tr>`)
    .join('');

  return `
    <section class="hub" aria-labelledby="titolo-hub">
      <div class="banda-interconnessione" role="note">
        <p class="kicker">Nota di architettura</p>
        <p><b>SYMBIOSIS e HUB4AIT sono complementari negli obiettivi ma tecnicamente non interconnessi.</b>
        Non c’è sincronizzazione automatica: i dati passano da una vista all’altra solo con un’azione esplicita.</p>
        <div class="gruppo-bottoni">
          <button class="btn" data-action="copia-hub-sym">Copia i dati dell’area in SYMBIOSIS</button>
          <button class="btn" data-action="copia-sym-hub">Copia i dati di SYMBIOSIS in HUB4AIT</button>
        </div>
      </div>

      <header class="intestazione-vista">
        <p class="kicker">HUB4AIT · livello area industriale</p>
        <h2 id="titolo-hub">${esc(area.nome)}</h2>
        <p class="lede">${esc(area.comune)} · ${esc(area.provincia)} · ${esc(area.regione)} · ${esc(CONFIGURAZIONI[area.configurazione] ?? '')}</p>
      </header>

      <div class="scheda-area">
        <dl class="cifre">
          <div><dt>Imprese</dt><dd>${ds.imprese.length}</dd></div>
          <div><dt>Addetti stimati</dt><dd>${fmtNum(addetti)}</dd></div>
          <div><dt>Superficie</dt><dd>${haSuperficie ? `${fmtNum(area.superficieHa)} ha` : 'n.d.'}</dd></div>
          <div><dt>Densità industriale</dt><dd>${densita === null ? 'n.d.' : `${fmtNum(densita, 1)}<small> imprese/km²</small>`}</dd></div>
          <div><dt>Flussi in uscita chiusi nell’area</dt><dd>${fmtPct(quotaChiusi)}</dd></div>
        </dl>
        <div class="settori">
          <h3>Settori (ATECO, divisioni)</h3>
          <ul>${elencoSettori}</ul>
        </div>
      </div>

      <section class="blocco" aria-labelledby="t-flussi">
        <h3 id="t-flussi">Flussi aggregati dell’area</h3>
        <p class="nota-piccola">Le barre si confrontano solo all’interno della stessa unità di misura: t, MWh e m³ non sono commensurabili.</p>
        <div class="grafici">
          <div><h4>In uscita · ciò che l’area cede</h4>${graficoBarre(flussiOut, 'Flussi in uscita')}</div>
          <div><h4>In entrata · ciò che l’area richiede</h4>${graficoBarre(flussiIn, 'Flussi in entrata')}</div>
        </div>
      </section>

      <section class="blocco" aria-labelledby="t-rete">
        <h3 id="t-rete">Mappa delle sinergie possibili</h3>
        <p class="nota-piccola">Posizioni proporzionali alle coordinate. Le linee collegano i match realizzabili (verde) o da approfondire (ocra); lo spessore segue il punteggio. Sono opportunità, non obblighi.</p>
        <div class="rete">${reteSvg(ds.imprese, an.candidati)}</div>
        <div class="legenda-rete">
          <span><i class="campione realizzabile"></i> realizzabile</span>
          <span><i class="campione da_approfondire"></i> da approfondire</span>
        </div>
        <table class="registro compatto">
          <caption>Principali sinergie (prime 8)</caption>
          <thead><tr><th scope="col">Cedente</th><th scope="col">Ricevente</th><th scope="col">Flusso</th><th scope="col">Punti</th><th scope="col">Stato</th></tr></thead>
          <tbody>${sinergie || '<tr><td colspan="5" class="vuoto">Nessuna sinergia attiva con i parametri attuali.</td></tr>'}</tbody>
        </table>
      </section>

      <section class="blocco" aria-labelledby="t-infra">
        <h3 id="t-infra">Infrastrutture condivise</h3>
        <ul class="infrastrutture">${infra}</ul>
        <p class="nota-piccola">L’area si ispira ai principi degli eco-parchi: crea le condizioni per gli scambi, senza imporli (come l’APEA del Cap. 1).</p>
      </section>

      <section class="blocco" aria-labelledby="t-area">
        <h3 id="t-area">Scheda anagrafica dell’area</h3>
        <form class="form-area" data-form="area">
          <div class="griglia-campi">
            <label class="largo">Nome dell’area <input name="nome" required value="${esc(area.nome)}"></label>
            <label>Comune <input name="comune" value="${esc(area.comune)}"></label>
            <label>Provincia <input name="provincia" value="${esc(area.provincia)}"></label>
            <label>Regione <input name="regione" value="${esc(area.regione)}"></label>
            <label>Configurazione
              <select name="configurazione">${Object.entries(CONFIGURAZIONI).map(([k, v]) => `<option value="${k}" ${area.configurazione === k ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select>
            </label>
            <label>Superficie (ha) <input name="superficieHa" type="number" min="1" step="1" value="${area.superficieHa}"></label>
            <fieldset class="largo infra-campi">
              <legend>Infrastrutture presenti</legend>
              ${INFRASTRUTTURE.map(([k, nome]) => `<label class="opzione"><input type="checkbox" name="infra_${k}" ${area.infrastrutture?.[k] ? 'checked' : ''}> ${esc(nome)}</label>`).join('')}
            </fieldset>
            <label class="largo">Note <textarea name="note" rows="2">${esc(area.note ?? '')}</textarea></label>
          </div>
          <div class="azioni"><button class="btn primario" type="submit">Salva scheda area</button></div>
        </form>
      </section>
    </section>`;
}

// ---------- Scenari ----------

function sintesiParametri(p) {
  const f = fattoriEffettivi(p);
  const eb = effettoBarriere(barriereEffettive(p));
  return { f, eb };
}

function vistaScenari() {
  const a = SCENARI.find((s) => s.id === S.scenarioA) ?? SCENARI[0];
  const b = SCENARI.find((s) => s.id === S.scenarioB) ?? SCENARI[1];
  const ra = analizzaRegistro(S.dataset, a.parametri);
  const rb = analizzaRegistro(S.dataset, b.parametri);
  const va = ra.riepilogo;
  const vb = rb.riepilogo;
  const sa = sintesiParametri(ra.parametri);
  const sb = sintesiParametri(rb.parametri);
  const opzioni = (sel) => SCENARI.map((s) => `<option value="${s.id}" ${s.id === sel ? 'selected' : ''}>${esc(s.nome)}</option>`).join('');
  const riga = (etichetta, x, y) => `<tr><th scope="row">${esc(etichetta)}</th><td class="num">${x}</td><td class="num">${y}</td></tr>`;
  const righe = [
    riga('Configurazione', esc(CONFIGURAZIONI[ra.parametri.configurazione]), esc(CONFIGURAZIONI[rb.parametri.configurazione])),
    riga('Modello di rete', ra.parametri.modello, rb.parametri.modello),
    riga('Distanza massima (km)', fmtNum(ra.parametri.distanzaMax), fmtNum(rb.parametri.distanzaMax)),
    riga('Fattori abilitanti (media)', fmtPct(sa.f.media), fmtPct(sb.f.media)),
    riga('Penalità delle barriere', fmtPct(sa.eb.penalita), fmtPct(sb.eb.penalita)),
    riga('Coppie valutate', va.valutate, vb.valutate),
    riga('Match candidati', va.candidati, vb.candidati),
    riga('Realizzabili', va.realizzabili, vb.realizzabili),
    riga('Da approfondire', va.daApprofondire, vb.daApprofondire),
    riga('Frenati dalle barriere', va.frenati, vb.frenati),
    riga('Bloccati dalla normativa', va.bloccatiNormativa, vb.bloccatiNormativa),
    riga('Non convenienti', va.nonConvenienti, vb.nonConvenienti),
    riga('Scartati (categoria o distanza)', va.incompatibili + va.troppoDistanti, vb.incompatibili + vb.troppoDistanti),
    riga('Benefici economici netti (€/anno)', fmtEuro(va.benefici.economiciAnnui), fmtEuro(vb.benefici.economiciAnnui)),
    riga('CO₂ evitata (t/anno)', fmtNum(va.benefici.co2T, 1), fmtNum(vb.benefici.co2T, 1)),
    riga('Rifiuti evitati in discarica (t/anno)', fmtNum(va.benefici.discaricaT), fmtNum(vb.benefici.discaricaT)),
    riga('Tempo medio di avvio (mesi)', va.benefici.tempoMedioMesi ?? '—', vb.benefici.tempoMedioMesi ?? '—'),
  ].join('');

  return `
    <section class="scenari" aria-labelledby="t-scenari">
      <header class="intestazione-vista">
        <p class="kicker">Scenari di confronto</p>
        <h2 id="t-scenari">Stesse imprese, logiche diverse</h2>
        <p class="lede">Questi scenari sono <b>ispirati</b> ai casi della tesi: non ne sono una riproduzione. Cambiano solo i parametri del modello, non i dati.</p>
      </header>

      <div class="carte-scenario">
        ${SCENARI.map((s) => `
          <article class="carta-scenario">
            <h3>${esc(s.nome)}</h3>
            <p class="kicker">${esc(s.ispirazione)}</p>
            <p>${esc(s.descrizione)}</p>
            <button class="btn" data-action="applica-scenario" data-id="${s.id}">Applica ai parametri</button>
          </article>`).join('')}
      </div>

      <div class="barra-filtri">
        <label>Scenario A <select data-scenario="A">${opzioni(a.id)}</select></label>
        <label>Scenario B <select data-scenario="B">${opzioni(b.id)}</select></label>
      </div>

      <table class="confronto">
        <thead><tr><th scope="col">Indicatore</th><th scope="col" class="num">${esc(a.nome)}</th><th scope="col" class="num">${esc(b.nome)}</th></tr></thead>
        <tbody>${righe}</tbody>
      </table>
      <p class="nota-piccola">Stime dimostrative con coefficienti da validare. Il confronto non dice quale scenario sia “giusto”: mostra come cambiano i risultati al variare delle ipotesi.</p>
    </section>`;
}

// ---------- Report e limiti ----------

function vistaReport() {
  const an = analisi();
  const r = an.riepilogo;
  const p = an.parametri;
  const attivi = an.candidati.filter((c) => c.stato === 'realizzabile' || c.stato === 'da_approfondire');
  const schede = attivi.map((m) => {
    const s = costruisciScheda(m, p);
    return `<div class="rep-match">
      <h3>${esc(s.titolo)}</h3>
      <p class="nota-piccola">${esc(s.sottotitolo)} · ${esc(s.esito)} · ${m.punteggio}/100</p>
      ${s.processo.slice(0, 2).map((x) => `<p>${esc(x)}</p>`).join('')}
      <p>${esc(s.vantaggi.economico[2])}</p>
    </div>`;
  }).join('') || '<p>Nessun match realizzabile o da approfondire con i parametri scelti.</p>';

  return `
    <div class="barra-report no-print">
      <p class="nota-piccola">Il report è pronto per la stampa: “Salva come PDF” dalla finestra di stampa, oppure copia il testo.</p>
      <div class="gruppo-bottoni">
        <button class="btn" data-action="scarica-report">Scarica pagina HTML</button>
        <button class="btn primario" data-action="stampa">Stampa o salva in PDF</button>
      </div>
    </div>
    <article class="report" id="rapporto-caso">
      <header class="rep-testata">
        <p class="kicker">Caso studio · simulazione dimostrativa</p>
        <h1>Simbiosi industriale · ${esc(S.dataset.area?.nome ?? 'area senza nome')}</h1>
        <p>Generato il ${dataOggi()} con il simulatore SYMBIOSIS · HUB4AIT. ${S.dataset.area?.datiReali ? 'Imprese reali, flussi ipotetici da verificare' : 'Dati inventati'}: nessun valore prescrittivo né legale.</p>
      </header>

      <section>
        <h2>1. Parametri scelti</h2>
        <table class="tabella-rep">
          <tr><th>Configurazione territoriale</th><td>${esc(CONFIGURAZIONI[p.configurazione])}</td></tr>
          <tr><th>Modello di rete</th><td>${p.modello}</td></tr>
          <tr><th>Distanza massima</th><td>${fmtNum(p.distanzaMax)} km (${p.modello === 'batch' ? `×${DISTANZA_SCALA_BATCH} nel batch` : 'nessuna maggiorazione'})</td></tr>
          <tr><th>Costo logistico</th><td>${fmtNum(p.costoTkm, 2)} € per t·km (ipotesi)</td></tr>
          <tr><th>Pesi (cinque criteri)</th><td>${Object.entries(p.pesi).map(([k, v]) => `${ETICHETTE_CRITERI[k]} ${v}`).join(' · ')}</td></tr>
          <tr><th>Fattori abilitanti (media effettiva)</th><td>${fmtPct(fattoriEffettivi(p).media)}</td></tr>
          <tr><th>Barriere (intensità)</th><td>${Object.entries(p.barriere).map(([k, v]) => `${ETICHETTE_BARRIERE[k]} ${fmtPct(v)}`).join(' · ')}</td></tr>
        </table>
      </section>

      <section>
        <h2>2. Esito della simulazione</h2>
        <table class="tabella-rep">
          <tr><th>Coppie valutate</th><td>${r.valutate}</td></tr>
          <tr><th>Match candidati</th><td>${r.candidati}</td></tr>
          <tr><th>Realizzabili con i parametri scelti</th><td>${r.realizzabili}</td></tr>
          <tr><th>Da approfondire</th><td>${r.daApprofondire}</td></tr>
          <tr><th>Frenati dalle barriere</th><td>${r.frenati}</td></tr>
          <tr><th>Bloccati dalla normativa (resta rifiuto)</th><td>${r.bloccatiNormativa}</td></tr>
          <tr><th>Non convenienti</th><td>${r.nonConvenienti}</td></tr>
          <tr><th>Scartati per categoria incompatibile</th><td>${r.incompatibili}</td></tr>
          <tr><th>Scartati per distanza</th><td>${r.troppoDistanti}</td></tr>
        </table>
      </section>

      <section>
        <h2>3. Benefici stimati (realizzabili e da approfondire)</h2>
        <table class="tabella-rep">
          <tr><th>Vantaggio economico netto</th><td>${fmtEuro(r.benefici.economiciAnnui)} / anno</td></tr>
          <tr><th>Rifiuti evitati in discarica</th><td>${fmtNum(r.benefici.discaricaT)} t / anno</td></tr>
          <tr><th>Materia prima sostituita</th><td>${fmtNum(r.benefici.materiaPrimaT)} t / anno</td></tr>
          <tr><th>CO₂ evitata (indicativa, da validare)</th><td>${fmtNum(r.benefici.co2T, 1)} t / anno</td></tr>
          <tr><th>Acqua risparmiata</th><td>${fmtNum(r.benefici.acquaM3)} m³ / anno</td></tr>
          <tr><th>Energia termica recuperata</th><td>${fmtNum(r.benefici.energiaMWh)} MWh / anno</td></tr>
          <tr><th>Tempo medio di avvio (stima)</th><td>${r.benefici.tempoMedioMesi ?? '—'} mesi</td></tr>
        </table>
      </section>

      <section>
        <h2>4. Match realizzabili e da approfondire</h2>
        ${schede}
      </section>

      <section>
        <h2>5. Limiti del modello</h2>
        <ol>${limitiPer(S.dataset).map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
      </section>

      <p class="avviso-banda" role="note">${esc(AVVISO_MATCH)}</p>
    </article>`;
}

function vistaLimiti() {
  return `
    <section class="limiti">
      <header class="intestazione-vista">
        <p class="kicker">Pagina di metodo</p>
        <h2>Limiti e ipotesi</h2>
        <p class="lede">Che cosa il simulatore dice, che cosa non dice, e su quali numeri si regge. Da citare nella sezione dei limiti del modello (Cap. 4).</p>
      </header>
      <ol class="elenco-limiti">${limitiPer(S.dataset).map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
      <section class="blocco">
        <h3>Ipotesi numeriche in uso</h3>
        <table class="tabella-rep">
          <tr><th>Trasporto su gomma</th><td>${fmtNum(PARAMETRI_ECONOMICI.costoTrasportoPerTkm, 2)} € per t·km (ipotesi)</td></tr>
          <tr><th>Tubazioni: acqua / energia</th><td>${PARAMETRI_ECONOMICI.costoTubazionePerUnitaKm.acqua} € per m³·km / ${PARAMETRI_ECONOMICI.costoTubazionePerUnitaKm.energia} € per MWh·km (ipotesi)</td></tr>
          <tr><th>Quota di risparmio per chi riceve</th><td>${fmtPct(PARAMETRI_ECONOMICI.quotaRisparmioRicevente)} del prezzo d’acquisto (ipotesi)</td></tr>
          <tr><th>Costo procedura End of Waste</th><td>${fmtEuro(PARAMETRI_ECONOMICI.costoIstruttoriaEoW)} una tantum (ipotesi)</td></tr>
          <tr><th>Costo adempimenti completi</th><td>${fmtEuro(PARAMETRI_ECONOMICI.costoAdempimentiRifiuto)} all’anno (ipotesi)</td></tr>
        </table>
        <p class="nota-piccola">Tutti i coefficienti stanno in <code>data/coefficienti.js</code> e sono marcati «da validare».</p>
      </section>
    </section>`;
}

// ---------- Eventi ----------

function apriDialogoFlusso({ direzione, flusso = null, impresaId = null }) {
  const dialogo = $('#dialogo');
  const dir = flusso?.direzione ?? direzione;
  const imp = flusso?.impresaId ?? impresaId ?? S.impresaId;
  const uscita = dir === 'output';
  const unita = CATEGORIE[flusso?.categoria ?? (uscita ? 'scarto_tessile' : 'fibre_imballaggi')]?.unita ?? 't';
  const valori = flusso?.requisiti ?? {};
  const categorie = Object.keys(TIPI).map((t) => {
    const voci = Object.entries(CATEGORIE).filter(([, c]) => c.tipo === t);
    if (!voci.length) return '';
    return `<optgroup label="${esc(TIPI[t])}">${voci.map(([k, c]) => `<option value="${k}" ${k === (flusso?.categoria ?? '') ? 'selected' : ''}>${esc(c.label)} (${c.unita})</option>`).join('')}</optgroup>`;
  }).join('');
  const selectReq = (c) => `
    <label class="campo-req">
      <span><b>${c.lettera})</b> ${esc(c.testo)}</span>
      <select name="req_${c.id}">${['si', 'no', 'dubbio'].map((v) => `<option value="${v}" ${v === (valori[c.id] ?? 'si') ? 'selected' : ''}>${SI_NO_DUBBIO[v]}</option>`).join('')}</select>
    </label>`;
  const requisiti = uscita ? `
    <fieldset class="requisiti">
      <legend>Requisiti normativi dichiarati</legend>
      <p class="nota-piccola">Sintesi per il simulatore: da verificare sul testo di legge prima di citarli.</p>
      <h4>Sottoprodotto · art. 184-bis</h4>
      ${CONDIZIONI_SOTTOPRODOTTO.map(selectReq).join('')}
      <h4>End of Waste · art. 184-ter</h4>
      ${CONDIZIONI_END_OF_WASTE.map(selectReq).join('')}
    </fieldset>` : '';

  dialogo.innerHTML = `
    <form method="dialog" class="form-dialogo" data-form="flusso" data-id="${flusso?.id ?? ''}">
      <header>
        <p class="kicker">${uscita ? 'Flusso in uscita · ciò che l’impresa cede' : 'Flusso in entrata · ciò che l’impresa richiede'}</p>
        <h2>${flusso ? `Modifica ${flusso.id}` : 'Nuovo flusso'}</h2>
      </header>
      <input type="hidden" name="direzione" value="${dir}">
      <input type="hidden" name="impresaId" value="${imp}">
      <div class="griglia-campi">
        <label class="largo">Categoria
          <select name="categoria" data-cambia-categoria>${categorie}</select>
        </label>
        <label class="largo">Descrizione <input name="descrizione" required maxlength="140" value="${esc(flusso?.descrizione ?? '')}"></label>
        <label>Quantità annua <span class="suffisso" data-unita>${esc(unita)}</span>
          <input name="quantita" type="number" min="0" step="any" required value="${flusso?.quantita ?? ''}">
        </label>
        <label>${uscita ? 'Qualità dichiarata' : 'Qualità minima richiesta'}
          <select name="qualita">${[1, 2, 3].map((n) => `<option value="${n}" ${n === (flusso?.qualita ?? 1) ? 'selected' : ''}>L${n} · ${QUALITA_TESTO[n]}</option>`).join('')}</select>
        </label>
        <label>Continuità
          <select name="continuita">${Object.keys(CONTINUITA).map((k) => `<option value="${k}" ${k === (flusso?.continuita ?? 'continuo') ? 'selected' : ''}>${ETICHETTE_CONTINUITA[k]}</option>`).join('')}</select>
        </label>
        <label>${uscita ? 'Costo di smaltimento evitato (€ per unità)' : 'Prezzo d’acquisto (€ per unità)'}
          <input name="costo" type="number" min="0" step="0.01" required value="${flusso?.costo ?? 0}">
        </label>
        ${uscita ? `<label class="largo">Stato giuridico dichiarato
          <select name="statoDichiarato">${Object.entries(STATI_FLUSSO).map(([k, v]) => `<option value="${k}" ${k === (flusso?.statoDichiarato ?? 'residuo') ? 'selected' : ''}>${v}</option>`).join('')}</select>
        </label>` : ''}
      </div>
      ${requisiti}
      <p class="errore-dialogo" id="errore-dialogo" role="alert"></p>
      <footer class="azioni">
        <button type="button" class="btn" data-action="chiudi-dialogo">Annulla</button>
        <button type="submit" class="btn primario">Salva flusso</button>
      </footer>
    </form>`;
  dialogo.showModal();
  dialogo.querySelector('input[name="descrizione"]')?.focus();
}

function salvaImpresa(form) {
  const d = new FormData(form);
  const imp = impresaDi(S.dataset, form.dataset.id);
  if (!imp) return;
  const lat = Number(d.get('lat'));
  const lon = Number(d.get('lon'));
  const nome = String(d.get('nome') ?? '').trim();
  if (!nome) return notifica('Il nome dell’impresa è obbligatorio.', true);
  if (!(lat >= -90 && lat <= 90) || !(lon >= -180 && lon <= 180)) return notifica('Coordinate fuori intervallo.', true);
  Object.assign(imp, {
    nome,
    ateco: String(d.get('ateco') ?? '').trim(),
    dimensione: d.get('dimensione'),
    zona: String(d.get('zona') ?? '').trim() || 'Nord',
    configurazione: d.get('configurazione'),
    lat,
    lon,
  });
  salva();
  render();
  notifica('Anagrafica salvata.');
}

function salvaFlusso(form) {
  const d = new FormData(form);
  const errEl = form.querySelector('#errore-dialogo');
  const fallisci = (msg) => { if (errEl) errEl.textContent = msg; };
  const direzione = d.get('direzione');
  const categoria = d.get('categoria');
  if (!CATEGORIE[categoria]) return fallisci('Scegli una categoria.');
  const descrizione = String(d.get('descrizione') ?? '').trim();
  if (!descrizione) return fallisci('La descrizione è obbligatoria.');
  const quantita = Number(d.get('quantita'));
  if (!(quantita >= 0)) return fallisci('La quantità deve essere un numero non negativo.');
  const costo = Number(d.get('costo'));
  if (!(costo >= 0)) return fallisci('Il costo deve essere un numero non negativo.');
  const uscita = direzione === 'output';
  const requisiti = {};
  for (const c of [...CONDIZIONI_SOTTOPRODOTTO, ...CONDIZIONI_END_OF_WASTE]) {
    if (uscita) requisiti[c.id] = d.get(`req_${c.id}`) ?? 'dubbio';
  }
  const dati = {
    impresaId: d.get('impresaId'),
    direzione,
    categoria,
    descrizione,
    quantita,
    qualita: Number(d.get('qualita')),
    continuita: d.get('continuita'),
    costo,
    statoDichiarato: uscita ? d.get('statoDichiarato') : null,
    requisiti: uscita ? requisiti : {},
  };
  const esistente = form.dataset.id ? S.dataset.flussi.find((f) => f.id === form.dataset.id) : null;
  if (esistente) Object.assign(esistente, dati);
  else S.dataset.flussi.push({ id: nuovoId('F', S.dataset.flussi), ...dati });
  $('#dialogo').close();
  salva();
  render();
  notifica('Flusso salvato.');
}

function salvaArea(form) {
  const d = new FormData(form);
  const area = S.hub.area;
  Object.assign(area, {
    nome: String(d.get('nome') ?? '').trim() || area.nome,
    comune: String(d.get('comune') ?? '').trim(),
    provincia: String(d.get('provincia') ?? '').trim(),
    regione: String(d.get('regione') ?? '').trim(),
    configurazione: d.get('configurazione'),
    superficieHa: Math.max(1, Number(d.get('superficieHa')) || area.superficieHa),
    note: String(d.get('note') ?? ''),
    infrastrutture: Object.fromEntries(INFRASTRUTTURE.map(([k]) => [k, d.get(`infra_${k}`) === 'on'])),
  });
  salva();
  render();
  notifica('Scheda dell’area salvata in HUB4AIT.');
}

function esporta() {
  const blob = new Blob([JSON.stringify({ versione: 1, simbiosi: S.dataset, hub4ait: S.hub, parametri: S.parametri }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'registro-simbiosi.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notifica('Esportazione avviata.');
}

// Pagina HTML autonoma del report, con il foglio di stile incorporato: si stampa o si cita così com'è.
async function scaricaReport() {
  const corpo = document.getElementById('rapporto-caso');
  if (!corpo) return;
  let stile;
  try {
    stile = await (await fetch('css/style.css')).text();
  } catch {
    notifica('Impossibile leggere il foglio di stile: usa "Stampa o salva in PDF".', true);
    return;
  }
  const html = `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Report caso studio · simbiosi industriale (${S.dataset.area?.datiReali ? 'imprese reali, flussi ipotetici' : 'dati fittizi'})</title>
<style>
${stile}
</style>
</head>
<body>
<main>${corpo.outerHTML}</main>
</body>
</html>`;
  const url = URL.createObjectURL(new Blob([html], { type: 'text/html;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'report-caso-studio.html';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  notifica('Report HTML scaricato.');
}

async function importa(file) {
  try {
    const v = JSON.parse(await file.text());
    const ds = v.simbiosi ?? (v.imprese ? v : null);
    if (!ds) throw new Error('il file non contiene un registro riconosciuto.');
    const e = errore(ds);
    if (e) throw new Error(e);
    S.dataset = { ...copiaDati(ds), area: ds.area ?? copiaDati(SAMPLE.area) };
    if (v.hub4ait && !errore(v.hub4ait)) S.hub = copiaDati(v.hub4ait);
    if (v.parametri) S.parametri = normalizzaParametri(v.parametri);
    salva();
    renderPannello();
    render();
    notifica('Dati importati.');
  } catch (err) {
    notifica(`Importazione non riuscita: ${err.message}`, true);
  }
}

function onParametro(el) {
  const percorso = el.dataset.param;
  let valore;
  if (el.type === 'radio' || el.tagName === 'SELECT') valore = el.value;
  else if (el.type === 'range') valore = Number(el.value) / Number(el.dataset.scala || 1);
  else valore = Number(el.value);
  if (typeof valore === 'number' && !Number.isFinite(valore)) return;
  setPath(S.parametri, percorso, valore);
  const uscita = el.closest('label')?.querySelector('output');
  if (uscita && el.type === 'range') {
    const p = S.parametri;
    if (percorso.startsWith('pesi.')) {
      const somma = Object.values(p.pesi).reduce((a, b) => a + b, 0) || 1;
      uscita.value = `${Math.round((valore / somma) * 100)}%`;
    } else {
      uscita.value = fmtPct(valore);
    }
  }
  return percorso;
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-vista],[data-fase],[data-match],[data-tab],[data-action]');
  if (!el) return;
  const d = el.dataset;
  if (d.vista) {
    S.vista = d.vista;
    render();
    return;
  }
  if (d.fase) {
    S.fase = Number(d.fase);
    S.vista = 'simbiosi';
    render();
    return;
  }
  if (d.match) {
    S.matchId = d.match;
    S.vista = 'simbiosi';
    S.fase = S.fase === 4 ? 4 : 3;
    render();
    return;
  }
  if (d.tab) {
    S.tabMatch = d.tab;
    render();
    return;
  }
  switch (d.action) {
    case 'apri-impresa':
      S.impresaId = d.id;
      S.fase = 2;
      S.vista = 'simbiosi';
      render();
      break;
    case 'nuova-impresa': {
      const id = nuovoId('I', S.dataset.imprese);
      S.dataset.imprese.push({ id, nome: 'Nuova impresa', ateco: '', dimensione: 'pmi', lat: 41.06, lon: 14.33, zona: 'Nord', configurazione: 'ASI' });
      S.impresaId = id;
      S.fase = 2;
      salva();
      render();
      notifica('Impresa creata: completa l’anagrafica.');
      break;
    }
    case 'elimina-impresa': {
      const imp = impresaDi(S.dataset, d.id);
      if (!imp || !confirm(`Eliminare ${imp.nome} e tutti i suoi flussi?`)) break;
      S.dataset.imprese = S.dataset.imprese.filter((i) => i.id !== d.id);
      S.dataset.flussi = S.dataset.flussi.filter((f) => f.impresaId !== d.id);
      S.impresaId = null;
      salva();
      render();
      notifica('Impresa eliminata.');
      break;
    }
    case 'nuovo-flusso':
      apriDialogoFlusso({ direzione: d.direzione, impresaId: d.impresa });
      break;
    case 'modifica-flusso': {
      const f = S.dataset.flussi.find((x) => x.id === d.id);
      if (f) apriDialogoFlusso({ direzione: f.direzione, flusso: f });
      break;
    }
    case 'elimina-flusso': {
      const f = S.dataset.flussi.find((x) => x.id === d.id);
      if (!f || !confirm(`Eliminare il flusso ${f.id} (${etichettaCategoria(f.categoria)})?`)) break;
      S.dataset.flussi = S.dataset.flussi.filter((x) => x.id !== d.id);
      salva();
      render();
      notifica('Flusso eliminato.');
      break;
    }
    case 'chiudi-dialogo':
      $('#dialogo').close();
      break;
    case 'copia-hub-sym':
      if (!confirm('Sostituire il registro SYMBIOSIS con i dati di HUB4AIT?')) break;
      S.dataset = copiaDati(S.hub);
      salva();
      render();
      notifica('Dati di HUB4AIT copiati in SYMBIOSIS.');
      break;
    case 'copia-sym-hub':
      if (!confirm('Sostituire i dati di HUB4AIT con il registro SYMBIOSIS? La scheda dell’area sarà sostituita.')) break;
      S.hub = copiaDati(S.dataset);
      salva();
      render();
      notifica('Dati di SYMBIOSIS copiati in HUB4AIT.');
      break;
    case 'esporta':
      esporta();
      break;
    case 'importa':
      $('#file-import').click();
      break;
    case 'carica-dataset': {
      const scelto = DATASET_PRONTI[d.id];
      if (!scelto) break;
      if (!confirm(`Caricare il dataset «${scelto.nome}» in SYMBIOSIS? Le modifiche al registro attuale andranno perse.`)) break;
      S.dataset = copiaDati(scelto.dati);
      S.impresaId = null;
      S.matchId = null;
      S.filtri.zona = 'tutte';
      salva();
      render();
      notifica(`Dataset «${scelto.nome}» caricato in SYMBIOSIS. Per la vista d’area usa «Copia i dati di SYMBIOSIS in HUB4AIT».`);
      break;
    }
    case 'ripristina-parametri':
      S.parametri = normalizzaParametri(PARAMETRI_DEFAULT);
      salva();
      renderPannello();
      render();
      notifica('Parametri ripristinati ai valori di default.');
      break;
    case 'applica-scenario': {
      const s = SCENARI.find((x) => x.id === d.id);
      if (!s) break;
      S.parametri = normalizzaParametri(s.parametri);
      salva();
      renderPannello();
      render();
      notifica(`Parametri dello scenario «${s.nome}» applicati. Lo scenario è ispirato alla tesi, non una riproduzione.`);
      break;
    }
    case 'scarica-report':
      scaricaReport();
      break;
    case 'stampa':
    case 'stampa-scheda':
      window.print();
      break;
    default:
      break;
  }
});

document.addEventListener('change', (e) => {
  const el = e.target;
  if (el.matches('[data-filtro]')) {
    S.filtri[el.dataset.filtro] = el.value;
    render();
  } else if (el.matches('[data-scenario]')) {
    if (el.dataset.scenario === 'A') S.scenarioA = el.value;
    else S.scenarioB = el.value;
    render();
  } else if (el.matches('[data-scelta-match]')) {
    S.matchId = el.value;
    render();
  } else if (el.matches('[data-cambia-categoria]')) {
    const unita = CATEGORIE[el.value]?.unita ?? 't';
    const etichetta = el.closest('form')?.querySelector('[data-unita]');
    if (etichetta) etichetta.textContent = unita;
  } else if (el.matches('[data-param]')) {
    onParametro(el);
    salva();
    rendiDopoParametro();
    aggiornaLive();
  } else if (el.matches('#file-import') && el.files?.[0]) {
    importa(el.files[0]);
    el.value = '';
  }
});

document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.matches('input[type="range"][data-param]')) {
    onParametro(el);
    aggiornaLive();
    if (!S.raf) {
      S.raf = requestAnimationFrame(() => {
        S.raf = 0;
        salva();
        rendiDopoParametro();
      });
    }
  }
});

// I parametri non influenzano la fase I (mappa) né la fase II (anagrafica): lì non si ridisegna,
// così la mappa non perde zoom mentre si regolano gli slider.
function rendiDopoParametro() {
  const senzaEffetto = S.vista === 'simbiosi' && S.fase <= 2;
  if (senzaEffetto) return;
  const main = $('#main');
  const scroll = main.scrollTop;
  renderMain();
  main.scrollTop = scroll;
}

document.addEventListener('submit', (e) => {
  const form = e.target;
  if (!form.dataset.form) return;
  e.preventDefault();
  if (form.dataset.form === 'impresa') salvaImpresa(form);
  else if (form.dataset.form === 'flusso') salvaFlusso(form);
  else if (form.dataset.form === 'area') salvaArea(form);
});

// ---------- Avvio ----------

// Link diretti: #simbiosi/1…4, #hub, #scenari, #report, #limiti.
function leggiHash() {
  const [vista, fase] = location.hash.replace('#', '').split('/');
  if (['hub', 'scenari', 'report', 'limiti'].includes(vista)) S.vista = vista;
  else if (vista === 'simbiosi') {
    S.vista = 'simbiosi';
    if (fase) S.fase = Math.min(4, Math.max(1, Number(fase) || 1));
  }
}

leggiHash();
renderPannello();
render();
