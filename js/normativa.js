// Motore normativo (Cap. 2). Funzioni pure, senza UI.
// Qualifica un flusso in uscita come sottoprodotto (art. 184-bis D.Lgs. 152/2006, art. 5 Dir. 2008/98/CE)
// oppure come End of Waste (art. 184-ter D.Lgs. 152/2006, art. 6 Dir. 2008/98/CE; criteri in DM 264/2016).
//
// ATTENZIONE: i testi delle condizioni sono SINTESI scritte per il simulatore.
// Vanno verificati sul testo di legge vigente prima di essere citati nella tesi.

import { tipoDi } from '../data/tassonomia.js';
import { PARAMETRI_ECONOMICI as P } from '../data/coefficienti.js';

export const CONDIZIONI_SOTTOPRODOTTO = [
  { id: 'parteProcesso', lettera: 'a', testo: 'Nasce da un processo produttivo di cui è parte integrante, e lo scopo primario del processo non è produrlo.' },
  { id: 'usoCerto', lettera: 'b', testo: 'È certo che sarà utilizzato, nello stesso o in un successivo processo, dal produttore o da terzi.' },
  { id: 'usoDiretto', lettera: 'c', testo: 'Può essere usato direttamente, senza trattamenti diversi dalla normale pratica industriale.' },
  { id: 'usoLegale', lettera: 'd', testo: 'Il suo utilizzo è legale e non porta impatti complessivi negativi su ambiente e salute.' },
];

export const CONDIZIONI_END_OF_WASTE = [
  { id: 'usoComune', lettera: 'a', testo: 'È comunemente utilizzato per scopi specifici.' },
  { id: 'mercato', lettera: 'b', testo: 'Esiste un mercato o una domanda per questa sostanza od oggetto.' },
  { id: 'specifiche', lettera: 'c', testo: 'Soddisfa i requisiti tecnici per gli scopi specifici e rispetta norme e standard dei prodotti.' },
  { id: 'impatti', lettera: 'd', testo: 'Il suo utilizzo non porta impatti complessivi negativi su ambiente e salute.' },
];

export const ETICHETTE_ESITO = {
  sottoprodotto: 'Sottoprodotto riconoscibile',
  end_of_waste: 'Serve End of Waste caso per caso',
  end_of_waste_rispettato: 'End of Waste rispettato',
  rifiuto: 'Resta rifiuto',
  verifica_specifica: 'Verifica specifica con l’ente competente',
};

const VALORI = ['si', 'no', 'dubbio'];
const valore = (requisiti, id) => (VALORI.includes(requisiti?.[id]) ? requisiti[id] : 'dubbio');

function discordanza(dichiarato, esito, tipo) {
  if (!dichiarato || tipo !== 'materiale') return null;
  if (dichiarato === 'sottoprodotto' && esito !== 'sottoprodotto') {
    return 'Dichiarato come sottoprodotto, ma non tutte le condizioni risultano soddisfatte.';
  }
  if (dichiarato === 'residuo' && esito === 'sottoprodotto') {
    return '«Residuo» e «sottoprodotto» non sono equivalenti: le condizioni risultano soddisfatte, ma la qualificazione va formalizzata e motivata.';
  }
  if (dichiarato === 'rifiuto' && esito === 'sottoprodotto') {
    return 'Dichiarato come rifiuto, ma le condizioni del sottoprodotto risultano soddisfatte: va verificato.';
  }
  if (dichiarato === 'end_of_waste' && esito !== 'end_of_waste_rispettato') {
    return 'Dichiarato End of Waste, ma non tutte le condizioni dell’art. 184-ter risultano soddisfatte.';
  }
  return null;
}

// Regola di esito:
// - energia e acqua: verifica specifica (il quadro dei materiali non si applica tale quale);
// - dichiarato End of Waste e tutte e quattro le condizioni dell'art. 184-ter soddisfatte:
//   End of Waste rispettato (il materiale ha cessato di essere rifiuto, nessuna procedura da avviare);
// - tutte le condizioni del sottoprodotto soddisfatte: sottoprodotto;
// - nessuna condizione End of Waste esclusa (nessun "no"): End of Waste caso per caso;
// - altrimenti: resta rifiuto.
export function valutaQualificazione(flusso) {
  const tipo = tipoDi(flusso);
  const requisiti = flusso.requisiti ?? {};
  const sottoprodotto = CONDIZIONI_SOTTOPRODOTTO.map((c) => ({ ...c, valore: valore(requisiti, c.id) }));
  const endOfWaste = CONDIZIONI_END_OF_WASTE.map((c) => ({ ...c, valore: valore(requisiti, c.id) }));

  const spSoddisfatte = sottoprodotto.every((c) => c.valore === 'si');
  const eowNonEsclusa = endOfWaste.every((c) => c.valore !== 'no');
  const eowRispettato = flusso.statoDichiarato === 'end_of_waste' && endOfWaste.every((c) => c.valore === 'si');

  let esito;
  if (tipo !== 'materiale') esito = 'verifica_specifica';
  else if (eowRispettato) esito = 'end_of_waste_rispettato';
  else if (spSoddisfatte) esito = 'sottoprodotto';
  else if (eowNonEsclusa) esito = 'end_of_waste';
  else esito = 'rifiuto';

  const costo = esito === 'end_of_waste'
    ? { importo: P.costoIstruttoriaEoW, periodicita: 'una tantum' }
    : esito === 'rifiuto'
      ? { importo: P.costoAdempimentiRifiuto, periodicita: 'annuo' }
      : { importo: 0, periodicita: null };

  return {
    esito,
    etichetta: ETICHETTE_ESITO[esito],
    tipo,
    sottoprodotto,
    endOfWaste,
    conteggioSottoprodotto: {
      si: sottoprodotto.filter((c) => c.valore === 'si').length,
      dubbio: sottoprodotto.filter((c) => c.valore === 'dubbio').length,
      no: sottoprodotto.filter((c) => c.valore === 'no').length,
    },
    tempiBaseMesi: P.tempiBaseMesi[esito],
    costo,
    discordanza: discordanza(flusso.statoDichiarato, esito, tipo),
  };
}
