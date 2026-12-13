// Generazione dei testi: schede in prosa per ogni match, con frasi diverse a seconda dei valori.
// Funzioni pure. Le frasi sono scelte in modo deterministico (stesso match, stesso testo).

import { etichettaCategoria } from '../data/tassonomia.js';
import { ETICHETTE_ESITO } from './normativa.js';
import { fmtNum, fmtEuro, fmtPct } from './stime.js';

export const AVVISO_MATCH = 'Il match è solo un’opportunità preliminare: richiede verifica tecnica, normativa ed economica.';

export const LIMITI = [
  'I dati sono fittizi: area, imprese, flussi e quantità sono inventati per mostrare il funzionamento del modello.',
  'I coefficienti (costi di trasporto, quote di risparmio, tempi, CO₂) sono indicativi e da validare con fonti verificate.',
  'I pesi di default sono scelte del modello, non misure: cambiano il risultato e vanno dichiarati nella tesi.',
  'Il simulatore non ha valore prescrittivo né legale: mostra la logica di verifica del sottoprodotto e dell’End of Waste, ma non stabilisce la qualifica di nessun flusso.',
  'Le condizioni degli artt. 184-bis e 184-ter sono sintesi scritte per il modello: vanno verificate sul testo di legge.',
  'Il modello non rappresenta la negoziazione dei prezzi, né le dinamiche temporali (lo scenario è statico), né la fiducia come processo che si costruisce nel tempo: la fiducia è solo un parametro.',
  'Per energia e acqua il costo logistico è un’approssimazione di una rete di tubazioni, non di un trasporto su gomma.',
  'Gli scenari di confronto sono ispirati ai casi della tesi: non ne sono una riproduzione.',
];

// Con il dataset delle imprese reali, il primo limite cambia: le imprese esistono, i flussi no.
export const LIMITE_DATI_REALI = 'Imprese, risorse scambiate e parte delle quantità vengono dal database di ricerca e dalle fonti che cita; le altre quantità, i costi e lo stato normativo dei flussi sono ipotesi da verificare con ciascuna impresa. Le coordinate sono indicative dell’agglomerato e le dimensioni d’impresa sono stimate.';

export const limitiPer = (ds) => (ds?.area?.datiReali ? [LIMITE_DATI_REALI, ...LIMITI.slice(1)] : LIMITI);

