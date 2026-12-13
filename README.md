# Registro della simbiosi · simulatore SYMBIOSIS e HUB4AIT

Simulatore dimostrativo, in italiano, di simbiosi industriale. Imita le logiche delle piattaforme ENEA **SYMBIOSIS** (livello impresa) e **HUB4AIT** (livello area industriale) e produce un **match** tra imprese, con una spiegazione in prosa del perché il match regge o no.

È il supporto del **caso studio del Capitolo 4** della tesi di Gaia Gargiulo, "Simbiosi industriale" (magistrale in Ingegneria Gestionale). Il Capitolo 4 non era disponibile quando il simulatore è stato scritto: vedi la sezione *Limiti*.

> **Dati fittizi.** Area, imprese, flussi e quantità sono inventati. Il simulatore non ha valore prescrittivo né legale.

---

## Avvio

Il progetto è una web app statica (HTML, CSS, JavaScript con moduli ES). Non ha backend e non ha build step.

```bash
cd SimulatoreGaia
python3 -m http.server 8000     # oppure: npm start
```

Poi apri <http://localhost:8000>.

**Nota:** aprire `index.html` con un doppio clic non funziona in Chrome o Safari, perché i moduli ES sono bloccati sul protocollo `file://`. Serve il server locale, come sopra.

La mappa usa **Leaflet** da CDN e le tile di **OpenStreetMap**: serve la connessione. Senza connessione l'app funziona, ma la mappa mostra un avviso.

### Test

```bash
npm test          # oppure: node --test
```

I test coprono i moduli puri (`normativa`, `matching`, `stime`): coppia compatibile, incompatibile, troppo distante, flusso che richiede End of Waste, flusso che resta rifiuto, effetto dei pesi, effetto del moltiplicatore delle barriere, modello batch, convenienza negativa.

---

## Dataset delle imprese reali (predefinito)

