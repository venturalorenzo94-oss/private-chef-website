/** SEO title and description of a page. */
export interface PageMeta {
  /** `<title>` and `og:title`, ≤ 60 characters. */
  title: string;
  /** Meta description and `og:description`, ≤ 160 characters. */
  description: string;
}

/** Item of the Services list on the home page. */
export interface ServiceItem {
  title: string;
  text: string;
}

/** Texts of a service page. */
export interface ServicePageContent {
  title: string;
  lede: string;
  /**
   * Title of the invitation to request a quote, if different from the common one (e.g. catering:
   * event).
   */
  ctaTitle?: string;
}

/** Menus with price per person (Private dinner page). */
export interface PricedMenu {
  name: string;
  text: string;
  /** Only the euro figure: the currency is given separately. */
  price: string;
  /** Only the Swiss franc figure (TO CONFIRM with Marco: for now the same as the euro one). */
  priceChf: string;
}

/** Group of options to choose from (chips) with a separate "Other" option. */
export interface OptionGroup {
  title: string;
  options: string[];
}

/**
 * Common structure of the dictionaries. Values are `string` (not literals), so that `en` can
 * satisfy it with different texts. The build-time validation checks that both languages have the
 * same keys and no empty value: lists must therefore have the same length.
 *
 * The texts marked as "placeholder" in the brief (service area, service descriptions) are
 * provisional and must be confirmed with the client.
 */
