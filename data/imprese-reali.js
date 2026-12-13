// Dataset di imprese REALI negli agglomerati ASI della Campania aderenti a HUB4AIT.
// Fonte: "Database prova 2" (PDF), con i link alle fonti indicati per ogni match.
//
// Criteri di scelta del PDF: flussi quantitativi in output e disponibilità di informazioni verificate.
// Parametri di fattibilità del PDF: convenienza economica del trasporto, risparmio di materie prime
// vergini per chi riceve, risparmio sui costi di smaltimento per chi cede.
//
// Cosa viene dal PDF e cosa no:
// - DAL PDF: imprese, agglomerati, risorse scambiate, codici EER, quantità dove indicate
//   (rPET 20.000 t; input PET 25.000 t; scarti Aristea 117 + 130 t; capacità Nappi Sud 4.000 e 111.111 t;
//   SRI Sorting 111.000 t; piattaforma macero 45.000 t; imballaggi Di Mauro 2.322 t in totale).
// - IPOTESI (campo `nota` del flusso): le quantità che il PDF non riporta, la ripartizione carta/plastica
//   di Di Mauro, i costi in €/t, la qualità e i requisiti normativi.
// - INDICATIVE: le coordinate, approssimate all'agglomerato. STIMATE: dimensione d'impresa e ATECO.
// Per i riceventi che sono impianti di trattamento la "quantità" in ingresso è la capacità autorizzata,
// non un fabbisogno: per questo la copertura risulta bassa nei match verso Nappi Sud e SRI Sorting.

const SI = {
  parteProcesso: 'si', usoCerto: 'si', usoDiretto: 'si', usoLegale: 'si',
  usoComune: 'si', mercato: 'si', specifiche: 'si', impatti: 'si',
};

// Rifiuto con codice EER avviato a impianto autorizzato (R13/R12): non è sottoprodotto,
// ma le condizioni End of Waste non sono escluse a valle del recupero (ipotesi).
const RIFIUTO_A_RECUPERO = { usoDiretto: 'no', specifiche: 'dubbio' };
// Materia prima seconda in uscita da un impianto di riciclo: è il prodotto principale del processo,
// quindi non è un sottoprodotto; la qualifica pertinente è l'End of Waste (ipotesi).
const MATERIA_PRIMA_SECONDA = { parteProcesso: 'no' };

const AGGLOMERATI = {
  A01: { consorzio: 'ASI Caserta', nome: 'Aversa Nord', sigla: 'CE' },
  A03: { consorzio: 'ASI Salerno', nome: 'Cava de’ Tirreni', sigla: 'SA' },
  A04: { consorzio: 'ASI Salerno', nome: 'Battipaglia', sigla: 'SA' },
};

const impresa = (id, nome, area, comune, ateco, attivita, dimensione, lat, lon, fonte = null) => ({
  id,
  nome,
  ateco,
  dimensione,
  lat,
  lon,
  zona: `${AGGLOMERATI[area].nome} (${AGGLOMERATI[area].sigla})`,
  configurazione: 'ASI',
  // Campi aggiuntivi del dataset reale (ignorati dal motore di matching).
  idArea: area,
  consorzio: AGGLOMERATI[area].consorzio,
  comune,
  attivita,
  fonte,
  coordinateIndicative: true,
});

const flusso = (id, impresaId, direzione, categoria, descrizione, quantita, qualita, continuita, costo, statoDichiarato = 'residuo', requisiti = {}, nota = null) => ({
  id,
  impresaId,
  direzione,
  categoria,
  descrizione,
  quantita,
  qualita,
  continuita,
  costo,
  statoDichiarato: direzione === 'output' ? statoDichiarato : null,
  requisiti: direzione === 'output' ? { ...SI, ...requisiti } : {},
  ipotesi: true,
  nota,
});