const listaIt = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`);
const dimensioneTesto = { micro: 'micro-imprese', pmi: 'PMI', grande: 'grandi imprese' };

const FRASE_BENE = {
  flusso: 'la compatibilità tra i flussi',
  distanza: 'la prossimità dei siti',
  quantita: 'il pieno impiego del flusso offerto',
  normativa: 'la qualificazione normativa',
  economia: 'il vantaggio economico netto',
};
const FRASE_MALE = {
  flusso: 'la compatibilità o la qualità del flusso',
  distanza: 'la distanza tra i siti',
  quantita: 'l’impiego solo parziale del flusso offerto',
  normativa: 'una qualificazione normativa che richiede una procedura in più',
  economia: 'un vantaggio economico sottile',
};

const TESTO_BARRIERA = {
  investimento: 'L’investimento iniziale, che pesa soprattutto sulle PMI',
  tecnologica: 'La compatibilità tecnologica tra i due processi',
  amministrativa: 'L’onere amministrativo degli adempimenti',
  normativa: 'La qualificazione normativa del flusso',
};

function paragrafiProcesso(m, p) {
  const { out, inp, cedente, ricevente, unita, distanzaKm, limiteKm } = m;
  const categoria = etichettaCategoria(m.categoria);
  const paragrafi = [];

  paragrafi.push(
    `${cedente.nome} cede ${fmtNum(out.quantita)} ${unita} l’anno di ${categoria}: «${out.descrizione}». ` +
    `${ricevente.nome} lo impiega per «${inp.descrizione}» e può integrarne fino a ${fmtNum(inp.quantita)} ${unita} l’anno accanto alla materia vergine, riducendone l’acquisto.`,
  );

  let compatTesto;
  if (m.compat >= 1) compatTesto = 'La compatibilità è piena: il flusso è della stessa natura di quello richiesto.';
  else if (m.compat >= 0.85) compatTesto = 'La compatibilità è alta: il flusso richiede una lavorazione leggera, ma serve allo stesso impiego.';
  else compatTesto = `La compatibilità è parziale (${fmtPct(m.compat)}): il flusso può sostituire quello richiesto solo dopo prove sul campo.`;

  let qualitaTesto;
  if (m.qf === 1) qualitaTesto = `Il livello di qualità dichiarato (L${out.qualita}) soddisfa la richiesta (L${inp.qualita}).`;
  else if (m.qf >= 0.6) qualitaTesto = `Il livello dichiarato (L${out.qualita}) è sotto di un gradino rispetto alla richiesta (L${inp.qualita}): serve un trattamento o un accordo sulle specifiche.`;
  else qualitaTesto = `Il livello dichiarato (L${out.qualita}) è troppo basso per l’uso previsto (richiesto L${inp.qualita}).`;
  paragrafi.push(`${compatTesto} ${qualitaTesto}`);

  let distanzaTesto;
  if (distanzaKm <= 10) distanzaTesto = ', una distanza che rende la logistica poco incidente';
  else if (distanzaKm <= limiteKm * 0.5) distanzaTesto = ', una distanza gestibile';
  else distanzaTesto = ', una distanza che pesa sul costo logistico';
  paragrafi.push(`I due siti distano ${fmtNum(distanzaKm, 1)} km in linea d’aria${distanzaTesto}.`);

  const esitiTesto = {
    sottoprodotto: 'Sul piano normativo il flusso risulta un sottoprodotto: tutte e quattro le condizioni dell’art. 184-bis sono dichiarate soddisfatte.',
    end_of_waste: 'Sul piano normativo il flusso è oggi un rifiuto, che può uscire dal regime dei rifiuti con una procedura di End of Waste caso per caso (art. 184-ter).',
    end_of_waste_rispettato: 'Sul piano normativo il flusso nasce come rifiuto, ma rispetta le quattro condizioni dell’art. 184-ter: ha cessato di essere rifiuto e il ricevente può usarlo direttamente come materia prima seconda.',
    rifiuto: 'Sul piano normativo il flusso resta rifiuto: lo scambio richiede adempimenti completi.',
    verifica_specifica: 'Per energia e acqua il quadro è diverso da quello dei materiali: la qualificazione va verificata caso per caso con l’ente competente.',
  };
  paragrafi.push(esitiTesto[m.normativa.esito]);
  return paragrafi;
}

function paragrafoPunteggio(m) {
  const aiutano = [];
  const frenano = [];
  for (const [chiave, c] of Object.entries(m.criteri)) {
    if (c.score >= 70) aiutano.push(FRASE_BENE[chiave]);
    else if (c.score < 50) frenano.push(FRASE_MALE[chiave]);
  }
  const parti = [];
  parti.push(aiutano.length
    ? `Ad aiutare il punteggio sono ${listaIt(aiutano)}.`
    : 'Nessun criterio spicca in positivo.');
  parti.push(frenano.length
    ? `A tirarlo giù sono ${listaIt(frenano)}.`
    : 'Nessun criterio penalizza in modo decisivo.');
  const eb = m.effettoBarriere;
  const effettoBarriere = eb.moltiplicatore > 1
    ? `le barriere si rafforzano a vicenda (moltiplicatore ×${fmtNum(eb.moltiplicatore, 1)}) e riducono il punteggio del ${fmtPct(eb.penalita)}`
    : `le barriere riducono il punteggio del ${fmtPct(eb.penalita)}`;
  parti.push(
    `Il punteggio di base, media pesata dei cinque criteri con i pesi attuali, è ${fmtNum(m.punteggioBase, 1)}/100: ` +
    `${effettoBarriere}, e i fattori abilitanti lo modulano (×${fmtNum(m.moltiplicatoreAbilitanti, 2)}). Risultato: ${m.punteggio}/100.`,
  );
  return parti.join(' ');
}

function vantaggi(m) {
  const { economia: e, ambiente: a, cedente, ricevente } = m;
  const economico = [
    `Per ${cedente.nome} il conferimento evitato vale circa ${fmtEuro(e.risparmioCedente)} l’anno.`,
    `Per ${ricevente.nome} il minore acquisto vale circa ${fmtEuro(e.risparmioRicevente)} l’anno.`,
    `Il trasporto costa circa ${fmtEuro(e.logistica)} l’anno, quindi il vantaggio netto è di circa ${fmtEuro(e.netto)} l’anno (stima dimostrativa, da validare).`,
  ];
  if (m.tipo === 'materiale' || m.tipo === 'energia') {
    economico.push('Il ricevente si protegge anche dalla volatilità dei prezzi della materia vergine.');
  }

  const ambientale = [];
  if (m.tipo === 'materiale') {
    ambientale.push(`Restano fuori dalla discarica circa ${fmtNum(a.discaricaEvitataT)} t l’anno e si evita l’estrazione di circa ${fmtNum(a.materiaPrimaSostituitaT)} t di materia prima.`);
  } else if (m.tipo === 'acqua') {
    ambientale.push(`Si risparmiano circa ${fmtNum(a.acquaM3)} m³ l’anno di acqua prelevata.`);
  } else if (m.tipo === 'energia') {
    ambientale.push(`Si recuperano circa ${fmtNum(a.energiaMWh)} MWh l’anno di energia termica che altrimenti andrebbe dispersa.`);
  } else {
    ambientale.push('Il beneficio ambientale è indiretto: la condivisione di uno stoccaggio non è quantificata nel modello.');
  }
  if (a.co2T > 0) {
    ambientale.push(`Stimate circa ${fmtNum(a.co2T, 1)} tCO₂ evitate l’anno, con coefficienti indicativi da validare.`);
  }

  const sociale = [
    `La collaborazione tiene attiva una filiera locale che coinvolge ${dimensioneTesto[m.cedente.dimensione]} e ${dimensioneTesto[m.ricevente.dimensione]}.`,
    'Rafforza la cultura della condivisione: uno scarto diventa una risorsa per un’altra impresa. Occupazione e competenze sono effetti qualitativi, non quantificati.',
  ];

  return { economico, ambientale, sociale };
}

function listaBarriere(m, p) {
  const eb = m.effettoBarriere;
  const righe = [];
  for (const chiave of Object.keys(TESTO_BARRIERA)) {
    const valore = m.barriere[chiave] ?? 0;
    if (valore <= 0.5) continue;
    const coda = valore > 0.6 && eb.moltiplicatore > 1
      ? `Con le altre barriere alte si amplifica: il moltiplicatore combinato è ×${fmtNum(eb.moltiplicatore, 1)}.`
      : 'Con i parametri scelti resta un ostacolo gestibile.';
    righe.push(`${TESTO_BARRIERA[chiave]} (intensità ${fmtPct(valore)}). ${coda}`);
  }
  if (!righe.length) righe.push('Con i parametri scelti nessuna barriera è dominante.');
  if (p.modello === 'continuo') {
    righe.push('Nel modello continuo l’investimento è congiunto e pesa di più (+10% sull’intensità dell’investimento).');
  }
  return righe;
}

function rischiMatch(m, p) {
  const lista = [];
  if (p.modello === 'continuo') {
    lista.push(`Dipendenza da un singolo fornitore: se ${m.cedente.nome} esce dal ciclo, ${m.ricevente.nome} resta senza input. Il modello continuo è vulnerabile all’uscita di un membro.`);
  } else {
    lista.push('Precarietà: senza un impegno stabile la fornitura può interrompersi. Nel modello batch la continuità vale l’85% del valore nominale.');
  }
  if (m.utilizzo < 1) {
    lista.push(`Il ricevente integra solo il ${fmtPct(m.utilizzo)} del flusso offerto: per il resto ${m.cedente.nome} deve trovare un’altra destinazione.`);
  }
  if (m.qf < 1) {
    lista.push('La qualità non è pienamente adeguata: c’è il rischio di scarti di lavorazione o di respingimento del lotto.');
  }
  if (m.normativa.esito === 'rifiuto') {
    lista.push('Lo scambio, come rifiuto, richiede autorizzazioni e tracciabilità complete.');
  }
  return lista;
}

function criticitaCap2(m) {
  const criticita = [];
  if (m.tipo === 'materiale') {
    criticita.push('Dimostrare i requisiti del sottoprodotto con un’impresa terza è difficile: il ricevente è un soggetto diverso dal produttore.');
  }
  const pmi = [m.cedente, m.ricevente].filter((i) => i.dimensione !== 'grande');
  if (pmi.length) {
    criticita.push(`Gli adempimenti amministrativi pesano soprattutto sulle PMI (${listaIt(pmi.map((i) => i.nome))}): tempi e costi sono proporzionalmente più alti.`);
  }
  criticita.push('L’applicazione varia da territorio a territorio: le Linee guida SNPA 2022 cercano di uniformarla, ma la prassi locale va verificata.');
  if (m.out.statoDichiarato === 'residuo') {
    criticita.push('«Residuo» e «sottoprodotto» non sono equivalenti: la dichiarazione di stato va motivata caso per caso.');
  }
  return criticita;
}

function passiSuccessivi(m) {
  const passi = [
    'Verifica tecnica: campionamento e analisi di laboratorio del flusso, per confermare categoria e livello di qualità (fase 3).',
  ];
  const perEsito = {
    sottoprodotto: 'Formalizzare la qualificazione come sottoprodotto con la documentazione prevista, da verificare sul testo di legge (fase 3).',
    end_of_waste: `Avviare la procedura di End of Waste caso per caso, con tempi indicativi di ${m.tempiMesi} mesi (fase 3).`,
    end_of_waste_rispettato: 'Raccogliere la documentazione che attesta il rispetto dei criteri End of Waste (autorizzazione dell’impianto, dichiarazione di conformità del lotto), da verificare sul testo di legge (fase 3).',
    rifiuto: 'Valutare il regime dei rifiuti con adempimenti completi, oppure cercare un flusso alternativo (fase 3).',
    verifica_specifica: 'Confrontarsi con l’ente competente sul regime di energia o acqua e sulle autorizzazioni di connessione (fase 3).',
  };
  passi.push(perEsito[m.normativa.esito]);
  passi.push('Verifica economica: preventivi di trasporto reali e accordo sul prezzo tra cedente e ricevente (fase 3 e 4).');
  passi.push('Presentazione al gestore dell’area e all’ente locale, con un manuale operativo condiviso (fase 4).');
  return passi;
}

function soggetti(m) {
  const elenco = [
    { ruolo: 'Impresa cedente', chi: m.cedente.nome, perche: 'Produce il flusso e deve dimostrarne la qualificazione.' },
    { ruolo: 'Impresa ricevente', chi: m.ricevente.nome, perche: 'Verifica l’idoneità tecnica e gestisce l’acquisto.' },
    { ruolo: 'Gestore dell’area', chi: 'Consorzio o gestore dell’agglomerato', perche: 'Coordina lo scambio e le infrastrutture condivise.' },
    { ruolo: 'Ente locale', chi: 'Comune e autorità competenti', perche: 'Rilascia autorizzazioni e controlla il rispetto delle regole.' },
    { ruolo: 'ENEA / università', chi: 'Intermediario di accompagnamento', perche: 'Supporta l’approfondimento (fase 3) e il manuale operativo (fase 4).' },
  ];
  if (m.normativa.esito !== 'sottoprodotto') {
    elenco.push({ ruolo: 'Ente di controllo ambientale', chi: 'ARPA regionale', perche: 'Verifica i criteri di qualifica del flusso.' });
  }
  return elenco;
}

// Scheda completa di un match, pronta per il rendering.
export function costruisciScheda(m, p) {
  return {
    titolo: `${m.cedente.nome} → ${m.ricevente.nome}`,
    sottotitolo: `${etichettaCategoria(m.categoria)} · ${fmtNum(m.qMatch)} ${m.unita} l’anno · ${fmtNum(m.distanzaKm, 1)} km`,
    esito: ETICHETTE_ESITO[m.normativa.esito],
    processo: paragrafiProcesso(m, p),
    punteggio: paragrafoPunteggio(m),
    vantaggi: vantaggi(m),
    barriere: listaBarriere(m, p),
    rischi: rischiMatch(m, p),
    criticita: criticitaCap2(m),
    passi: passiSuccessivi(m),
    soggetti: soggetti(m),
    avviso: AVVISO_MATCH,
  };
}