export interface Dictionary {
  meta: {
    home: PageMeta;
    about: PageMeta;
    quote: PageMeta;
    giftCard: PageMeta;
    privateChef: PageMeta;
    holidayChef: PageMeta;
    catering: PageMeta;
    corporateEvents: PageMeta;
    cookingClasses: PageMeta;
    privacy: PageMeta;
  };
  languageSwitcher: {
    /** `aria-label` of the language switcher's `<nav>`. */
    navLabel: string;
    /** `aria-label` of the link to the other language; starts with the visible code (e.g. "EN"). */
    switchTo: string;
  };
  header: {
    /** Accessible name of the logo, a link to the home page. */
    homeLabel: string;
    menu: string;
    /** `aria-label` of the navigation menu. */
    navLabel: string;
  };
  nav: {
    home: string;
    about: string;
    services: string;
    quote: string;
    giftCard: string;
    contacts: string;
  };
  intro: {
    eyebrow: string;
    title: string;
    text: string;
    /** CTA that scrolls to the list of services (`#servizi`). */
    ctaServices: string;
    /** CTA that leads to the About page. */
    ctaAbout: string;
    /** CTA that leads to the Quote page. */
    ctaQuote: string;
    /** Vertical "Scroll" hint, decorative. */
    scroll: string;
    /** Alternative text of Marco's portrait in the hero. */
    photoAlt: string;
  };
  services: {
    title: string;
    more: string;
    items: [ServiceItem, ServiceItem, ServiceItem, ServiceItem, ServiceItem];
  };
  doors: {
    giftCard: { eyebrow: string; title: string; text: string; cta: string };
    quote: { eyebrow: string; title: string; text: string; cta: string };
  };
  /** About card on the home page, between the Gift card/Quote doors and the contacts. */
  aboutCard: { title: string; text: string; cta: string };
  /** About page: introduction of Marco. */
  aboutPage: {
    eyebrow: string;
    title: string;
    /** Text paragraphs, in order; the first one is highlighted. */
    paragraphs: string[];
    /** Alternative text of Marco's photo. */
    photoAlt: string;
  };
  backHome: string;
  /**
   * Pages of the individual services: title and detailed text (the home page has the short text).
   */
  servicePage: {
    eyebrow: string;
    ctaTitle: string;
    ctaText: string;
    cta: string;
    pages: {
      privateChef: ServicePageContent;
      holidayChef: ServicePageContent;
      catering: ServicePageContent;
      corporateEvents: ServicePageContent;
      cookingClasses: ServicePageContent;
    };
    menus: {
      title: string;
      /** Label below the price. */
      perPerson: string;
      /** Accepted currencies, next to the price. */
      currency: string;
      /** What the basic service includes. */
      included: string;
      /** Versions available for each menu. */
      versions: string;
      items: PricedMenu[];
    };
    /** Travel surcharge (Private dinner page) with the calculator based on the address. */
    travel: {
      title: string;
      text: string;
      addressLabel: string;
      feeLabel: string;
      /** Before choosing an address. */
      empty: string;
      /** Amount that cannot be calculated yet (rates in progress or distance out of range). */
      pending: string;
      /** Surcharge equal to zero. */
      free: string;
    };
  };
  quote: {
    eyebrow: string;
    title: string;
    lede: string;
    /** Value of the "Other" option in choice groups. */
    other: string;
    /** Label of the field that appears when "Other" is selected. */
    otherLabel: string;
    client: {
      title: string;
      firstName: string;
      lastName: string;
      email: string;
      phone: string;
    };
    event: {
      title: string;
      typeLabel: string;
      types: string[];
      date: string;
      /** Note below the date (required, but an estimate is fine). */
      dateHint: string;
      /** Checkbox for holidays and weddings: the date becomes a range. */
      multiDay: string;
      dateStart: string;
      dateEnd: string;
      dateEndHint: string;
      guests: string;
      /** Note below the number of guests (required, but an estimate is fine). */
      guestsHint: string;
      budget: string;
      budgetPlaceholder: string;
      /**
       * Placeholder of the disabled budget (private dinner: the price depends on the menu option).
       */
      budgetDisabled: string;
    };
    location: {
      title: string;
      options: string[];
      address: string;
      addressPlaceholder: string;
      /** Placeholder of the address field when "I already have a venue" is not chosen. */
      addressDisabled: string;
      /** Private dinner: the section becomes a single address field, with this title and label. */
      dinnerTitle: string;
      dinnerAddress: string;
      suggestionsLabel: string;
      /** First suggestion option: keep the address as it was written. */
      useTyped: string;
      searching: string;
      noResults: string;
      /** Distance from the chef's base; `{km}` is replaced with the formatted value. */
      distance: string;
      /** Warning (in red) when the venue is beyond the maximum distance from the base. */
      farWarning: string;
    };
    /**
     * `extraCost`: note below the services for a private dinner (costs on top of the menu option).
     */
    services: OptionGroup & { extraCost: string };
    /** Private dinner: choice of the menu option among those of `servicePage.menus`. */
    formula: { title: string };
    menu: OptionGroup;
    allergies: { title: string; label: string };
    source: OptionGroup;
    notes: { title: string; label: string };
    privacy: string;
    /** Link to the privacy policy next to the consent (opens in a new tab). */
    privacyLink: string;
    submit: string;
    /**
     * Phrases of the prefilled WhatsApp message for Marco (`{name}` are placeholders). The lists
     * are aligned, by position, with the form options.
     */
    message: {
      greeting: string;
      /** Placeholders: name, event, date (from `dateSingle` or `dateRange`), guests. */
      request: string;
      dateSingle: string;
      dateRange: string;
      /** Aligned with `event.types`. */
      eventTypes: string[];
      eventOther: string;
      eventFallback: string;
      guestsOne: string;
      guestsMany: string;
      budget: string;
      venueAddress: string;
      distance: string;
      /** Aligned with `location.options`. */
      venueOptions: string[];
      /** Placeholders: name, price, currency. */
      formula: string;
      services: string;
      /** Aligned with `menu.options` */
      menuOptions: string[];
      menu: string;
      menuWithTogether: string;
      menuTogether: string;
      allergies: string;
      notes: string;
      /** Aligned with `source.options`. */
      sources: string[];
      source: string;
      contact: string;
      phone: string;
      closing: string;
    };
    /** Alternative to sending on WhatsApp, below the button: text and "send by email" link. */
    emailPrompt: string;
    emailLink: string;
    /** Email subject; `{name}` is the client's name. */
    emailSubject: string;
    status: {
      initial: string;
      invalid: string;
      /** After a valid submission: WhatsApp opened with the message ready. */
      sent: string;
      /**
       * After sending by email; `{email}` is Marco's address, in case the mail program does not
       * open.
       */
      sentEmail: string;
    };
  };
  giftCard: {
    eyebrow: string;
    title: string;
    lede: string;
    optionsLabel: string;
    form: {
      people: string;
      /** `{min}` is the minimum number of people. */
      peopleHint: string;
      /** Title of the location section, at the end of the form. */
      venueTitle: string;
      venue: string;
      venuePlaceholder: string;
      /** Error: the city must be chosen from the suggestions. */
      venueHint: string;
      venueNoResults: string;
      /** Red warning beyond the included distance (40 km from the base). */
      venueFarWarning: string;
      /** Red error beyond `MAX_SERVICE_KM` (100 km): area not served, no order. */
      venueTooFar: string;
      currencyLabel: string;
      currencyEur: string;
      currencyChf: string;
      buyerTitle: string;
      buyerName: string;
      buyerEmail: string;
      recipientTitle: string;
      recipientName: string;
      message: string;
      /** `{max}` is the maximum number of characters. */
      messageHint: string;
      deliverLabel: string;
      deliverBuyer: string;
      deliverRecipient: string;
      recipientEmail: string;
    };
    buy: string;
    redirecting: string;
    secureNote: string;
    /** Product name on the Stripe payment page and on the receipt. */
    stripeProduct: string;
    /** Link to the privacy policy below the order button. */
    privacyLink: string;
    status: {
      invalid: string;
      unavailable: string;
      /** On returning from Stripe after a successful payment: title, text and button of the box. */
      successTitle: string;
      success: string;
      successAgain: string;
      /** On returning from Stripe if the payment was canceled. */
      cancelled: string;
    };
    /** Texts printed on the gift card PDF. */
    voucher: {
      heading: string;
      subtitle: string;
      for: string;
      from: string;
      code: string;
      /** `{date}` is the expiry date. */
      validUntil: string;
      /** `{phone}` and `{email}` are Marco's contact details. */
      howTo: string;
      /** Sheet that accompanies the gift card in the PDF. */
      messageLabel: string;
      bookingLabel: string;
    };
    /** Automatic emails after payment (`{name}` are placeholders). */
    email: {
      buyerSubject: string;
      buyerIntro: string;
      buyerAttached: string;
      buyerSentToRecipient: string;
      recipientSubject: string;
      recipientIntro: string;
      codeLine: string;
      howTo: string;
      signature: string;
    };
    /**
     * Payment method: card (Stripe; "coming soon" until configured) or bank transfer / TWINT, where
     * Marco confirms the payment from a link and the gift card is sent from there.
     */
    payment: {
      label: string;
      card: string;
      cardHint: string;
      /** Note about the card while Stripe is not active. */
      cardSoon: string;
      cardSoonHint: string;
      transfer: string;
      transferHint: string;
      submitTransfer: string;
      /** After a bank transfer / TWINT order. `{email}` is the buyer's address. */
      transferDone: string;
      amount: string;
      /** Payment reference: the gift card code. */
      reference: string;
      iban: string;
      holder: string;
      twint: string;
      /** If the payment details are not configured yet. */
      detailsLater: string;
      afterPayment: string;
      /** Too many bank transfer / TWINT orders today. */
      limited: string;
      /** Email to the buyer with the bank transfer / TWINT details. */
      emailSubject: string;
      emailIntro: string;
      emailOrder: string;
      emailPay: string;
      emailAfter: string;
      emailAfterRecipient: string;
    };
    /** Packages to choose from, at the top of the form, and calculated total. */
    packages: {
      label: string;
      /** Label below the price per person. */
      perPerson: string;
      items: Record<'essential' | 'signature' | 'prestige', { name: string; text: string }>;
      total: string;
      /** `{price}` price per person, `{people}` number of people. */
      totalDetail: string;
      /** In place of the total until there is a valid number of people. */
      totalEmpty: string;
    };
    /** Gift card preview next to the form, updated while filling it in. */
    preview: {
      label: string;
      /** Title of the summary before payment (smartphones only). */
      reviewLabel: string;
    };
  };
  footer: {
    /** Placeholder: service area to be confirmed. */
    area: string;
    contactsTitle: string;
    /** Email address, shown as a `mailto:` link. */
    email: string;
    /** Phone number in readable format; the `tel:` and WhatsApp links use the same number. */
    phone: string;
    /** Accessible name (and `title`) of the WhatsApp link icon next to the phone number. */
    whatsapp: string;
    socialTitle: string;
    /** Displayed Instagram username (e.g. "@name"). */
    instagram: string;
    /** URL of the Instagram profile. */
    instagramUrl: string;
    /** Displayed TikTok username (e.g. "@name"). */
    tiktok: string;
    /** URL of the TikTok profile. */
    tiktokUrl: string;
    /** Text shown after `© {year}`. */
    copyright: string;
    /** Link to the Privacy page. */
    privacy: string;
    /**
     * Company details (business name, address, VAT or UID number). PLACEHOLDER: to be replaced with
     * the details provided by Marco; while it starts with "[", the footer highlights it as
     * incomplete.
     */
    legal: string;
  };
  /** Privacy page: the policy text will come from Marco. */
  privacyPage: {
    eyebrow: string;
    title: string;
    /**
     * PLACEHOLDER: notice shown while the policy is missing (`{email}` is Marco's address). To be
     * replaced with the text provided by Marco.
     */
    pending: string;
  };
  notFound: {
    title: string;
    description: string;
    backHome: string;
  };
}

