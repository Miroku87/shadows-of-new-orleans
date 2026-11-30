// Project : shadows-of-new-orleans-frontend
//
// Author(s): Andrea Silvestri
//
// Date: 2025-02-20
//

// @ts-nocheck - Mock data, IDs should come from database
import type { Ability } from '$lib/types/ability';

export const mockAbilities: Ability[] = [
    {
        "name": "atletica",
        "type": "active",
        "races": [],
        "sub_races": [],
        "description": "Capacità di muoversi agilmente, che sia per sport o per schivare un qualsiasi attacco. Che sia per una naturale fortuna fisica, che sia per anni di addestramento, atletica permette movimenti fluidi e molto precisi.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true,
        "stats_modified": [
            "dexterity"
        ]
    },
    {
        "name": "intimidire",
        "type": "active",
        "races": [],
        "sub_races": [],
        "description": "Capacità di soverchiare l'altro, che sia con minacce o con la sola presenza. Violenza psicologica, intimidazione, capacità di far passare come vera qualsiasi minaccia pronunciata.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true,
        "stats_modified": [
            "charisma"
        ]
    },
    {
        "name": "resistenza",
        "type": "active",
        "races": [],
        "sub_races": [],
        "description": "Capacità che indica la resistenza di un corpo alle sostanze nocive. Veleni, alcol, tossine di vario genere. Il personaggio ha una resistenza a qualsiasi sostanza che alteri lo stato naturale del corpo. NB: l'abilità non permette di aumentare i punti vita. Viene utilizzata in caso di tiri di resistenza a determinate sostanze chimiche.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true,
        "stats_modified": [
            "constitution"
        ]
    },
    {
        "name": "autoritario",
        "type": "active",
        "races": [],
        "sub_races": [],
        "description": "Capacità che indica quanto una persona sia in grado di farsi valere in una discussione. Sia per abilità naturali, che per studi specifici. La persona autoritaria è in grado di far valere il suo punto di vista sopra a quello degli altri, di mostrare la sua strada come quella più corretta. Che lo sia o meno. Di norma quando un autoritario parla, gli altri lo ascoltano in silenzio.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true,
        "stats_modified": [
            "charisma"
        ]
    },
    {
        "name": "combattimento",
        "type": "active",
        "races": [],
        "sub_races": [],
        "description": "Capacità di un personaggio di iniziare una rissa, e la capacità soprattutto di terminarla in piedi. Può conoscere le tecniche di uno o più stili di combattimento, o anche solo aver imparato la rissa da strada. Con questa abilità è possibile attaccare e contrastare i tiri di attacco corpo a corpo/contundenti, in questo caso difendendosi dai colpi usando Forza invece che Destrezza, maggiorato dell'opportuno bonus.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true,
        "stats_modified": [
            "strength"
        ]
    },
    {
        "name": "armi da distanza",
        "type": "active",
        "races": [],
        "sub_races": [],
        "description": "Capacità di usare diverse armi, da fuoco o da lancio. Che siano balestre, pistole, fucili a canne mozze. Qualsiasi cosa che non prevede un contatto fisico ma che, invece, prevede la capacità di reagire agli stimoli e avere il sangue freddo per premere il grilletto. Capacità di saper prendere correttamente la mira su un qualsiasi bersaglio.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true,
        "stats_modified": [
            "stamina"
        ]
    },
    {
        "name": "kaboom!",
        "type": "active",
        "races": [],
        "sub_races": [],
        "description": "Capacità di maneggiare gli esplosivi. Che sia per lavoro, che sia per passione personale (un po' di kaboom piace a tutti del resto), dai fuochi d'artificio più grandi delle fontanelle da strada o dagli abbattimenti di megapalazzi in centro, serve a capire e calcolare le distanze per evitare incidenti. O forse, al contrario, per provocare il numero maggiore di vittime.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true,
        "stats_modified": [
            "intelligence"
        ]
    },
    {
        "name": "armi da mischia",
        "type": "active",
        "races": [],
        "sub_races": [],
        "description": "Capacità di usare diverse armi, sia bianche che di sfondamento. Si intendono quelle armi che si usano durante una mischia, dove ci vuole sia la forza bruta, sia una buona dose di tattica. Può essere un'abilità nata dallo studio delle arti marziali come il Silat, oppure la scherma. Anche dalla capacità di prendere una spranga per strada e usarla al meglio. L'abilità può essere usata sia con forza che con destrezza come caratteristiche base, a seconda della tipologia di attacco che viene portata avanti (e delle armi usate).",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true,
        "stats_modified": [
            "strength",
            "dexterity"
        ]
    },
    {
        "name": "infiltrarsi",
        "type": "active",
        "races": [],
        "sub_races": [],
        "description": "Capacità di passare inosservato, di poter seguire qualcuno senza essere notato. Una somma di furtività, attenzione ai dettagli e capacità tecniche per riuscire a muoversi fra appostamenti e fughe, o anche per iniziare un combattimento senza essere visto.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true,
        "stats_modified": [
            "dexterity"
        ]
    },
    {
        "name": "handyman",
        "type": "active",
        "races": [],
        "sub_races": [],
        "description": "Capacità di creare con le proprie mani. Che sia un'opera d'arte, o capacità meccaniche, rimangono tutte in questa categoria. Anche falsificare quadri o documenti rientra in quest'arte. Saper scassinare porte o essere un abile topo d'appartamento.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true,
        "stats_modified": [
            "dexterity"
        ]
    },
    {
        "name": "hacking",
        "type": "active",
        "races": [],
        "sub_races": [],
        "description": "Capacità di aggirare sistemi di sicurezza informatici tramite l'analisi dei punti deboli ed esecuzione di programmi di sfondamento. Si riferisce alle capacità di una persona di risolvere le sfide che gli si parano davanti nell'ottenere ciò che vuole da sistemi informatici di terzi.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true,
        "stats_modified": [
            "intelligence"
        ]
    },
    {
        "name": "investigare",
        "type": "active",
        "races": [],
        "sub_races": [],
        "description": "Capacità di notare i dettagli e di metterli insieme con logica per arrivare a deduzioni. Serve inoltre per capire emozioni e stati d'animo delle persone, andando a comprendere i piccoli movimenti e le microespressioni facciali.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true,
        "stats_modified": [
            "intelligence"
        ]
    },
    {
        "name": "nervi saldi",
        "type": "active",
        "races": [],
        "sub_races": [],
        "description": "Capacità di una persona a mantenere il proprio sangue freddo in situazioni di forte stress, soprattutto durante quelle vicende sovrannaturali che potrebbero scuotere gli animi più sensibili. In caso si subisca un attacco durante il lancio di un'abilità anche subendo danni non si perde la concentrazione se si supera la CD.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true,
        "stats_modified": [
            "stamina"
        ]
    },
    {
        "name": "piccolo chimico",
        "type": "active",
        "races": [],
        "sub_races": [],
        "description": "Capacità di creare farmaci, veleni e droghe (tutti rigorosamente non magici) a proprio piacimento. Che siano informazioni che hai reperito dalla strada o a seguito di una qualche laurea, il personaggio è perfettamente in grado di usare le sue abilità per usare un laboratorio e ottenere sostanze da rivendere a proprio piacimento. NB: per i Gifted, questa abilità non dà nessun incremento nella preparazione di pozioni.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true,
        "stats_modified": [
            "intelligence"
        ]
    },
    {
        "name": "sesto senso",
        "type": "active",
        "races": [],
        "sub_races": [],
        "description": "Capacità di \"leggere la stanza\". Si riescono a riconoscere i piccoli segnali di qualcuno che sta mentendo, o si percepisce che qualcosa è fuori posto durante un sopralluogo. Con questa abilità il personaggio può acquisire informazioni aggiuntive grazie alla propria attenzione ai dettagli, che nell'insieme viene chiamato quel sesto senso che ti aiuta a cavartela nelle più disparate situazioni.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true,
        "stats_modified": [
            "intelligence"
        ]
    },
    {
        "name": "lei non sa chi sono io",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Il personaggio in possesso di questa abilità è sotto l'ala protettiva di qualcuno di influente. Può chiedere il suo intervento per toglierlo dai guai o dare supporto in base al livello e al tipo di figura scelta in fase di acquisto. tanto più alto è il livello dell'abilità tanto maggiore sarà l'area di influenza della conoscenza. Inoltre quando viene acquistata deve essere chiaramente giustificato il motivo di questo legame. Nota bene: In caso di atti troppo scellerati che danneggiano la reputazione di questa figura potrebbero esserci spiacevoli conseguenze a discrezione del master. Base: Indicare il quartiere di New Orleans dove la persona è  influente. Medio: In tutta New Orleans, il suo nome è conosciuto e rispettato. Esperto: sei il cugino di Taylor Swift. Scegli uno stato in cui l'influenza è maggiore ma i suoi contatti e la sua capacità di intervenire per trovare una 'soluzione' arrivano in tutto il mondo.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true
    },
    {
        "name": "lingue straniere",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "In base al livello acquistato sarà possibile conoscere una o più lingue straniere. Si fa presente che l'inglese è la lingua base conosciuta e parlata da tutti. Non deve però essere la madrelingua, ma in quel caso sarà necessario indicare qual è la lingua madre e acquistare almeno il primo livello di questa abilità. Di seguito vengono specificati i quantitativi di lingue straniere possibili per i diversi livelli di abilità (da tenere in conto nella stesura del BG): Base: +1 lingua diversa dal madrelingua. Medio: +2 lingue diverse dal madrelingua. Esperto: …anche il klingon vale (max 5 oltre alla madrelingua, dai).",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true
    },
    {
        "name": "medicina",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Che tu abbia seguito i corsi di primo soccorso al lavoro, che tu sia un luminare della neurochirurgia questa è la tua abilità. Chiunque sappia come funzioni il corpo umano e abbia la capacità di curare un paziente ferito o infetto. Di seguito si specificano meglio le specialità ai diversi livelli dell'abilità (da tenere in conto nella stesura del BG): Base: primo soccorso. Medio: medico/infermiere/specialista. Esperto: dr House. Luminare del tuo campo, riesci a capire cos'ha una persona solo guardandola negli occhi.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true
    },
    {
        "name": "patrimonio",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Capacità che indica il livello di benessere di una persona. Il patrimonio accumulato attraverso attività legali e illegali. Legali: Proprietà terriere, conti in banca, attività, start-up, eredità, fondi fiduciari etc. Illegali: Attività di gioco d'azzardo illegale, prostituzione, spaccio di droga e chi più ne ha più ne metta. Tutte le proprietà e gli introiti considerati in questa abilità sono considerati ripuliti da aziende di riciclo di denaro sporco. Base: 1 attività di proprietà di piccole dimensioni/piccolo business illegale. Il livello di reddito diventa Benestante. Medio: 2 attività di piccole dimensioni o una grande. Rendita/eredità molto remunerativa/Il tuo commercio illegale comprende un piccolo territorio della città. Il livello di reddito diventa Facoltoso. Esperto: Né tu né le prossime tre generazioni dovrete preoccuparvi di vivere nella media borghesia. Che schifo i poveri./Pablo Escobar…devo dire altro? Il livello di reddito diventa Magnate. NMB (Nota molto bene): Maggiori indicazioni sull'uso di questa abilità sono presenti nel paragrafo \"Risorse\" della documentazione.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true
    },
    {
        "name": "voci della strada",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Capacità di una persona di conoscere l'underground di New Orleans. Le strade secondarie non hanno segreti, vicoli sicuri e quelli malfamati dove è meglio non andare. Si sa perfettamente chi sono le persone giuste a cui chiedere un favore e da chi stare lontano. Si sa perfettamente chi traffica in oggetti e sostanze illegali. Di seguito si specifica meglio le conoscenze che si hanno nei diversi livelli dell'abilità (da specificare nel BG come si è a conoscenza di queste informazioni): Base: Conosci i pesci piccoli. Sai come recuperare informazioni/sostanze di piccolo calibro. Medio: Inizi a conoscere chi conta in città. Sai come recuperare informazioni di un certo calibro. Esperto: La rete di informazioni non ha alcun segreto per te. Se Jimmy il Guercio non riesce ad andare in bagno, tu lo sai.",
        "cost": 0,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": true
    },
    {
        "name": "sterile",
        "type": "passive",
        "races": [
            "umano",
            "gifted",
            "shifter"
        ],
        "sub_races": [],
        "description": "Che tu sia  Vampiro, Umano, Shifter o Gifted, non puoi generare prole o discendenza di nessun genere. Puoi adottare, quello sì.",
        "cost": 1,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false
    },
    {
        "name": "sterile",
        "type": "passive",
        "races": [
            "vampiro"
        ],
        "sub_races": [],
        "description": "Che tu sia  Vampiro, Umano, Shifter o Gifted, non puoi generare prole o discendenza di nessun genere. Puoi adottare, quello sì.",
        "cost": 2,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false
    },
    {
        "name": "amnesia",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Chi sono? Cosa ci faccio qui? Hai perso la memoria di una porzione della tua vita a tua scelta. Non c'è limite alla fantasia, quindi a tua scelta di quanto del tuo passato e perché.",
        "cost": 1,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false
    },
    {
        "name": "claudicante",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Sei zoppino. Di base non sei proprio un ginnasta nato. Ferite di guerra, un problema durante una partita di calcetto con gli amici, ginocchia deboli. Quello che volete. Toglie -2 su destrezza in caso di azioni che comportano l'uso delle gambe.",
        "cost": 2,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false,
        "stats_modified": [
            "dexterity"
        ]
    },
    {
        "name": "sottovento",
        "type": "active",
        "races": [
            "shifter"
        ],
        "sub_races": [],
        "description": "Grazie a questa capacità riescono a controllare per tre turni il rilascio di ormoni e il battito cardiaco. Gli Shifter sono in grado quindi di rendere la loro presenza fisica molto difficile da individuare attraverso sensi come l'olfatto o l'udito. I tiri di percezione fatti per individuare lo shifter che usa questa abilità subiscono un malus di - 5.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 3,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 13
                }
            ]
        }
    },
    {
        "name": "affinità animale",
        "type": "active",
        "races": [
            "shifter"
        ],
        "sub_races": [],
        "description": "Gli Shifter sviluppano  un certo ascendente su animali affini alla loro razza. Questo ascendente rende gli animali più amichevoli; inoltre, a meno di mettere a repentaglio la propria incolumità sono inclini ad agire per proteggere o aiutare lo Shifter con piccole azioni di supporto. Le azioni devono rientrare in un massimo di 3 turni. Per far compiere delle azioni serve passare una CD su Scintilla per ogni azione richiesta alle creature.\n\nPantere > felini \nLupi e Iene > canidi (Sì, sappiamo che la iena non è un canide ma gli Ienidi a New Orleans non sono facili da trovare.)  \nNaga > rettili (Si, i draghi sono considerati rettili. In questo caso il potere li rende semplicemente amichevoli ma non inclini ad agire per proteggere o aiutare. Per le interazioni con i Draghi è sempre necessaria la presenza di un master.)",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 3,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 11
                }
            ]
        }
    },
    {
        "name": "potenza muscolare",
        "type": "active",
        "races": [
            "shifter"
        ],
        "sub_races": [],
        "description": "Gli Shifter possono incanalare la loro scintilla per potenziare la loro muscolatura così da aumentare diverse caratteristiche. Devono scegliere se rendere il loro corpo più resistente (+5 a Costituzione), oppure più agile (+5 a Destrezza) o più forte durante gli attacchi (+5 a Forza). Questo comporta un potenziamento a quella caratteristica per 3 turni. Il potenziamento muscolare comporta di poter aumentare solo una caratteristica per volta durante la giocata. Quell'unica caratteristica non può essere più potenziata, perché i muscoli utilizzati saranno già affaticati.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "stats_modified": [
            "constitution",
            "dexterity",
            "strength"
        ],
        "duration": {
            "turns": 3,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 13
                }
            ]
        }
    },
    {
        "name": "potenziamento sensoriale",
        "type": "active",
        "races": [
            "shifter"
        ],
        "sub_races": [],
        "description": "Gli Shifter possono incanalare la loro scintilla per potenziare uno dei loro sensi. I tiri di percezione fatti con quel senso acquisiranno un bonus di +5 per un massimo di tre turni. Al termine dell'abilità è possibile potenziare un altro senso.\nCon Olfatto, è possibile andare a percepire gli stati emotivi più superficiali di una persona e capire quindi il suo stato d'animo. Superando la CD 12 su Percezione è possibile capire se il soggetto analizzato ha intenzione minacciose\nCon Vista, analizzando un'altra persona è possibile cogliere i microsegnali e capire se sta mentendo o meno dopo un tiro contrastato Percezione vs Carisma.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "stats_modified": [
            "perception"
        ],
        "duration": {
            "turns": 3,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 12
                }
            ]
        }
    },
    {
        "name": "comunione naturale",
        "type": "active",
        "races": [
            "shifter"
        ],
        "sub_races": [],
        "description": "Lo Shifter è in grado di amalgamarsi con l'ambiente circostante (purchè ci sia una pianta nei paraggi il potere funziona) e di percepire gli avvenimenti accaduti in quello stesso luogo. Maggiore è l'abilità dello Shifter, più probabilità ci sono che riesca ad ampliare la percezione nel tempo (vedi Tiri di dado). La comunione naturale è un insieme di odori, di flash mentali e di spezzoni di frasi non sempre vividi e, soprattutto, chiari. Certe persone, o eventi, producono emozioni più forti che vengono assorbite dall'ambiente circostante. Questi eventi si imprimono nell'ambiente e sono più facilmente catturabili dalle percezioni dello Shifter.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 1,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 9
                }
            ]
        }
    },
    {
        "name": "terrore",
        "type": "active",
        "races": [
            "shifter"
        ],
        "sub_races": [],
        "description": "Lo Shifter è in grado di generare una sensazione di paura e terrore paralizzante nella vittima designata. Questa paura viene instillata dalla sua forte presenza in forma animale che lo rende minaccioso e pericoloso. E' possibile avere uno solo di questi effetti a giocata:\nUso ad Area: si attiva in tutta l'area di Chat in cui il pg è visibile: lo Shifter attira l'attenzione delle persone\nUso ad personam: Lo Shifter genera tutta la sua energia su una persona sola. Tutti i sensi del bersaglio saranno paralizzati e gli sarà più difficile schivare o contrattaccare. (-5 alle reazioni del bersaglio vs l'utilizzatore).",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 2,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 0
                }
            ]
        }
    },
    {
        "name": "appartenenza",
        "type": "active",
        "races": [
            "shifter"
        ],
        "sub_races": [],
        "description": "Lo Shifter è capace di generare un senso di comunità attorno a sé. Tutti gli alleati presenti in chat lo vedono come un punto di riferimento e una persona da seguire. I personaggi alleati subiscono lo status di \"Affascinato\" e un bonus di +2 nelle azioni che gli verrà chiesto di eseguire.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 2,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 11
                }
            ]
        }
    },
    {
        "name": "canto degli Avi",
        "type": "active",
        "races": [
            "shifter"
        ],
        "sub_races": [],
        "description": "Lo Shifter che possiede questa abilità è in grado di generare un suono o una melodia che, nell'arco di tre turni, induce lo stato di \"Sonno\". Durante i primi due turni il bersaglio si sentirà stordito (-2 ai tiri per colpire) e nel terzo turno cadrà vittima dello stato di \"Sonno\" che può essere spezzato da rumori forti o dall'essere toccato o attaccato.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 3,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 0
                }
            ]
        }
    },
    {
        "name": "dreaming",
        "type": "active",
        "races": [
            "vampiro"
        ],
        "sub_races": [
            "incubo"
        ],
        "description": "Potere riservato agli Incubi. L'Incubo riesce a manipolare la mente del suo avversario e creare un mondo illusorio per 3 turni di gioco vincendo un tiro contrastato Scintilla vs Tempra. Il bersaglio si ritrova quindi completamente immerso nell'illusione e la considera la sua realtà. Le azioni che compie in quel mondo illusorio si ripercuoteranno nel mondo reale. Un attacco al bersaglio non può essere schivato ma shock corporei gravi lo riportano alla realtà nel turno immediatamente successivo.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 3,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 0
                }
            ]
        }
    },
    {
        "name": "feeling",
        "type": "active",
        "races": [
            "vampiro"
        ],
        "sub_races": [
            "succube"
        ],
        "description": "Potere riservato ai Succubi. Il Succube riesce a manipolare le emozioni e le sensazioni del bersaglio, andando ad amplificarle o ridurle a proprio piacimento per 3 turni vincendo un tiro contrastato Scintilla vs Tempra. Questa abilità può comportare diversi effetti, ma come interpretare il risultato dell'intensificazione delle emozioni è a scelta del bersaglio.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 3,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 0
                }
            ]
        }
    },
    {
        "name": "potenza del sangue",
        "type": "passive",
        "races": [
            "vampiro"
        ],
        "sub_races": [],
        "description": "Questo potere permette ai vampiro più forti e capaci di immergersi nella luce solare la mattina presto o il pomeriggio molto tardi. L'orario di veglia è quindi da due ore prima del tramonto a due ore dopo l'alba.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "requirements": {
            "abilities": [
                "4 vampire abilities"
            ]
        }
    },
    {
        "name": "vampa Regale",
        "type": "active",
        "races": [
            "vampiro"
        ],
        "sub_races": [],
        "description": "il vampiro che attiva questo potere quando entra in una stanza rende la sua presenza degna di nota, un carisma percepibile, semplicemente non si può fare a meno di notarlo. E' possibile attivare uno solo di questi due effetti a giocata:\nUso ad Area: si attiva in tutta l'area di Chat in cui il pg è visibile: Il vampiro attira l'attenzione delle persone su di sé, suscita nell'immediato un certo senso di ammirazione che però non ha altri effetti particolari.\nUso ad personam: Il vampiro concentra tutto il fascino su qualcuno nello specifico che nei tre turni successivi subisce lo status \"Affascinato\".",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 11
                }
            ]
        }
    },
    {
        "name": "assoggettare",
        "type": "active",
        "races": [
            "vampiro"
        ],
        "sub_races": [],
        "description": "Il vampiro è in grado di manipolare la volontà del bersaglio con il proprio potere. Il bersaglio subisce lo status \"Dominato\" per 48h, in cui il vampiro può fare richieste che devono essere rispettate nei limiti del personaggio e dello status. Non è possibile spezzare il legame creato dal potere in alcun modo, è però possibile contenere il personaggio fino a quando questi non risulta \"disintossicato\" a scadenza del tempo.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "hours": 48,
            "type": "real_time",
            "turns": 0
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 0
                }
            ]
        }
    },
    {
        "name": "anima oscura",
        "type": "active",
        "races": [
            "vampiro"
        ],
        "sub_races": [],
        "description": "il vampiro è in grado di fondersi con le ombre per due turni, nascondendosi completamente alla vista fino a risultare invisibile agli occhi. Chiunque sia presente nella chat deve tirare un dado su Percezione (Vista/Udito) per cercare di scoprire dove sia. Il vampiro può, in questa forma, spostarsi da un'ombra all'altra sempre nella stessa chat di gioco come se si teletrasportasse. Questo comporta un primo turno di uso dell'abilità e un secondo di apparizione sempre celato dalle ombre. In questi turni non è possibile attaccare.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 3,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 13
                }
            ]
        }
    },
    {
        "name": "bond",
        "type": "active",
        "races": [
            "vampiro"
        ],
        "sub_races": [],
        "description": "Capacità di legare a sé qualcuno con il potere del sangue. La persona in questione diviene un fedele servitore del Vampiro. Il Vampiro percepisce se è ferito gravemente nel raggio di centinaia di Km. Se la persona muore percepisce la rottura del legame. Il legame si spezza alla morte di uno dei due legati. Può anche essere spezzato con l'uso del feticcio Tagliacarne. Per creare il legame il vampiro deve far bere tre sorsi del proprio sangue al prescelto (uno per turno d'azione). Può avere solo un legame per volta con un altro Vampiro, Gifted, Shifter o Umano. Il legato vedrà il proprio invecchiamento fermarsi fintanto che il Bond è attivo, dopo di che la pressione degli anni arriverà a colpire dopo una settimana quando la magia del sangue non sarà più presente.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 3,
            "type": "combat"
        },
        "requirements": {
            "abilities": [
                "3 vampire abilities"
            ]
        }
    },
    {
        "name": "memories",
        "type": "active",
        "races": [
            "vampiro"
        ],
        "sub_races": [],
        "description": "Il Vampiro riesce a entrare nella mente e nei ricordi del proprio bersaglio. E' in grado di recuperare informazioni specifiche pilotando la mente perché le possa rivelare uno specifico evento. Inoltre il Vampiro può manipolare una parte di quei ricordi, cancellandoli o sovrascrivendoli. La durata massima del ricordo che si può manipolare è di un'ora. Si può cancellare la presenza di una specifica persona da un ricordo solo all'interno di uno specifico evento che ha quella massima durata temporale.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 3,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 0
                }
            ]
        }
    },
    {
        "name": "ombra Solida",
        "type": "active",
        "races": [
            "vampiro"
        ],
        "sub_races": [],
        "description": "il Vampiro può manipolare le ombre attorno a sé creando un'arma bianca solida. Quest'arma ha la consistenza dell'acciaio ed è possibile utilizzarla per 3 turni di gioco prima che le ombre perdano la loro compattezza. Il combattimento prosegue con le normali regole del combat.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 3,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 12
                }
            ]
        }
    },
    {
        "name": "crafting rituale",
        "type": "active",
        "races": [
            "gifted"
        ],
        "sub_races": [],
        "description": "Il Gifted tramite questa abilità riesce a creare dei Feticci (per i Gifted Ascetici) o dei Talismani (per i Gifted Ancestrali), e anche dei Sigilli. I Feticci/Talismani sono oggetti che vengono ottenuti tramite lo svolgimento di un rituale e per poterli sfruttare devono essere o utilizzati oppure indossati a seconda della tipologia che viene costruita (Feticcio bambolina voodoo si usa, Talismano per l'insonnia si indossa). Tali oggetti possono conferire capacità migliorative sulla persona o svolgere una funzione specifica secondo le seguenti caratteristiche:\nChi ne fa uso può acquisire bonus personali alle caratteristiche o capacità particolari che possono danneggiare un avversario;\nIl loro potere dura in tempo limitato oltre il quale vanno ricreati o rinnovati;\nUsare un Feticcio/Talismano causa malus a chi ne fa uso. Questo malus non è correlato con il tipo di scopo per cui è stato usato l'oggetto;\nE' possibile indossare un massimo di tre Feticci/Talismani per volta e non possono essere cumulati bonus o effetti uguali tra loro.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false
    },
    {
        "name": "alchimia",
        "type": "active",
        "races": [
            "gifted"
        ],
        "sub_races": [],
        "description": "I Gifted con questa abilità possono creare unguenti, polveri e pozioni. Hanno infatti imparato nel tempo la capacità di attivare alcune peculiari proprietà degli ingredienti grazie alla loro magia così da sfruttarle per i loro scopi magici. Unguenti, polveri e pozioni possono avere i seguenti effetti:\ncurativi\ninebrianti\nintossicanti\ndefaticanti\neccitanti\npotenziante\nLa peculiarità di queste sostanze è che possono avere effetto anche vampiro e Shifter.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false
    },
    {
        "name": "protezione",
        "type": "active",
        "races": [
            "gifted"
        ],
        "sub_races": [],
        "description": "Si tratta di una forma di difesa che i Gifted possono usare a loro piacimento. Assorbe i primi 20 danni subiti dal personaggio qualora non riesca a schivare l'attacco, e rimane attivo fino a quando non si esaurisce la \"carica\". E' possibile usarlo una volta a giocata. Le modalità di protezione variano a seconda della classe del Gifted:\n\nGifted Ancestrali - Scudo d'aria. Mantenendo la concentrazione (di conseguenza non è possibile usare un altro potere fino a che lo scudo è attivo) intorno al corpo si forma uno strato di aria densa aria densa e impenetrabile che distorce la figura del gifted. Il gifted può sempre vedere cosa succede al di fuori dello scudo.\n\nGifted Ascetici - Mantra di protezione. Continuando a recitare il proprio mantra (può essere fatto anche mentalmente, ma non è possibile usare un altro potere fino a quando il mantra è attivo) intorno al corpo si forma una cortina ombrosa che rende meno visibile la figura del gifted. Il gifted può sempre vedere cosa succede al di fuori dello scudo.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 12
                }
            ]
        }
    },
    {
        "name": "manipolazione elementale",
        "type": "active",
        "races": [
            "gifted"
        ],
        "sub_races": [
            "ancestrale"
        ],
        "description": "Potere riservato agli Ancestrali. L'utilizzatore può sfruttare gli elementi presenti nell'ambiente circostante per un volume massimo di 1 metro cubo, facendo assumere loro la forma desiderata e muoverli a proprio piacimento nello spazio. E' possibile manipolare un elemento diverso per volta, per un massimo di due turni di utilizzo.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 2,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 12
                }
            ]
        }
    },
    {
        "name": "manipolazione delle ombre",
        "type": "active",
        "races": [
            "gifted"
        ],
        "sub_races": [
            "ascetico"
        ],
        "description": "Potere riservato agli Ascetici. L'utilizzatore può dare forma alle ombre circostanti per un volume massimo di 1 metro cubo, rendendole della consistenza di una pece densa. Possono assumere la forma desiderata dall'utilizzatore ma non muoverle a proprio piacimento. Inoltre, l'utilizzatore può espandere le ombre presenti così che formino una cappa di nebbia scura per un massimo di 6 metri di diametro. Il potere dura due turni. NB: I vampiro che hanno la capacità Anima Oscura possono sfruttare questa nebbia d'ombra per nascondersi.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 2,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 12
                }
            ]
        }
    },
    {
        "name": "famiglio",
        "type": "active",
        "races": [
            "gifted"
        ],
        "sub_races": [
            "ancestrale"
        ],
        "description": "Potere riservato agli Ancestrali. Un animale di piccola o media taglia diventa servitore del Gifted che ha questa capacità. Il Gifted può percepire attraverso i sensi dell'animale o può assegnargli piccoli compiti coerenti con la forma dell'animale scelto.\nL'Ancestrale può avere un Famiglio fisso da descrivere alla richiesta dell'Abilità, legato a lui tramite un Legame di fiducia impossibile da rompere se non uccidendo la creatura, ma anche usare questa abilità solo momentaneamente per 2 turni. E' possibile prendere il controllo di uno Shapeshifter per 2 turni vincendo un tiro contrapposto su Volontà. In questo caso, non si applica la percezione sensoriale.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 2,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 13
                }
            ]
        }
    },
    {
        "name": "necromanzia",
        "type": "active",
        "races": [
            "gifted"
        ],
        "sub_races": [
            "ascetico"
        ],
        "description": "Potere riservato agli Ascetici e che gli permette di muovere ciò che è morto intorno a sé (Piante, animali, cadaveri e vampiro). E' possibile prendere il controllo di un soggetto alla volta, facendogli compiere azioni semplici e molto dirette.\nL'Ascetico può avere un Risvegliato fisso da descrivere alla richiesta dell'Abilità, legato a lui tramite un Legame impossibile da rompere se non distruggendo la creatura, ma anche usare questa abilità solo momentaneamente per 2 turni. E' possibile prendere il controllo di un Vampiro per 2 turni vincendo un tiro contrapposto su Volontà.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 2,
            "type": "combat"
        },
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 13
                }
            ]
        }
    },
    {
        "name": "telepatia",
        "type": "active",
        "races": [
            "gifted"
        ],
        "sub_races": [],
        "description": "Capacità del Gifted di poter comunicare nella mente del bersaglio scelto, a seguito di uno scambio di sguardi. Il bersaglio non potrà rispondere, a meno che non abbia a sua volta l'abilità telepatia. E' possibile mandare messaggi a un soggetto per volta. Una volta ottenuto il \"collegamento\" è possibile mantenerlo aperto continuando a usare la telepatia senza dover tirare il dado ogni volta.",
        "cost": 50,
        "at_birth": false,
        "is_flaw": false,
        "is_upgradable": false,
        "requirements": {
            "stats": [
                {
                    "stat": "spark",
                    "min_value": 12
                }
            ]
        }
    },
    {
        "name": "immortalità",
        "type": "passive",
        "races": [
            "vampiro"
        ],
        "sub_races": [],
        "description": "I vampiro non invecchiano e sono immuni alle malattie. L'assenza di metabolismo attivo rende inefficaci tossine, droghe e veleni. Solo i Gifted sono in grado di produrre sostanze con potenziale magico capace di avere effetto.",
        "cost": 0,
        "at_birth": true,
        "is_flaw": false,
        "is_upgradable": false
    },
    {
        "name": "rigenerazione",
        "type": "active",
        "races": [
            "vampiro"
        ],
        "sub_races": [],
        "description": "Durante un turno possono sfruttare la capacità rigenerativa del proprio sangue recuperando 15 Punti Vita. Non possono fare altre azioni a parte rigenerarsi. Nella fase di sonno, i vampiro recuperano il loro aspetto originale, curandosi (vd sezione Sonno).",
        "cost": 0,
        "at_birth": true,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 1,
            "type": "combat"
        }
    },
    {
        "name": "morso evanescente",
        "type": "passive",
        "races": [
            "vampiro"
        ],
        "sub_races": [],
        "description": "Quando si nutrono possono far rimarginare il morso causato dai propri canini piuttosto velocemente purché la ferita non superi i 20 PV.",
        "cost": 0,
        "at_birth": true,
        "is_flaw": false,
        "is_upgradable": false
    },
    {
        "name": "telepatia vampirica",
        "type": "passive",
        "races": [
            "vampiro"
        ],
        "sub_races": [],
        "description": "Capacità del Vampiro di poter comunicare nella mente del bersaglio scelto, a seguito di uno scambio di sguardi. E' possibile mandare messaggi a un soggetto per volta. Una volta ottenuto il \"collegamento\" tuttavia ha un range entro il quale smette di funzionare (la chat di gioco).",
        "cost": 0,
        "at_birth": true,
        "is_flaw": false,
        "is_upgradable": false
    },
    {
        "name": "forma animale",
        "type": "active",
        "races": [
            "shifter"
        ],
        "sub_races": [],
        "description": "Tutti gli Shapeshifter possono trasformarsi a loro piacimento nel loro spirito animale (sempre unico, da descrivere ad accesso alla razza). La trasformazione dura un turno in cui non è possibile effettuare altri azioni.",
        "cost": 0,
        "at_birth": true,
        "is_flaw": false,
        "is_upgradable": false,
        "duration": {
            "turns": 1,
            "type": "combat"
        }
    },
    {
        "name": "forma parziale",
        "type": "active",
        "races": [
            "shifter"
        ],
        "sub_races": [],
        "description": "In questa forma gli Shifter mutano il loro corpo solo in parte, generando artigli, denti affilati e orecchie e coda (dove applicabile). E' una abilità che non è immediatamente innata ma si riesce a rendere propria entro i primi anni dalla prima trasformazione.",
        "cost": 0,
        "at_birth": true,
        "is_flaw": false,
        "is_upgradable": false
    },
    {
        "name": "caratteristiche aumentate",
        "type": "passive",
        "races": [
            "shifter"
        ],
        "sub_races": [],
        "description": "Applicabile in forma animale o parziale. Gli Shapeshifter hanno una maggiore potenza muscolare e una destrezza aumentata (+5 a destrezza nei movimenti di spostamento e schivata). Iene, lupi, Pantere sono dotati di zampe artigliate e possono mordere per causare danno (+10 al danno). I Naga hanno denti affilati, ma essendo la loro una forma umanoide il danno è più limitato delle altre Animalie (+ 5 danno) E' possibile usare per attaccare sia gli artigli negli arti superiori che la coda muscolosa, capace di stritolare e permettere movimenti piuttosto agili. (+ 5 destrezza nei movimenti di spostamento e schivata, + 10 al danno. Con la coda è possibile stritolare dopo aver vinto un tiro contrapposto di Destrezza)",
        "cost": 0,
        "at_birth": true,
        "is_flaw": false,
        "is_upgradable": false,
        "stats_modified": [
            "dexterity"
        ]
    },
    {
        "name": "telecinesi",
        "type": "active",
        "races": [
            "gifted"
        ],
        "sub_races": [],
        "description": "Capacità di muovere con la volontà un oggetto con peso massimo di 10 kg, facendolo levitare all'interno di un raggio d'azione di 5 metri. In caso di Scintilla sopra il valore di 8 il limite di peso si alza a 20kg.",
        "cost": 0,
        "at_birth": true,
        "is_flaw": false,
        "is_upgradable": false
    },
    {
        "name": "capacità rituale",
        "type": "passive",
        "races": [
            "gifted"
        ],
        "sub_races": [],
        "description": "Si tratta della capacità innata di un Gifted di attingere alla propria fonte di potere e convogliarla in modo intenzionale per ottenere uno specifico effetto attraverso un rito. Anche la creazione di oggetti magici o sostanze magiche sfrutta questa capacità.",
        "cost": 0,
        "at_birth": true,
        "is_flaw": false,
        "is_upgradable": false
    },
    {
        "name": "balbuziente",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Hai un meraviglioso difetto di pronuncia che rende difficile l'interazione e l'espressione a parole in maniera chiara.",
        "cost": 1,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false
    },
    {
        "name": "irascibile",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Hai un carattere di m..sei piuttosto iracondo, ti scaldi subito anche per le piccole cose. Dobbiamo aggiungere altro?",
        "cost": 1,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false
    },
    {
        "name": "nessun riflesso",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Nessuno è mai riuscito a spiegare il perché, ma la tua immagine non ha riflesso; che sia una superficie lucida, una pozza d'acqua o uno specchio. Non appari proprio. Bada bene: puoi essere comunque ripreso da qualunque camera. Non è che sei invisibile.",
        "cost": 1,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false
    },
    {
        "name": "timido",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Hai dei problemi ad interagire con gli altri, tanto da cercare di evitare le situazioni sociali quanto più possibile. La gente è difficile da gestire, e molto stancante.",
        "cost": 1,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false
    },
    {
        "name": "claudicante",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Sei zoppino. Di base non sei proprio un ginnasta nato. Ferite di guerra, un problema durante una partita di calcetto con gli amici, ginocchia deboli. Quello che volete. Toglie -2 su destrezza in caso di azioni che comportano l'uso delle gambe.",
        "cost": 2,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false,
        "stats_modified": [
            "dexterity"
        ]
    },
    {
        "name": "orbo",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Hai quel qualcosa che ti crea un difetto alla vista che toglie -2 a percezione quando questa si basa sulla vista. Non sei un drago neanche a leggere, o a guidare. Puoi arrivare anche a essere privo di un occhio. Se per BG il personaggio è cieco, vale tre punti sfiga ma la percezione su vista per ovvie ragioni si azzera e il personaggio non vede quindi ha tutti i malus correlati.",
        "cost": 2,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false,
        "stats_modified": [
            "perception"
        ]
    },
    {
        "name": "orbo (completamente cieco)",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Hai quel qualcosa che ti crea un difetto alla vista che toglie -2 a percezione quando questa si basa sulla vista. Non sei un drago neanche a leggere, o a guidare. Puoi arrivare anche a essere privo di un occhio. Se per BG il personaggio è cieco, vale tre punti sfiga ma la percezione su vista per ovvie ragioni si azzera e il personaggio non vede quindi ha tutti i malus correlati.",
        "cost": 3,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false,
        "stats_modified": [
            "perception"
        ]
    },
    {
        "name": "tormentato",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Uno spirito ti tormenta, sei maledetto da generazioni e generazioni e così saranno i tuoi figli, cose orribili ti capitano sempre e tu non hai nessun controllo su niente. Per farla breve, hai una sfiga tremenda (il primo tiro di dado della giocata viene tirato con svantaggio)",
        "cost": 2,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false
    },
    {
        "name": "nevrosi",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Soffri d'ansia, fai fatica a gestire le situazioni stressanti. E' difficile vederti prendere in mano la situazione perché di base potrebbe esploderti in faccia, ci sono milioni di cose che possono andare storte, no? Malus di -1 a tutti i tiri in situazioni fortemente stressanti.",
        "cost": 2,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false
    },
    {
        "name": "palla!!!",
        "type": "passive",
        "races": [
            "umano",
            "shifter",
            "vampiro"
        ],
        "sub_races": [],
        "description": "Soffri di un terribile disturbo dell'attenzione. Stai facendo qualcosa, poi vedi una palla e…beh, ti distrae. Da svantaggio ai seguenti tiri, senza appello alcuno:\nTiri su Tempra\nTiri sui rituali\nHandyman\nHacking\nKaboom",
        "cost": 3,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false,
        "stats_modified": [
            "fortitude"
        ]
    },
    {
        "name": "palla!!!",
        "type": "passive",
        "races": [
            "gifted"
        ],
        "sub_races": [],
        "description": "Soffri di un terribile disturbo dell'attenzione. Stai facendo qualcosa, poi vedi una palla e…beh, ti distrae. Da svantaggio ai seguenti tiri, senza appello alcuno:\nTiri su Tempra\nTiri sui rituali\nHandyman\nHacking\nKaboom",
        "cost": 4,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false,
        "stats_modified": [
            "fortitude"
        ]
    },
    {
        "name": "impedito",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Sei del tutto impedito a usare le tue mani per costruire qualsiasi cosa. Se anche solo provi a cucinare un uovo sodo avveleni qualcuno. Ordina e fai arrivare un rider, è meglio. Malus di -2 sui tiri di Handyman.",
        "cost": 2,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false
    },
    {
        "name": "segni evidenti",
        "type": "passive",
        "races": [
            "shifter",
            "vampiro",
            "gifted"
        ],
        "sub_races": [],
        "description": "Pelle emaciata, mezzaluna in posti visibilissimi, coda, orecchie furry. Un aspetto del tuo corpo che contraddistingue vistosamente la tua razza d'appartenenza e che può essere celato a fatica (coda, occhi da shapeshifter o da vampiro, denti artigli, squame a naga, la voglia da Gifted è sul viso). E' necessario descrivere in azione il modo in cui si nascondono le mutazioni fisse, che siano lenti a contatto, fondotinta molto pesante o abiti di foggia particolare, non è necessario però descrivere la mutazione qualora sia camuffata. E' ovviamente fondamentale descrivere la mutazione quando non si sono presi provvedimenti per nasconderla.",
        "cost": 3,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false
    },
    {
        "name": "succulento",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Qualcosa nel tuo odore ti rende particolarmente appetibile a Shifter e vampiro. Questi, se presenti in chat, devono tirare CD 12 su Tempra per resistere ed evitare di usarti come un apericena (una volta a giocata se superato, anche se l'odore di cibo buono rimane. Se non superato, si può ritirare una seconda volta dopo due azioni). Questo difettuccio, può essere mascherato parzialmente con ingenti e nauseanti quantità di profumo. La CD in quel caso scende a 9 ma comunque attiri parecchio l'attenzione (a meno che tu non sia in un bordello).",
        "cost": 3,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false
    },
    {
        "name": "cacciato",
        "type": "passive",
        "races": [
            "shifter",
            "vampiro",
            "gifted"
        ],
        "sub_races": [],
        "description": "Sei perseguitato da un fanatico che ti considera (forse a ragione) una minaccia per l'umanotà. Tutti coloro con cui ti associ potrebbero essere altrettanto in pericolo, non hai nessun controllo su quanto succederà.",
        "cost": 4,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false
    },
    {
        "name": "nullatenente",
        "type": "passive",
        "races": [],
        "sub_races": [],
        "description": "Non hai risorse, perché non lavori o perché ti bullizzano e ti rubano sempre qualsiasi cosa. Leggere la sezione \"Risorse\" per capire i malus di questa sfiga.",
        "cost": 4,
        "at_birth": false,
        "is_flaw": true,
        "is_upgradable": false
    }
];