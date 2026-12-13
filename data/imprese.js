// Dataset di esempio: area industriale FITTIZIA "Volturno Sud", nel Sud Italia (Campania).
// Imprese, nomi, comuni e dati sono inventati. Non rappresentano aziende reali.
// Coordinate indicative, verosimili per una zona di pianura tra Caserta e Nola.

// Requisiti normativi dichiarati dal cedente (solo per i flussi in uscita).
// 'si' | 'no' | 'dubbio'. Predefinito: tutte le condizioni soddisfatte.
const SI = {
  parteProcesso: 'si', usoCerto: 'si', usoDiretto: 'si', usoLegale: 'si',
  usoComune: 'si', mercato: 'si', specifiche: 'si', impatti: 'si',
};

const impresa = (id, nome, ateco, dimensione, lat, lon, zona, configurazione) => ({
  id, nome, ateco, dimensione, lat, lon, zona, configurazione,
});

const flusso = (id, impresaId, direzione, categoria, descrizione, quantita, qualita, continuita, costo, statoDichiarato = 'residuo', requisiti = {}) => ({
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
});

export const SAMPLE = {
  versione: 1,
  area: {
    nome: 'Area industriale «Volturno Sud» (fittizia)',
    comune: 'Valle Fiorita (comune fittizio)',
    provincia: 'Provincia fittizia di Caserta',
    regione: 'Campania',
    configurazione: 'ASI',
    superficieHa: 180,
    infrastrutture: { depuratore: true, reteCalore: false, piattaformaEcologica: true },
    note: 'Dati inventati a scopo dimostrativo. L’area si ispira ai principi degli eco-parchi, ma non impone alcuno scambio.',
  },
  imprese: [
    impresa('I-01', 'Tessitura Ruggiero & Figli', '13.20', 'pmi', 41.060, 14.310, 'Nord', 'distretto'),
    impresa('I-02', 'Imballaggi Vesuvio Srl', '17.21', 'pmi', 41.080, 14.360, 'Nord', 'ASI'),
    impresa('I-03', 'Tessitura Adriatica Srl', '13.20', 'pmi', 41.260, 15.900, 'Esterna', 'distretto'),
    impresa('I-04', 'Vetreria Miranda Spa', '23.11', 'grande', 41.000, 14.280, 'Sud', 'ASI'),
    impresa('I-05', 'Serre Agri-Campi Soc. Agr.', '01.13', 'pmi', 41.030, 14.220, 'Sud', 'ASI'),
    impresa('I-06', 'Panificio Industriale Santa Lucia', '10.71', 'pmi', 41.110, 14.300, 'Nord', 'ASI'),
    impresa('I-07', 'Consorzio Depurazione Volturno', '37.00', 'grande', 41.040, 14.410, 'Sud', 'APEA'),
    impresa('I-08', 'Tintoria Sele', '13.30', 'pmi', 41.090, 14.390, 'Nord', 'ASI'),
    impresa('I-09', 'Cartiera Valle Fiorita', '17.12', 'pmi', 41.050, 14.460, 'Sud', 'distretto'),
    impresa('I-10', 'Conserviera Campania Sud', '10.39', 'grande', 41.070, 14.250, 'Nord', 'ASI'),
    impresa('I-11', 'Biogas Agri-Energy', '35.11', 'pmi', 41.140, 14.270, 'Nord', 'ASI'),
    impresa('I-12', 'Compostaggio Caudino', '38.21', 'micro', 40.990, 14.330, 'Sud', 'ASI'),
    impresa('I-13', 'Autofficine Riunite', '45.20', 'micro', 41.100, 14.340, 'Nord', 'ASI'),
    impresa('I-14', 'Rigenerazione Lubrix', '19.20', 'pmi', 41.170, 14.450, 'Nord', 'ASI'),
    impresa('I-15', 'Eco Plastica Campania', '38.32', 'pmi', 41.020, 14.500, 'Sud', 'ASI'),
    impresa('I-16', 'Stampaggio Partenopeo', '22.22', 'pmi', 41.000, 14.380, 'Sud', 'ASI'),
    impresa('I-17', 'Mobili Terra di Lavoro', '16.23', 'pmi', 41.120, 14.400, 'Nord', 'ASI'),
    impresa('I-18', 'Centrale di Cogenerazione Sele', '35.11', 'grande', 41.060, 14.200, 'Sud', 'ASI'),
    impresa('I-19', 'Piattaforma Ecologica Consortile', '38.11', 'grande', 41.055, 14.345, 'Centrale', 'APEA'),
  ],
  flussi: [
    // Scarti tessili → imballaggi (match ideale, a pochi km)
    flusso('F-01', 'I-01', 'output', 'scarto_tessile', 'Cascami di filatura e ritagli di tessuto', 420, 2, 'continuo', 180, 'sottoprodotto'),
    flusso('F-02', 'I-02', 'input', 'fibre_imballaggi', 'Fibre tessili rigenerate per imballaggi', 380, 2, 'continuo', 260),
    // Stesso flusso, ma a 130 km: il match fallisce per distanza
    flusso('F-03', 'I-03', 'output', 'scarto_tessile', 'Scarti di filatura, lotti variabili', 300, 2, 'periodico', 150, 'residuo', { usoCerto: 'dubbio' }),
    // Calore di processo → riscaldamento (energia)
    flusso('F-04', 'I-04', 'output', 'calore_processo', 'Calore recuperabile dai forni di fusione', 4200, 3, 'continuo', 0, 'residuo'),
    flusso('F-05', 'I-05', 'input', 'calore_processo', 'Calore per il riscaldamento delle serre', 1800, 1, 'continuo', 75),
    flusso('F-06', 'I-06', 'input', 'calore_processo', 'Calore per forni e cottura', 600, 1, 'continuo', 80),
    // Acque reflue trattate → riuso industriale (acqua)
    flusso('F-07', 'I-07', 'output', 'acque_trattate', 'Acque depurate affinate', 180000, 2, 'continuo', 0.6, 'residuo'),
    flusso('F-08', 'I-08', 'input', 'acqua_industriale', 'Acqua per i bagni di tintura', 90000, 2, 'continuo', 1.2),
    flusso('F-09', 'I-09', 'input', 'acqua_industriale', 'Acqua di processo per la carta', 60000, 2, 'continuo', 0.95),
    // Scarti agroalimentari → compostaggio o biogas
    flusso('F-10', 'I-10', 'output', 'scarti_agroalimentari', 'Scarti di lavorazione del pomodoro', 1200, 1, 'periodico', 95, 'sottoprodotto'),
    flusso('F-11', 'I-11', 'input', 'biomasse_compost_biogas', 'Biomasse per digestione anaerobica', 3000, 1, 'continuo', 40),
    flusso('F-12', 'I-12', 'input', 'biomasse_compost_biogas', 'Matrice organica per compost', 900, 1, 'periodico', 30),
    // Oli usati → rigenerazione (serve End of Waste caso per caso)
    flusso('F-13', 'I-13', 'output', 'oli_usati', 'Oli motore esausti da manutenzione', 65, 2, 'periodico', 120, 'rifiuto', { parteProcesso: 'no', usoDiretto: 'no' }),
    flusso('F-14', 'I-14', 'input', 'oli_usati', 'Oli usati da rigenerare', 500, 2, 'continuo', 40),
    // Granulo di PET: End of Waste, con un requisito incerto e qualità insufficiente per l'uso previsto
    flusso('F-15', 'I-15', 'output', 'granulo_pet', 'Granulo di PET da raccolta selettiva', 800, 2, 'continuo', 50, 'rifiuto', { parteProcesso: 'no', usoDiretto: 'no', usoLegale: 'dubbio', specifiche: 'dubbio' }),
    flusso('F-16', 'I-16', 'input', 'granulo_pet', 'Granulo PET per stampaggio tecnico', 700, 3, 'continuo', 480),
    // Scarti di legno → cogenerazione
    flusso('F-17', 'I-17', 'output', 'scarti_legno', 'Trucioli e segati di legno', 400, 1, 'periodico', 60, 'residuo'),
    flusso('F-18', 'I-18', 'input', 'biomasse_legnose', 'Cippato per la cogenerazione', 1500, 1, 'continuo', 90),
    // Servizio condiviso: stoccaggio in piattaforma consortile
    flusso('F-19', 'I-19', 'output', 'stoccaggio_condiviso', 'Capacità di stoccaggio e raccolta condivisa', 1200, 2, 'continuo', 0, 'residuo'),
    flusso('F-20', 'I-13', 'input', 'stoccaggio_condiviso', 'Stoccaggio di oli e batterie esauste', 65, 1, 'periodico', 35),
    // Fanghi di tintoria: rifiuto, non utilizzabile. Il match con il compostaggio viene bloccato dalla normativa
    flusso('F-21', 'I-08', 'output', 'fanghi_tintoria', 'Fanghi di depurazione dei bagni', 150, 1, 'periodico', 210, 'rifiuto', {
      parteProcesso: 'si', usoCerto: 'dubbio', usoDiretto: 'no', usoLegale: 'no',
      usoComune: 'no', mercato: 'dubbio', specifiche: 'no', impatti: 'dubbio',
    }),
  ],
};