export const REALI = {
  versione: 2,
  area: {
    nome: 'Agglomerati ASI della Campania aderenti a HUB4AIT',
    comune: 'Tre agglomerati: Aversa Nord, Cava de’ Tirreni, Battipaglia',
    provincia: 'Province di Caserta e Salerno',
    regione: 'Campania',
    configurazione: 'ASI',
    superficieHa: null,
    // Infrastrutture comuni non rilevate: null = dato non disponibile.
    infrastrutture: { depuratore: null, reteCalore: null, piattaformaEcologica: null },
    agglomerati: Object.entries(AGGLOMERATI).map(([id, a]) => ({ id, ...a, hub4ait: true })),
    datiReali: true,
    note: 'Imprese e collegamenti dal «Database prova 2»: 6 imprese (7 siti), 6 collegamenti. Le quantità non riportate nel PDF, i costi e i requisiti normativi sono ipotesi da verificare; le coordinate sono indicative dell’agglomerato.',
  },
  imprese: [
    // A01 · ASI Caserta · Aversa Nord
    impresa('AZ01', 'SRI Recycling', 'A01', 'Aversa Nord', '38.32', 'Riciclo meccanico di contenitori in PET: scaglie di rPET', 'pmi', 40.982, 14.222, 'https://srirecycling.it/tecnologie/'),
    impresa('AZ02', 'SRI Sorting · impianto CSM', 'A01', 'Aversa Nord', '38.21', 'Selezione di imballaggi plastici (PET, HDPE) e trading dei materiali', 'pmi', 40.988, 14.230, 'https://www.srisorting.it/gli-impianti/impianto-csm/'),
    impresa('AZ03', 'SRI Sorting · piattaforma macero (CC)', 'A01', 'Aversa Nord', '38.21', 'Selezione di carta e cartone in balle di macero per le cartiere', 'pmi', 40.978, 14.236, 'https://www.srisorting.it/gli-impianti/piattaforma-macero/'),
    // A03 · ASI Salerno · Cava de' Tirreni
    impresa('AZ04', 'Di Mauro Flexible Packaging', 'A03', 'Cava de’ Tirreni', '22.22', 'Imballaggi flessibili', 'pmi', 40.708, 14.697, 'https://www.dimauroflexiblepackaging.it/'),
    // A04 · ASI Salerno · Battipaglia
    impresa('AZ05', 'Aristea', 'A04', 'Battipaglia', '22.22', 'Estrusione e termoformatura di PET vergine e riciclato: stoviglie, contenitori e fogli per il packaging', 'pmi', 40.603, 14.968, 'https://aristeaspa.it/azienda/'),
    impresa('AZ06', 'Nappi Sud', 'A04', 'Battipaglia', '38.21', 'Selezione dei rifiuti con vagliatura meccanica e lettori ottici (R13, R12)', 'pmi', 40.580, 14.978, 'https://casadivetro.regione.campania.it/PD20220028432_008780631.pdf'),
    impresa('AZ07', 'Jcoplastic', 'A04', 'Battipaglia', '22.22', 'Contenitori in HDPE per industria, agroalimentare e gestione dei rifiuti', 'pmi', 40.586, 14.985, 'https://www.jcoplastic.com/responsabilita/'),
  ],
  flussi: [
    // MATCH 1 · SRI Recycling → Aristea: scaglie di rPET
    flusso('F-01', 'AZ01', 'output', 'rpet_scaglie', 'Scaglie di PET riciclato (rPET) da riciclo meccanico', 20000, 2, 'continuo', 0, 'rifiuto', MATERIA_PRIMA_SECONDA,
      'Quantità dal PDF (output 20.000 t/anno su 25.000 t in ingresso). Costo di smaltimento evitato posto a 0: è il prodotto dell’impianto.'),
    flusso('F-02', 'AZ05', 'input', 'rpet_scaglie', 'rPET da usare come materia prima seconda in estrusione', 20000, 2, 'continuo', 1300, 'residuo', {},
      'Fabbisogno non indicato nel PDF: posto pari all’offerta (ipotesi). Prezzo del PET vergine: ipotesi.'),

    // MATCH 2 · Aristea → Nappi Sud: rifiuti plastici di produzione e imballaggi
    flusso('F-03', 'AZ05', 'output', 'rifiuti_plastici_produzione', 'Scarti plastici di estrusione e formatura (EER 07 02 13)', 117, 2, 'continuo', 150, 'rifiuto', RIFIUTO_A_RECUPERO,
      'Quantità dal PDF (Dichiarazione ambientale, anno 2019). Costo di smaltimento: ipotesi.'),
    flusso('F-04', 'AZ05', 'output', 'imballaggi_plastica', 'Rifiuti di imballaggi in plastica dal confezionamento (EER 15 01 02)', 130, 2, 'continuo', 150, 'rifiuto', RIFIUTO_A_RECUPERO,
      'Quantità dal PDF (Dichiarazione ambientale, anno 2019). Costo di smaltimento: ipotesi.'),
    flusso('F-05', 'AZ06', 'input', 'rifiuti_plastici_produzione', 'Rifiuti plastici di produzione in R13/R12 (capacità autorizzata, EER 07 02 13)', 4000, 1, 'continuo', 0, 'residuo', {},
      'Capacità massima autorizzata dalla Regione Campania (dal PDF).'),
    flusso('F-06', 'AZ06', 'input', 'imballaggi_plastica', 'Imballaggi in plastica in R13/R12 (capacità autorizzata, EER 15 01 02)', 111111, 1, 'continuo', 0, 'residuo', {},
      'Capacità massima autorizzata dalla Regione Campania (dal PDF).'),

    // MATCH 3 · Nappi Sud → SRI Recycling: contenitori in PET post-consumo
    flusso('F-07', 'AZ06', 'output', 'pet_post_consumo', 'Frazioni di PET selezionate da contenitori post-consumo (EER 19 12 04)', 5000, 2, 'continuo', 0, 'rifiuto', RIFIUTO_A_RECUPERO,
      'Il PDF rimanda al rapporto CORIPET 2024, che elenca Nappi Sud tra i centri di selezione ma non riporta la quantità del singolo impianto: 5.000 t è un’ipotesi.'),
    flusso('F-08', 'AZ01', 'input', 'pet_post_consumo', 'Contenitori in PET post-consumo per il riciclo meccanico', 25000, 2, 'continuo', 300, 'residuo', {},
      'Capacità di 25.000 t/anno dal PDF. Prezzo delle balle di PET: ipotesi.'),

    // MATCH 4 · SRI Sorting (CSM) → Jcoplastic: HDPE
    flusso('F-09', 'AZ02', 'output', 'hdpe_balle', 'Balle pressate di HDPE da separazione meccanica degli imballaggi', 3000, 2, 'continuo', 0, 'rifiuto', MATERIA_PRIMA_SECONDA,
      'Il PDF indica 111.000 t/anno di imballaggi selezionati, non la quota di HDPE: 3.000 t è un’ipotesi.'),
    flusso('F-10', 'AZ07', 'input', 'hdpe_balle', 'HDPE da rigenerare come materia prima seconda (fino al 38% di MPS)', 2000, 2, 'continuo', 1200, 'residuo', {},
      'Fabbisogno non indicato nel PDF: ipotesi. Prezzo dell’HDPE vergine: ipotesi.'),

    // MATCH 5 e 6 · Di Mauro → SRI Sorting CSM (plastica) e piattaforma macero (carta e cartone)
    flusso('F-11', 'AZ04', 'output', 'imballaggi_plastica', 'Rifiuti di imballaggi in plastica (EER 15 01 02)', 1161, 2, 'continuo', 150, 'rifiuto', RIFIUTO_A_RECUPERO,
      'Il PDF riporta 2.322 t/anno in totale (2022) per carta e plastica: la ripartizione a metà è un’ipotesi.'),
    flusso('F-12', 'AZ04', 'output', 'imballaggi_carta', 'Rifiuti di imballaggi in carta e cartone (EER 15 01 01)', 1161, 2, 'continuo', 80, 'rifiuto', RIFIUTO_A_RECUPERO,
      'Il PDF riporta 2.322 t/anno in totale (2022) per carta e plastica: la ripartizione a metà è un’ipotesi.'),
    flusso('F-13', 'AZ02', 'input', 'imballaggi_plastica', 'Imballaggi plastici da selezionare (PET, HDPE)', 111000, 1, 'continuo', 0, 'residuo', {},
      '111.000 t/anno di imballaggi selezionati e avviati a recupero (dal PDF).'),
    flusso('F-14', 'AZ03', 'input', 'imballaggi_carta', 'Carta e cartone da ridurre in balle di macero', 45000, 1, 'continuo', 0, 'residuo', {},
      'Capacità di 45.000 t/anno (dal PDF).'),
  ],
};
