// Scenari di confronto. Sono ISPIRATI ai casi della tesi (Cap. 1): non ne sono una riproduzione.
// Ogni scenario imposta soltanto i parametri del simulatore; il dataset resta lo stesso.

export const SCENARI = [
  {
    id: 'kalundborg',
    nome: 'Kalundborg',
    ispirazione: 'Bottom-up spontaneo, partnership pubblico-privato',
    descrizione: 'Scambi nati dalle imprese, poi formalizzati con un’associazione pubblico-privata. Fiducia alta, incentivi moderati, intermediario forte.',
    parametri: {
      configurazione: 'APEA',
      modello: 'batch',
      distanzaMax: 40,
      abilitanti: { fiducia: 0.8, dati: 0.6, incentivi: 0.5, intermediario: 0.7, certezza: 0.7 },
      barriere: { investimento: 0.3, tecnologica: 0.3, amministrativa: 0.3, normativa: 0.3 },
    },
  },
  {
    id: 'teda',
    nome: 'TEDA',
    ispirazione: 'Top-down, pianificazione pubblica, infrastrutture condivise',
    descrizione: 'Parco pianificato dalle istituzioni, con infrastrutture comuni (acqua, vapore) e scambi diretti. Investimenti iniziali alti, modello stabile.',
    parametri: {
      configurazione: 'APEA',
      modello: 'continuo',
      distanzaMax: 30,
      abilitanti: { fiducia: 0.5, dati: 0.7, incentivi: 0.8, intermediario: 0.8, certezza: 0.8 },
      barriere: { investimento: 0.7, tecnologica: 0.4, amministrativa: 0.4, normativa: 0.3 },
    },
  },
  {
    id: 'brescia-oli',
    nome: 'Brescia · oli usati',
    ispirazione: 'Filiera di raccolta e rigenerazione degli oli usati',
    descrizione: 'Filiera di raccolta e rigenerazione in un distretto. La normativa e gli adempimenti pesano più dell’investimento.',
    parametri: {
      configurazione: 'distretto',
      modello: 'batch',
      distanzaMax: 80,
      abilitanti: { fiducia: 0.6, dati: 0.6, incentivi: 0.7, intermediario: 0.8, certezza: 0.4 },
      barriere: { investimento: 0.4, tecnologica: 0.3, amministrativa: 0.6, normativa: 0.6 },
    },
  },
  {
    id: 'santa-croce',
    nome: 'Santa Croce sull’Arno',
    ispirazione: 'Depuratore consortile nel distretto',
    descrizione: 'Infrastruttura consortile condivisa in un distretto. Forte interdipendenza, investimento congiunto pesante, vicinanza richiesta.',
    parametri: {
      configurazione: 'distretto',
      modello: 'continuo',
      distanzaMax: 25,
      abilitanti: { fiducia: 0.7, dati: 0.5, incentivi: 0.6, intermediario: 0.8, certezza: 0.5 },
      barriere: { investimento: 0.8, tecnologica: 0.5, amministrativa: 0.4, normativa: 0.5 },
    },
  },
];