export const it: Dictionary = {
  meta: {
    home: {
      title: 'Marco Rossi | Chef privato e catering per eventi',
      description:
        'Cucina contemporanea a casa tua e ai tuoi eventi: cene private, matrimoni, feste, eventi aziendali e cooking class con lo chef Marco Rossi.',
    },
    about: {
      title: 'Chi sono | Marco Rossi Chef privato',
      description:
        'Marco Rossi, giovane chef cresciuto nei ristoranti stellati: una cucina fusion che reinventa la tradizione italiana con spezie e tecniche dal mondo.',
    },
    quote: {
      title: 'Richiedi un preventivo | Marco Rossi Chef privato',
      description:
        'Raccontami il tuo evento: data, ospiti, location e preferenze. Ti rispondo con una proposta di menù su misura.',
    },
    giftCard: {
      title: 'Gift card | Marco Rossi Chef privato',
      description:
        'Regala una cena da chef per 2, 3 o 4 persone: la gift card arriva via e-mail ed è valida 12 mesi.',
    },
    privateChef: {
      title: 'Cena privata a casa tua | Marco Rossi',
      description:
        'Una cena degustazione servita a casa tua: menù da 4 o 6 portate, abbinamento vini o carta bianca allo chef.',
    },
    holidayChef: {
      title: 'Chef per le vacanze | Marco Rossi Chef privato',
      description: 'In villa o in barca: uno chef privato che cucina per te e la tua famiglia durante la vacanza.',
    },
    catering: {
      title: 'Catering per matrimoni e compleanni | Marco Rossi',
      description: 'Aperitivi, finger food e cene servite per matrimoni, compleanni e feste, con un menù su misura.',
    },
    corporateEvents: {
      title: 'Eventi aziendali | Marco Rossi Chef privato',
      description: 'Cene con clienti, team building e inaugurazioni, con un menù pensato per l’occasione.',
    },
    cookingClasses: {
      title: 'Cooking class a casa tua | Marco Rossi Chef privato',
      description: 'Lezioni di cucina a casa tua, da soli o in gruppo: si cucina insieme con lo chef e poi si mangia.',
    },
    privacy: {
      title: 'Privacy | Marco Rossi Chef privato',
      description: 'Informativa sul trattamento dei dati personali del sito di Marco Rossi, chef privato.',
    },
  },
  languageSwitcher: {
    navLabel: 'Lingua: italiano',
    switchTo: "EN, passa all'inglese",
  },
  header: {
    homeLabel: 'Marco Rossi, chef privato: home',
    menu: 'Menu',
    navLabel: 'Menu principale',
  },
  nav: {
    home: 'Homepage',
    about: 'Chi sono',
    services: 'Servizi',
    quote: 'Preventivi',
    giftCard: 'Gift card',
    contacts: 'Contatti',
  },
  intro: {
    eyebrow: 'Chef privato · Catering per eventi',
    title: 'Ciao, sono Marco Rossi.',
    text: 'Dalla cena privata a casa tua al matrimonio o all’evento aziendale, porto la mia cucina fusion con la stessa cura che gli ospiti siano 2 o 100.',
    ctaServices: 'Scopri i servizi',
    ctaAbout: 'Chi sono',
    ctaQuote: 'Richiedi preventivo',
    scroll: 'Scorri',
    photoAlt: 'Ritratto di Marco Rossi in divisa da chef, a braccia conserte',
  },
  services: {
    title: 'Servizi',
    more: 'Scopri',
    items: [
      {
        title: 'Cena privata',
        text: 'Una cena degustazione servita a casa tua, per una serata speciale.',
      },
      {
        title: 'Chef vacanze',
        text: 'In villa o in barca, cucino per te e la tua famiglia per uno o più giorni di vacanza.',
      },
      {
        title: 'Catering matrimoni e compleanni',
        text: 'Aperitivi, finger food e cene servite per le feste più importanti.',
      },
      {
        title: 'Eventi aziendali',
        text: 'Cene con clienti, team building e inaugurazioni, con un menù pensato per l’occasione.',
      },
      {
        title: 'Cooking classes',
        text: 'Lezioni di cucina in gruppo: si cucina insieme e poi si mangia.',
      },
    ],
  },
  doors: {
    giftCard: {
      eyebrow: 'Gift card',
      title: 'Regala una cena da chef',
      text: 'Un buono per una cena privata, una cooking class o un aperitivo. Valido 12 mesi.',
      cta: 'Vai alle gift card',
    },
    quote: {
      eyebrow: 'Preventivo',
      title: 'Raccontami il tuo evento',
      text: 'Data, ospiti e luogo: ti rispondo con una proposta di menù e un prezzo a persona.',
      cta: 'Richiedi un preventivo',
    },
  },
  aboutCard: {
    title: 'Chi sono',
    text: 'Dai ristoranti stellati a una cucina fusion tutta mia, che non smette mai di sperimentare.',
    cta: 'Scopri la mia storia',
  },
  aboutPage: {
    eyebrow: 'Chi sono',
    title: 'Marco Rossi',
    paragraphs: [
      'Mi chiamo Marco Rossi e sono un giovane chef che ha avuto la fortuna di lavorare in diversi ristoranti stellati. In queste esperienze ho imparato tecniche diverse di lavorazione degli alimenti, il rispetto per la materia prima e l’arte di valorizzarne i sapori.',
      'Definirei la mia cucina fusion: mi piace reinventare i piatti della tradizione italiana con spezie, salse e tecniche di altri Paesi, per creare sapori nuovi.',
      'Il mio segreto? Non fermarmi mai. Sperimento ogni giorno per migliorare e per stupire chi si siederà alla mia tavola.',
    ],
    photoAlt: 'Marco Rossi in divisa da chef e grembiule, a braccia conserte',
  },
  backHome: '← Torna alla home',
  servicePage: {
    eyebrow: 'Servizi',
    ctaTitle: 'Organizziamo insieme la tua serata',
    ctaText: 'Raccontami data, ospiti e luogo: ti rispondo con una proposta su misura.',
    cta: 'Richiedi un preventivo',
    pages: {
      privateChef: {
        title: 'Cena privata',
        lede: 'Porto il ristorante a casa tua. Insieme definiamo un menù degustazione su misura, in base ai tuoi gusti, alle allergie e all’occasione. Mi occupo della spesa, della preparazione e del servizio al tavolo, e lascio la cucina in ordine. Tu pensi solo a goderti la serata con i tuoi ospiti, che sia un anniversario, una cena romantica o una serata tra amici.',
      },
      holidayChef: {
        title: 'Chef vacanze',
        lede: 'La tua vacanza, senza pensieri in cucina. Che tu sia in villa, in chalet o in barca, seguo te e la tua famiglia per un giorno o per tutto il soggiorno: colazioni, pranzi, cene o solo i pasti che preferisci. Uso prodotti freschi e locali e propongo menù sempre diversi, adattati ai gusti di grandi e piccoli.',
      },
      catering: {
        title: 'Catering matrimoni e compleanni',
        ctaTitle: 'Organizziamo insieme il tuo evento',
        lede: 'Per i giorni da ricordare preparo un menù che racconti la vostra festa. Dall’aperitivo di benvenuto al finger food, fino alla cena servita al tavolo: ogni proposta è costruita sul numero di ospiti, sulla location e sullo stile dell’evento. Un’unica regola, la stessa cura di una cena per pochi, anche per tanti invitati.',
      },
      corporateEvents: {
        title: 'Eventi aziendali',
        lede: 'Un evento aziendale è anche un biglietto da visita. Curo cene con clienti, pranzi di lavoro, inaugurazioni e momenti di team building con un menù pensato per l’occasione e per l’immagine della tua azienda. Dal finger food in piedi alla cena servita, mi adatto agli spazi e ai tempi dell’evento.',
      },
      cookingClasses: {
        title: 'Cooking classes',
        lede: 'Metti il grembiule e cuciniamo insieme. In gruppo, tra amici, colleghi o nuove conoscenze, ti mostro tecniche e segreti imparati nelle cucine stellate, partendo da piatti della tradizione italiana reinterpretati con un tocco fusion. Si prepara tutto insieme, passo dopo passo, in una cucina attrezzata, e alla fine ci si siede tutti a tavola per gustare quello che si è cucinato.',
      },
    },
    menus: {
      title: 'Le proposte',
      perPerson: 'a persona',
      currency: '€ / CHF',
      included:
        'Il servizio di base comprende: mise en place della tavola, spesa, pulizia della cucina e trasferta entro 40 km dalla sede.',
      versions: 'Ogni menù è disponibile in versione: Terra, Mare, Vegetale, Giochiamo.',
      items: [
        {
          name: 'Menù 4 portate + benvenuto dello chef',
          text: 'Quattro portate più il benvenuto dello chef.',
          price: '95',
          priceChf: '95',
        },
        {
          name: 'Menù 6 portate',
          text: 'Un percorso degustazione in sei portate.',
          price: '130',
          priceChf: '130',
        },
        {
          name: 'Menù 6 portate con degustazione di vini',
          text: 'Le sei portate accompagnate da una degustazione di vini in abbinamento.',
          price: '230',
          priceChf: '230',
        },
      ],
    },
    travel: {
      title: 'Costo di trasferta',
      text: 'La sede è in Via Motta 28, Chiasso (Svizzera). I prezzi comprendono la trasferta entro 40 km dalla sede; oltre, in base alla distanza, è previsto un supplemento. Inserisci l’indirizzo della cena per verificarlo.',
      addressLabel: 'Indirizzo della cena',
      feeLabel: 'Supplemento trasferta',
      empty: 'Scegli un indirizzo tra i suggerimenti',
      pending: 'Calcolo in arrivo: l’importo esatto te lo indico nel preventivo.',
      free: 'Nessun supplemento',
    },
  },
  quote: {
    eyebrow: 'Preventivo',
    title: 'Raccontami il tuo evento',
    lede: 'Ogni evento e ogni cena privata è diversa, e il primo passo è definire i dettagli. Raccontami cosa immagini: ti ricontatterò per costruire insieme la tua proposta.',
    other: 'Altro',
    otherLabel: 'Se hai selezionato «Altro», specifica',
    client: {
      title: 'Dati del cliente',
      firstName: 'Nome',
      lastName: 'Cognome',
      email: 'E-mail',
      phone: 'Cellulare',
    },
    event: {
      title: "Informazioni sull'evento",
      typeLabel: 'Tipologia di evento',
      types: [
        'Cena privata',
        'Chef privato per la tua vacanza',
        'Matrimonio',
        'Compleanno o festa',
        'Evento aziendale',
        'Battesimo o ricorrenza',
      ],
      date: 'Data',
      dateHint: 'Anche indicativa',
      multiDay: 'L’evento dura più di un giorno',
      dateStart: 'Data di inizio',
      dateEnd: 'Data di fine',
      dateEndHint: 'Uguale o successiva alla data di inizio',
      guests: 'Numero ospiti',
      guestsHint: 'Anche approssimativo',
      budget: 'Budget',
      budgetPlaceholder: 'Es. 90 € a persona o 1.500 € in totale',
      budgetDisabled: 'Il prezzo dipende dalla formula scelta',
    },
    location: {
      title: 'Location',
      options: [
        'Ho già una location',
        'Ho bisogno di trovare una location',
        'Location in fase di conferma',
      ],
      address: 'Nome / indirizzo della location',
      addressPlaceholder: 'Inizia a scrivere un indirizzo o il nome del luogo',
      addressDisabled: 'Disponibile se hai già una location',
      dinnerTitle: 'Dove si terrà la cena',
      dinnerAddress: 'Indirizzo',
      suggestionsLabel: 'Suggerimenti di indirizzo',
      useTyped: 'Usa l’indirizzo come l’hai scritto',
      searching: 'Ricerca in corso…',
      noResults: 'Nessun risultato',
      distance: 'Circa {km} km in linea d’aria dalla sede (Via Motta 28, Chiasso)',
      farWarning:
        'La location è oltre i 40 km dalla sede: sarà applicato un supplemento per le spese di trasferta.',
    },
    services: {
      title: 'Servizi richiesti',
      options: [
        'Personale per il servizio',
        'Sommelier',
        'Fiorista',
        'DJ',
        'Intrattenimento',
        'Foto e video',
      ],
      extraCost: 'Tutti i servizi hanno un costo aggiuntivo rispetto al prezzo della formula.',
    },
    formula: {
      title: 'Scegli la tua formula',
    },
    menu: {
      title: 'Preferenze per il menù',
      options: ['Terra', 'Mare', 'Vegetale', 'Giochiamo'],
    },
    allergies: {
      title: 'Allergie e intolleranze',
      label: 'Indica eventuali allergie, intolleranze o esigenze alimentari',
    },
    source: {
      title: 'Come ci hai conosciuto?',
      options: [
        'Instagram',
        'TikTok',
        'Google',
        'Passaparola',
        'Ho partecipato a un vostro evento',
        'Partner / collaboratore',
      ],
    },
    notes: {
      title: 'Note aggiuntive',
      label: "Raccontaci qualcosa in più sul tuo evento o su ciò che immagini",
    },
    privacy:
      'Acconsento al trattamento dei miei dati personali per ricevere una risposta a questa richiesta (Reg. UE 2016/679).',
    privacyLink: 'Leggi l’informativa privacy',
    submit: 'Invia richiesta su WhatsApp',
    message: {
      greeting: 'Ciao Marco!',
      request: 'Sono {name} e vorrei un preventivo per {event} {date}, per circa {guests}.',
      dateSingle: '{date}',
      dateRange: 'dal {start} al {end}',
      eventTypes: [
        'una cena privata',
        'uno chef privato per la mia vacanza',
        'un matrimonio',
        'un compleanno o una festa',
        'un evento aziendale',
        'un battesimo o una ricorrenza',
      ],
      eventOther: 'un evento ({text})',
      eventFallback: 'un evento',
      guestsOne: '{n} persona',
      guestsMany: '{n} persone',
      budget: 'Come budget pensavo a {budget}.',
      venueAddress: 'L’evento sarà presso {address}{distance}.',
      distance: ' (circa {km} km dalla sede, Chiasso)',
      venueOptions: [
        'Ho già una location.',
        'Non ho ancora una location e mi farebbe piacere un aiuto per trovarla.',
        'La location è ancora da confermare.',
      ],
      formula: 'Come formula mi interessa il {name} ({price} {currency} a persona).',
      services: 'Mi servirebbero questi servizi: {list}.',
      menuOptions: ['di terra', 'di mare', 'vegetale', '«giochiamo»'],
      menu: 'Per il menù mi piacerebbe una proposta {list}.',
      menuWithTogether: 'Per il menù mi piacerebbe una proposta {list}, ma possiamo definirlo insieme.',
      menuTogether: 'Il menù mi piacerebbe definirlo insieme.',
      allergies: 'Da segnalare per allergie e intolleranze: {allergies}.',
      notes: 'Aggiungo qualche dettaglio: {notes}',
      sources: [
        'Instagram',
        'TikTok',
        'Google',
        'il passaparola',
        'un tuo evento a cui ho partecipato',
        'un partner o collaboratore',
      ],
      source: 'Ti ho conosciuto tramite {list}.',
      contact: 'Puoi ricontattarmi a {email}{phone}.',
      phone: ' o al {phone}',
      closing: 'Grazie e a presto!',
    },
    emailPrompt: 'Preferisci l’e-mail?',
    emailLink: 'Invia la richiesta per e-mail',
    emailSubject: 'Richiesta di preventivo – {name}',
    status: {
      initial: 'I campi con * sono obbligatori.',
      invalid:
        'Compila nome, cognome, un indirizzo e-mail valido, data, numero di invitati, budget e, se hai già una location, il suo indirizzo; poi accetta il trattamento dei dati.',
      sent: 'Grazie per aver compilato il modulo preventivo, riceverai una risposta entro 24h.',
      sentEmail:
        'Si è aperto il tuo programma di posta con il messaggio già pronto: premi Invia per mandarlo a Marco. Se non si apre nulla, scrivi a {email}.',
    },
  },
  giftCard: {
    eyebrow: 'Gift card',
    title: 'Regala una cena da chef',
    lede: 'Il regalo che non si scarta, si gusta: un menù su misura cucinato e servito a domicilio, nel rispetto di gusti e intolleranze. Scegli il pacchetto, le persone e la città della cena: il buono digitale arriva via e-mail, valido 12 mesi.',
    optionsLabel: 'Scegli la tua gift card',
    form: {
      people: 'Quante persone',
      peopleHint: 'Da 2 in su: il massimo lo decidi tu.',
      venueTitle: 'Dove si terrà la cena',
      venue: 'Città della cena',
      venuePlaceholder: 'Inizia a scrivere la città, es. Como',
      venueHint: 'Scegli la città tra i suggerimenti.',
      venueNoResults: 'Nessuna città trovata',
      venueFarWarning: 'La città è oltre i 40 km dalla sede: sarà applicato un supplemento per le spese di trasferta.',
      venueTooFar:
        'Questa città è a più di 100 km dalla sede e non è ancora servita: per ora non è possibile ordinare una gift card per questa zona.',
      currencyLabel: 'Valuta',
      currencyEur: 'Euro (€)',
      currencyChf: 'Franco svizzero (CHF)',
      buyerTitle: 'I tuoi dati',
      buyerName: 'Nome e cognome',
      buyerEmail: 'E-mail',
      recipientTitle: 'Per chi è',
      recipientName: 'Nome di chi la riceve',
      message: 'Messaggio personale (facoltativo)',
      messageHint: 'Fino a {max} caratteri: lo stampiamo sulla gift card.',
      deliverLabel: 'A chi la inviamo?',
      deliverBuyer: 'A me, la consegno io',
      deliverRecipient: 'Direttamente a chi la riceve',
      recipientEmail: 'E-mail di chi la riceve',
    },
    buy: 'Vai al pagamento',
    redirecting: 'Ti stiamo portando alla pagina di pagamento…',
    secureNote: 'Pagamento sicuro con Stripe: carta, Apple Pay o Google Pay.',
    stripeProduct: 'Gift card – cena da chef',
    privacyLink: 'Informativa privacy',
    status: {
      invalid: 'Controlla i campi evidenziati.',
      unavailable: 'Il pagamento non è disponibile in questo momento: riprova più tardi o scrivi a Marco.',
      successTitle: 'Grazie, pagamento ricevuto!',
      success:
        'La tua gift card è in arrivo: la riceverai via e-mail entro pochi minuti, con il PDF pronto da stampare o inoltrare. Se non la trovi, controlla anche nella cartella spam.',
      successAgain: 'Regala un’altra gift card',
      cancelled: 'Pagamento annullato: non ti è stato addebitato nulla.',
    },
    voucher: {
      heading: 'Gift card',
      subtitle: 'Marco Rossi · Chef privato',
      for: 'Per',
      from: 'Da',
      code: 'Codice',
      validUntil: 'Valida fino al {date}',
      howTo: 'Per prenotare scrivi a Marco indicando il codice: WhatsApp {phone} · {email}',
      messageLabel: 'Un messaggio per te',
      bookingLabel: 'Come prenotare la cena',
    },
    email: {
      buyerSubject: 'La tua gift card – Marco Rossi Chef privato',
      buyerIntro: 'Ciao {name}, grazie per aver scelto una cena da chef!',
      buyerAttached: 'In allegato trovi la gift card «{card}» per {recipient}, pronta da stampare o inoltrare.',
      buyerSentToRecipient:
        'Abbiamo inviato la gift card «{card}» a {recipient} ({email}): in allegato ne trovi una copia.',
      recipientSubject: '{buyer} ti ha regalato una cena da chef',
      recipientIntro: 'Ciao {name}, {buyer} ti ha regalato la gift card «{card}»: la trovi in allegato.',
      codeLine: 'Codice: {code} · valida fino al {date}.',
      howTo: 'Per prenotare scrivi a Marco su WhatsApp ({phone}) o via e-mail ({email}) indicando il codice.',
      signature: 'A presto,\nMarco Rossi',
    },
    payment: {
      label: 'Come vuoi pagare?',
      card: 'Carta',
      cardHint: 'Carta, Apple Pay o Google Pay: la gift card arriva subito via e-mail.',
      cardSoon: 'Presto disponibile',
      cardSoonHint:
        'Il pagamento con carta, Apple Pay e Google Pay non è ancora attivo: per ora puoi pagare con bonifico o TWINT.',
      transfer: 'Bonifico o TWINT',
      transferHint: 'Ricevi via e-mail i dati per il pagamento: la gift card arriva appena Marco riceve il pagamento.',
      submitTransfer: 'Ordina e ricevi i dati di pagamento',
      transferDone: 'Ordine ricevuto! Ti abbiamo inviato i dati per il pagamento anche a {email}.',
      amount: 'Importo',
      reference: 'Causale',
      iban: 'IBAN',
      holder: 'Intestatario',
      twint: 'TWINT',
      detailsLater: 'Marco ti scriverà a breve con i dati per il pagamento.',
      afterPayment: 'Appena Marco riceve il pagamento ti invia la gift card via e-mail.',
      limited:
        'Per oggi non è possibile fare altri ordini con bonifico o TWINT. Riprova domani oppure scrivi a Marco dai contatti qui sotto.',
      emailSubject: 'Il tuo ordine gift card {code}: dati per il pagamento',
      emailIntro: 'Ciao {name}, grazie per il tuo ordine!',
      emailOrder: 'Gift card «{card}» per {recipient}.',
      emailPay: 'Per completare l’acquisto effettua il pagamento indicando come causale il codice {code}:',
      emailAfter: 'Appena ricevo il pagamento ti invio la gift card via e-mail, pronta da stampare o inoltrare.',
      emailAfterRecipient: 'Appena ricevo il pagamento invio la gift card a {recipient} ({email}) e una copia a te.',
    },
    packages: {
      label: 'Scegli il pacchetto',
      perPerson: 'a persona',
      items: {
        essential: { name: 'Essential', text: 'Menù degustazione di 4 portate' },
        signature: { name: 'Signature', text: 'Menù degustazione di 6 portate' },
        prestige: { name: 'Prestige', text: 'Menù degustazione di 6 portate con abbinamento vini' },
      },
      total: 'Totale',
      totalDetail: '{price} a persona × {people} persone',
      totalEmpty: 'Indica il numero di persone per vedere il totale',
    },
    preview: {
      label: 'Anteprima della tua gift card',
      reviewLabel: 'Ecco la tua gift card',
    },
  },
  footer: {
    area: 'zona di servizio',
    contactsTitle: 'Contatti',
    email: 'chef@example.com',
    phone: '+39 000 000 0000',
    whatsapp: 'Scrivimi su WhatsApp',
    socialTitle: 'Social',
    instagram: '@chef.example',
    instagramUrl: 'https://www.instagram.com/',
    tiktok: '@chef.example',
    tiktokUrl: 'https://www.tiktok.com/',
    copyright: 'Marco Rossi Chef Privato. Tutti i diritti riservati.',
    privacy: 'Privacy',
    legal: '[Dati aziendali da completare: ragione sociale, indirizzo, P.IVA / IDI]',
  },
  privacyPage: {
    eyebrow: 'Privacy',
    title: 'Informativa privacy',
    pending:
      '[Informativa in preparazione: il testo completo sarà pubblicato a breve. Per domande sul trattamento dei tuoi dati scrivi a {email}.]',
  },
  notFound: {
    title: 'Pagina non trovata',
    description: 'La pagina che cerchi non esiste o è stata spostata.',
    backHome: 'Torna alla home',
  },
};
