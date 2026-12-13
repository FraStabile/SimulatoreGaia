// Parametri del modello.
// TUTTI I VALORI SONO IPOTESI DIMOSTRATIVE da validare prima di qualsiasi uso nella tesi.
// Nessuno di essi è una misura, una fonte ufficiale o un dato di mercato.

export const PARAMETRI_ECONOMICI = {
  // €/(t·km): trasporto su gomma di materiali e servizi (ipotesi).
  costoTrasportoPerTkm: 0.12,
  // Tariffe per flussi a rete (ipotesi). Acqua: €/(m³·km). Energia: €/(MWh·km).
  costoTubazionePerUnitaKm: { acqua: 0.01, energia: 0.005 },
  // Quota del prezzo d'acquisto che chi riceve risparmia usando il flusso al posto della materia vergine (ipotesi).
  quotaRisparmioRicevente: 0.6,
  // Costo una tantum della procedura di End of Waste caso per caso, in € (ipotesi).
  costoIstruttoriaEoW: 10000,
  // Costo annuo degli adempimenti completi per un flusso che resta rifiuto, in € (ipotesi).
  costoAdempimentiRifiuto: 15000,
  // Mesi di partenza per l'avvio, per esito normativo (stima indicativa).
  // End of Waste rispettato: nessuna procedura da avviare, stessi tempi del sottoprodotto (scelta del modello).
  tempiBaseMesi: { sottoprodotto: 3, end_of_waste_rispettato: 3, verifica_specifica: 4, end_of_waste: 9, rifiuto: 12 },
};

// Coefficienti ambientali: tCO₂ evitate per unità del flusso (t o MWh).
// Per l'acqua la CO₂ è trascurabile: il modello conta i m³ risparmiati.
export const COEFFICIENTI_AMBIENTALI = {
  fonte: 'da validare',
  co2PerUnita: {
    scarto_tessile: 1.2,
    calore_processo: 0.2,
    scarti_agroalimentari: 0.4,
    biomasse_compost_biogas: 0.4,
    fanghi_tintoria: 0.1,
    oli_usati: 1.5,
    granulo_pet: 1.8,
    scarti_legno: 0.6,
    biomasse_legnose: 0.6,
    // Categorie del dataset reale (stesse avvertenze: ipotesi da validare).
    rpet_scaglie: 1.8,
    pet_post_consumo: 1.5,
    hdpe_balle: 1.5,
    rifiuti_plastici_produzione: 1.5,
    imballaggi_plastica: 1.5,
    imballaggi_carta: 0.9,
  },
};

// Addetti stimati per dimensione d'impresa, usati solo nella scheda dell'area HUB4AIT (ipotesi).
export const ADDETTI_PER_DIMENSIONE = { micro: 6, pmi: 35, grande: 180 };