`data/imprese-reali.js` segue il PDF *Database prova 2*: 6 imprese (7 siti, perché SRI Sorting ha due impianti) in tre agglomerati ASI della Campania aderenti a HUB4AIT (Aversa Nord, Cava de' Tirreni, Battipaglia) e 6 collegamenti:

| Cedente | Ricevente | Risorsa |
|---|---|---|
| SRI Recycling | Aristea | scaglie di rPET (20.000 t/anno) |
| Aristea | Nappi Sud | rifiuti plastici EER 07 02 13 (117 t) e imballaggi EER 15 01 02 (130 t) |
| Nappi Sud | SRI Recycling | contenitori in PET post-consumo (EER 19 12 04) |
| SRI Sorting (CSM) | Jcoplastic | HDPE in balle |
| Di Mauro | SRI Sorting (CSM) | imballaggi in plastica (EER 15 01 02) |
| Di Mauro | SRI Sorting (piattaforma macero) | imballaggi in carta e cartone (EER 15 01 01) |

- **Dal PDF:** imprese, agglomerati, risorse, codici EER, quantità e capacità dove indicate.
- **Indicative:** le coordinate, prese dall'agglomerato e non dall'indirizzo.
- **Stimate:** dimensioni d'impresa e ATECO.
- **Ipotesi:** le quantità che il PDF non riporta (PET di Nappi Sud, HDPE di SRI Sorting, quote integrabili di Aristea e Jcoplastic, ripartizione carta/plastica di Di Mauro) e i costi in €/t. Ogni flusso ha un campo `nota` che dice da dove viene il dato.
- **Assunzioni di lavoro:** tutti i flussi sono utilizzabili direttamente, senza trattamenti intermedi, e rispettano i criteri End of Waste (stato dichiarato *End of Waste*, esito *End of Waste rispettato*). Per i riceventi la quantità in ingresso è la quota di materia prima seconda che integrano accanto alla vergine, non il fabbisogno da coprire.

Nel modello (per entrambi i dataset) il criterio *quantità* misura quanta parte del flusso offerto il ricevente riesce a integrare, non quanto del suo fabbisogno viene coperto.

Dal pannello, *Carica in SYMBIOSIS*, si passa da questo dataset al caso fittizio e viceversa. I test usano ancora il caso fittizio.

## Area scelta (caso fittizio)

**Area industriale «Volturno Sud» (fittizia)**, in un comune immaginario della provincia di Caserta, in Campania. La scelta cade sulla Campania tra le tre regioni ammesse (Campania, Puglia, Sicilia). Coordinate indicative in pianura tra Caserta e Nola.

Le 19 imprese hanno nomi **inventati** (es. *Tessitura Ruggiero & Figli*, *Imballaggi Vesuvio Srl*). Prima di citarle nella tesi conviene verificare che nessun nome coincida con un'azienda reale.

Il dataset copre le filiere richieste:

| Filiera | Imprese | Esito tipico |
|---|---|---|
| Scarti tessili → imballaggi | I-01 → I-02 | Sottoprodotto, realizzabile |
| Calore di processo → riscaldamento | I-04 → I-05, I-06 | Verifica specifica (energia) |
| Acque reflue trattate → riuso | I-07 → I-08, I-09 | Verifica specifica (acqua) |
| Scarti agroalimentari → compostaggio/biogas | I-10 → I-11, I-12 | Sottoprodotto, realizzabile |
| Oli usati → rigenerazione | I-13 → I-14 | End of Waste caso per caso |
| Granulo PET (End of Waste) | I-15 → I-16 | End of Waste, qualità insufficiente |
| Servizio condiviso (stoccaggio) | I-19 → I-13 | Verifica specifica |
| Coppia **incompatibile** | I-04 → I-08 (calore → acqua) | Scartata per categoria |
| Coppia **troppo distante** | I-03 → I-02 (Puglia, ~130 km) | Scartata per distanza |
| Flusso che **resta rifiuto** | I-08 → I-11/I-12 (fanghi) | Bloccato dalla normativa |

Tutto è modificabile dall'interfaccia (Fase II): imprese, flussi, anagrafica dell'area in HUB4AIT. Il campione originale sta in `data/imprese.js`.

---

## Come si usa

### Vista SYMBIOSIS (livello impresa)

Percorso guidato in quattro fasi della metodologia ENEA, con indicatore di avanzamento:

1. **Analisi del territorio.** Mappa con le imprese, filtri per tipo di flusso e zona, registro imprese.
2. **Workshop.** Anagrafica e flussi (in uscita e in entrata). Ogni flusso ha categoria, quantità, qualità L1-L3, continuità, costo e requisiti normativi dichiarati.
3. **Fattibilità.** Per ogni match, tre analisi separate: tecnica, normativa, economica. Le coppie scartate hanno il motivo.
4. **Scheda e manuale.** Scheda in prosa del match: processo, cosa pesa sul punteggio, vantaggi (economici, ambientali, sociali), barriere, rischi, criticità del Cap. 2, passi successivi e soggetti da coinvolgere.

Il punteggio (0-100) è la media pesata di cinque criteri: compatibilità del flusso, distanza e logistica, quantità e continuità, qualificazione normativa, convenienza economica. Poi le barriere riducono il punteggio, e i fattori abilitanti lo modulano. Ogni passaggio è spiegato nella scheda del match.

### Vista HUB4AIT (livello area)

Scheda dell'area, flussi aggregati per categoria (grafici SVG, raggruppati per unità di misura), mappa delle sinergie possibili, infrastrutture presenti o mancanti, quota di flussi chiusi nell'area.

**HUB4AIT e SYMBIOSIS non sono interconnessi.** Hanno due copie separate del registro. Il passaggio dei dati è un'azione manuale esplicita, con conferma: *Copia i dati dell'area in SYMBIOSIS* e *Copia i dati di SYMBIOSIS in HUB4AIT*.

### Scenari, Report, Limiti

- **Scenari.** Quattro preset ispirati ai casi della tesi (Kalundborg, TEDA, Brescia oli usati, Santa Croce sull'Arno). Si confrontano due scenari sugli stessi dati. Non sono riproduzioni.
- **Report.** Riepilogo del caso studio, esportabile come pagina stampabile (`Stampa o salva in PDF`, stili `@media print`).
- **Limiti e ipotesi.** Pagina di metodo, da citare nella sezione dei limiti del Cap. 4.

### Pannello parametri

Sempre visibile a sinistra. Ogni parametro ha un tooltip che rimanda al capitolo della tesi.

- **P.1 Pesi** dei cinque criteri (default 25/20/20/15/20).
- **P.2 Fattori abilitanti**: fiducia, dati, incentivi, intermediario, certezza normativa.
- **P.3 Barriere**: investimento, tecnologica, amministrativa, normativa (peso 1,5×). Le barriere alte si rafforzano a coppie.
- **P.4 Territorio**: ASI, distretto, APEA. Ciascuna parte da fattori abilitanti diversi.
- **P.5 Modello di rete e logistica**: continuo o batch, distanza massima, costo logistico per t·km.

Dati e impostazioni si salvano in `localStorage`. Export e import in JSON sono nel pannello.

Link diretti: `#simbiosi/1` … `#simbiosi/4`, `#hub`, `#scenari`, `#report`, `#limiti`.

---

## Mappa tra funzioni dell'app e capitoli della tesi

| Capitolo | Concetto | Dove nell'app |
|---|---|---|
| Cap. 1 | Economia circolare, simbiosi industriale in tre forme | Tipi di flusso: materiale, energia, acqua, servizio (`data/tassonomia.js`) |
| Cap. 1 | Prossimità geografica decisiva | Criterio *Distanza e logistica*; limite `distanzaMax` (`js/matching.js`) |
| Cap. 1 | Configurazioni territoriali ASI, distretto, APEA | Pannello P.4; `EFFETTI_CONFIGURAZIONE` in `js/matching.js` |
| Cap. 1 | Modello continuo e batch | Pannello P.5; effetti in `barriereEffettive`, `FATTORE_PRECARIETA_BATCH`, `DISTANZA_SCALA_BATCH` |
| Cap. 1 | Casi internazionali e italiani | Scenari (`data/scenari.js`) |
| Cap. 1 | APEA e disaccoppiamento | Nota di area in HUB4AIT |
| Cap. 2 | Fattori abilitanti | Pannello P.2; `fattoriEffettivi` |
| Cap. 2 | Barriere e loro rafforzamento | Pannello P.3; `effettoBarriere` (moltiplicatore per coppie di barriere alte) |
| Cap. 2 | Sottoprodotto (art. 184-bis) e End of Waste (art. 184-ter) | `js/normativa.js`; checklist nella fase III e nel dialogo dei flussi |
| Cap. 2 | Residuo ≠ sottoprodotto | Stato dichiarato del flusso; messaggio di discordanza in `valutaQualificazione` |
| Cap. 2 | Criticità normative (terzi, PMI, variabilità, SNPA 2022) | Sezione *Criticità* della scheda (fase IV) |
| Cap. 2 | Vantaggi economici, ambientali, sociali | `js/stime.js` e sezione *Vantaggi* della scheda |
| Cap. 3 | SYMBIOSIS: quattro fasi ENEA, match preliminare | Vista SYMBIOSIS, stepper I-IV; avviso su ogni match |
| Cap. 3 | HUB4AIT: aree industriali, eco-parchi | Vista HUB4AIT |
| Cap. 3 | SYMBIOSIS e HUB4AIT complementari ma non interconnessi | Banner in HUB4AIT; copie manuali dei dati |
| Cap. 3 | Soggetti: impresa cedente, ricevente, gestore, ente locale, ENEA/università | Tabella *Soggetti da coinvolgere* (fase IV) |

---

## Da verificare prima di citare nella tesi

1. **Testo degli artt. 184-bis e 184-ter D.Lgs. 152/2006.** Le quattro condizioni del sottoprodotto e dell'End of Waste in `js/normativa.js` e nelle etichette dell'interfaccia sono **sintesi scritte per il simulatore**. Vanno confrontate con il testo di legge vigente.
2. **Art. 6 della Direttiva 2008/98/CE.** L'abstract riporta "scopi scientifici". La formulazione corretta è **"scopi specifici"**, ed è quella usata nel simulatore.
3. **Coefficienti economici e ambientali** in `data/coefficienti.js`: costo del trasporto per t·km, costo delle tubazioni, quota di risparmio di chi riceve, costi della procedura End of Waste e degli adempimenti, tempi di avvio, tCO₂ per unità. Sono **ipotesi dimostrative**, marcate come "da validare" in codice e nell'interfaccia.
4. **Pesi di default e soglie** (realizzabile ≥ 60, da approfondire ≥ 50, moltiplicatore barriere, effetti della configurazione territoriale). Sono scelte del modello, non misure. Vanno dichiarate come tali nella tesi.
5. **Scenari** (Kalundborg, TEDA, Brescia, Santa Croce). Sono impostazioni ispirate ai casi del Cap. 1, non riproduzioni.

---

## Struttura del progetto

```
index.html              pagina unica
css/style.css           stile (carta tecnica, stampa inclusa)
js/app.js               interfaccia: viste, stato, eventi (nessun calcolo)
js/matching.js          motore di matching (funzioni pure)
js/normativa.js         motore normativo, Cap. 2 (funzioni pure)
js/stime.js             stime economiche e ambientali (funzioni pure)
js/narrativa.js         schede in prosa per ogni match
js/store.js             persistenza e validazione dei dati
data/imprese.js         dataset di esempio (area fittizia)
data/tassonomia.js      categorie, tipi, unità, regole di compatibilità
data/coefficienti.js    coefficienti del modello (da validare)
data/scenari.js         preset di confronto
tests/*.test.js         test con node --test
```

## Limiti tecnici noti

- Nessun backend: i dati stanno nel browser (`localStorage`). Cambiare browser o computer significa esportare e importare il JSON.
- Leaflet e OpenStreetMap richiedono connessione.
- Testato con Chrome in modalità headless per il caricamento delle viste. Il resto dell'interazione va verificato a mano nel browser.
- Il Capitolo 4 della tesi non era disponibile: caso studio, metodologia e risultati sono costruiti sull'abstract dei Capitoli 1-3 e sui dati fittizi.
