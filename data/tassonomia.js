// Tassonomia dei flussi e regole di compatibilità.
// Ogni categoria ha un tipo (le forme di simbiosi del Cap. 1: materiale, energia, acqua, servizio/infrastruttura condivisa)
// e un'unità di misura. Le categorie sono a scopo dimostrativo: non sono codici EER né classificazioni ufficiali.

export const CATEGORIE = {
  scarto_tessile: { label: 'scarto tessile', tipo: 'materiale', unita: 't' },
  fibre_imballaggi: { label: 'fibre per imballaggi', tipo: 'materiale', unita: 't' },
  calore_processo: { label: 'calore di processo', tipo: 'energia', unita: 'MWh' },
  acque_trattate: { label: 'acque reflue trattate', tipo: 'acqua', unita: 'm³' },
  acqua_industriale: { label: 'acqua industriale', tipo: 'acqua', unita: 'm³' },
  scarti_agroalimentari: { label: 'scarti agroalimentari', tipo: 'materiale', unita: 't' },
  biomasse_compost_biogas: { label: 'biomasse per compostaggio o biogas', tipo: 'materiale', unita: 't' },
  fanghi_tintoria: { label: 'fanghi di tintoria', tipo: 'materiale', unita: 't' },
  oli_usati: { label: 'oli usati', tipo: 'materiale', unita: 't' },
  granulo_pet: { label: 'granulo di PET', tipo: 'materiale', unita: 't' },
  scarti_legno: { label: 'scarti di legno', tipo: 'materiale', unita: 't' },
  biomasse_legnose: { label: 'biomassa legnosa (cippato)', tipo: 'materiale', unita: 't' },
  stoccaggio_condiviso: { label: 'stoccaggio condiviso', tipo: 'servizio', unita: 't' },
  // Categorie del dataset delle imprese reali («Database prova 2»). Dove c'è, il codice EER viene dal PDF.
  rpet_scaglie: { label: 'scaglie di rPET', tipo: 'materiale', unita: 't' },
  pet_post_consumo: { label: 'contenitori in PET post-consumo (EER 19 12 04)', tipo: 'materiale', unita: 't' },
  hdpe_balle: { label: 'HDPE in balle', tipo: 'materiale', unita: 't' },
  rifiuti_plastici_produzione: { label: 'rifiuti plastici di produzione (EER 07 02 13)', tipo: 'materiale', unita: 't' },
  imballaggi_plastica: { label: 'imballaggi in plastica (EER 15 01 02)', tipo: 'materiale', unita: 't' },
  imballaggi_carta: { label: 'imballaggi in carta e cartone (EER 15 01 01)', tipo: 'materiale', unita: 't' },
};

// COMPATIBILITA[categoria richiesta in ingresso][categoria offerta in uscita] = grado di affinità (0-1).
// Una coppia non presente nella tabella è incompatibile.
export const COMPATIBILITA = {
  fibre_imballaggi: { scarto_tessile: 0.85 },
  calore_processo: { calore_processo: 1 },
  acqua_industriale: { acque_trattate: 0.9 },
  biomasse_compost_biogas: { scarti_agroalimentari: 0.9, fanghi_tintoria: 0.5 },
  biomasse_legnose: { scarti_legno: 0.9 },
  oli_usati: { oli_usati: 1 },
  granulo_pet: { granulo_pet: 1 },
  stoccaggio_condiviso: { stoccaggio_condiviso: 1 },
  // Dataset reale: ogni ricevente accetta la stessa risorsa (stesso codice EER) indicata nel PDF.
  rpet_scaglie: { rpet_scaglie: 1 },
  pet_post_consumo: { pet_post_consumo: 1 },
  hdpe_balle: { hdpe_balle: 1 },
  rifiuti_plastici_produzione: { rifiuti_plastici_produzione: 1 },
  imballaggi_plastica: { imballaggi_plastica: 1 },
  imballaggi_carta: { imballaggi_carta: 1 },
};

export const TIPI = {
  materiale: 'Materiale / sottoprodotto',
  energia: 'Energia',
  acqua: 'Acqua',
  servizio: 'Servizio / infrastruttura condivisa',
};

// Fattore di continuità: il più debole dei due estremi del match vince.
export const CONTINUITA = { continuo: 1, periodico: 0.8, occasionale: 0.5 };
export const ETICHETTE_CONTINUITA = { continuo: 'continuo', periodico: 'periodico', occasionale: 'occasionale' };

export const DIMENSIONI = { micro: 'Micro', pmi: 'PMI', grande: 'Grande' };

export const CONFIGURAZIONI = {
  ASI: 'Agglomerato ASI',
  distretto: 'Distretto industriale',
  APEA: 'APEA / parco eco-industriale',
};

export const STATI_FLUSSO = {
  residuo: 'Residuo',
  sottoprodotto: 'Sottoprodotto candidato',
  rifiuto: 'Rifiuto',
  end_of_waste: 'End of Waste (criteri rispettati)',
};

// Divisioni ATECO 2007 (solo le due cifre) usate per il riepilogo settoriale dell'area.
export const DIVISIONI_ATECO = {
  '01': 'Agricoltura',
  '10': 'Industrie alimentari',
  '13': 'Industrie tessili',
  '16': 'Industria del legno',
  '17': 'Carta e cartone',
  '19': 'Raffinazione',
  '20': 'Prodotti chimici',
  '22': 'Gomma e materie plastiche',
  '23': 'Minerali non metalliferi',
  '24': 'Metallurgia',
  '25': 'Prodotti in metallo',
  '35': 'Energia e gas',
  '37': 'Depurazione acque',
  '38': 'Rifiuti e recupero',
  '45': 'Autoriparazione',
};

export const tipoDi = (flusso) => CATEGORIE[flusso.categoria]?.tipo ?? 'materiale';
export const unitaDi = (flusso) => CATEGORIE[flusso.categoria]?.unita ?? 't';
export const etichettaCategoria = (categoria) => CATEGORIE[categoria]?.label ?? categoria;
