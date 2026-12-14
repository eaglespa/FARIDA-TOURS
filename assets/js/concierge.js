/* ============================================================================
 * Farida — AI Concierge for FARIDA TOURS
 * ----------------------------------------------------------------------------
 * Client-side only. Vanilla JS, no dependencies, no backend, no API keys.
 *
 * HOW IT IS WIRED UP (build agent):
 *   <link rel="stylesheet" href="assets/css/concierge.css">
 *   <script src="assets/js/concierge.js"
 *           data-knowledge="assets/data/knowledge.json"></script>
 *   (also: data-whatsapp="+20..." may be set on the script tag as a fallback
 *    number; the number in knowledge.json wins when the file loads.)
 *
 * HOW IT WORKS:
 * - When the visitor first opens the panel it FETCHES the knowledge file
 *   (default "/assets/data/knowledge.json", overridable with the
 *   data-knowledge attribute) — the 496 KB file is NOT fetched on page
 *   load, only on first use. Trip names, prices, durations, pickups,
 *   transfers, FAQs and the WhatsApp number ALL come from that file.
 *   NOTHING about any trip is hard-coded in this file: no trip names,
 *   no prices, no times, no WhatsApp number.
 * - Answers are built only from the knowledge base. If the knowledge base
 *   does not contain the answer, Farida says so (in the visitor's language)
 *   and offers a WhatsApp button. She never invents a price, time or fact.
 * - Booking is a small state machine:
 *     idle -> (book / trip name) -> offer? -> date -> guests -> name/hotel
 *     -> confirm -> WhatsApp (wa.me/<number>?text=<booking>)
 *   "cancel" / "stop" at any step cancels the flow.
 * - Voice input: SpeechRecognition / webkitSpeechRecognition, language taken
 *   from <html lang>. Voice output: speechSynthesis, female voice preferred
 *   (see pickFemaleVoice). Both degrade gracefully to text-only.
 * - UI strings for all 10 site languages live in STRINGS below. Trip answers
 *   come from knowledge.json in the matching language (English fallback).
 *
 * LANGUAGES: en, ar, de, ru, fr, it, pl, nl, es, cs
 * ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Constants — no trip data, no prices, no phone numbers in here.      */
  /* ------------------------------------------------------------------ */

  var SUPPORTED_LANGS = ['en', 'ar', 'de', 'ru', 'fr', 'it', 'pl', 'nl', 'es', 'cs'];
  var DEFAULT_KNOWLEDGE_URL = '/assets/data/knowledge.json'; // root-relative:
  // every page (/, /trips/, /ar/trips/…) fetches the same file, never a
  // relative path that 404s from a nested page.

  // Page language ("ar") -> speech-recognition / TTS language tag.
  var LANG_TO_SPEECH = {
    en: 'en-US', ar: 'ar-EG', de: 'de-DE', ru: 'ru-RU', fr: 'fr-FR',
    it: 'it-IT', pl: 'pl-PL', nl: 'nl-NL', es: 'es-ES', cs: 'cs-CZ'
  };

  // Words for "tomorrow", per language (best effort; ISO dates preferred).
  var TOMORROW_WORDS = {
    en: ['tomorrow'], ar: ['غدا', 'غداً'], de: ['morgen'], ru: ['завтра'],
    fr: ['demain'], it: ['domani'], pl: ['jutro'], nl: ['morgen'],
    es: ['manana', 'mañana'], cs: ['zítra', 'zitra']
  };

  /* ------------------------------------------------------------------ */
  /* UI strings — one entry per language for every string the visitor    */
  /* sees. Trip answers are NOT here; they come from knowledge.json.     */
  /* ------------------------------------------------------------------ */

  var STRINGS = {
    en: {
      title: 'Farida — your travel assistant',
      greeting: 'Hello! I am Farida, your travel assistant. How can I help you today? You can ask about trips, prices, transfers — or say "book" to start a booking.',
      placeholder: 'Type your message…',
      listening: 'Listening…',
      didntCatch: "I didn't catch that — could you type it instead?",
      dontKnow: "I don't know that yet — let me connect you with our team on WhatsApp.",
      connectWhatsApp: 'Chat on WhatsApp',
      resting: 'Farida is resting right now — please contact our team on WhatsApp and we will help you right away.',
      micUnsupported: "Voice input isn't supported in this browser — you can type instead.",
      voiceDefaultNote: 'Voice note: using the default voice for this language.',
      openChat: 'Open chat with Farida',
      closeChat: 'Close chat',
      send: 'Send',
      mic: 'Voice input',
      speakerOn: 'Turn voice off',
      speakerOff: 'Turn voice on',
      askTrip: 'Which trip would you like to book?',
      askTripAgain: "I couldn't find that trip — which trip would you like to book?",
      askTripConfirm: 'Would you like to book {trip}?',
      askDate: 'Which date would you like? For example 2026-12-20.',
      askDateAgain: "I couldn't read that date — please use a date like 2026-12-20.",
      askGuests: 'How many guests will be travelling?',
      askGuestsAgain: 'Please tell me the number of guests — for example 2.',
      askName: 'What is your name, and which hotel are you staying at?',
      confirmIntro: 'Here is your booking summary:',
      confirmQuestion: 'Is this correct? Please answer Yes or No.',
      yes: 'Yes',
      no: 'No',
      bookingOpening: 'Great! Opening WhatsApp to send your booking…',
      bookingCancelled: 'No problem — your booking was cancelled. Is there anything else I can help with?',
      maybeLater: 'No problem — let me know any time you would like to book.',
      bookOffer: 'Would you like to book this trip?',
      tplTripInfo: '{name} — from {price} {currency}, {duration}. {short}',
      tplPrice: '{name} costs from {price} {currency}.',
      tplDuration: '{name} lasts {duration}.',
      tplPickup: 'Pickup for {name}: {pickup}',
      tplTransfer: '{route} — from {price} {currency}. {note}',
      tplTripsIntro: 'Here are our trips:',
      tplCategoryIntro: 'Trips in {category}:',
      tplPricesIntro: 'Our prices (from, per person):',
      tplTransfersIntro: 'Our transfers:',
      tplTransfersMore: '…and {n} more routes — ask me for a specific place.',
      summaryTrip: 'Trip',
      summaryDate: 'Date',
      summaryGuests: 'Guests',
      summaryName: 'Name / Hotel',
      chipTrips: 'Show trips',
      chipTransfers: 'Transfers',
      chipCancellation: 'Cancellation'
    },
    ar: {
      title: 'فريدة — مساعدتك في السفر',
      greeting: 'مرحباً! أنا فريدة، مساعدتك في السفر. كيف يمكنني مساعدتك اليوم؟ يمكنك السؤال عن الرحلات والأسعار والمواصلات — أو قل "احجز" لبدء الحجز.',
      placeholder: 'اكتب رسالتك…',
      listening: 'أستمع…',
      didntCatch: 'لم أسمعك جيداً — هل يمكنك كتابتها؟',
      dontKnow: 'لا أعرف ذلك بعد — دعني أوصلك بفريقنا على واتساب.',
      connectWhatsApp: 'تحدث معنا على واتساب',
      resting: 'فريدة تستريح الآن — يرجى التواصل مع فريقنا على واتساب وسنساعدك فوراً.',
      micUnsupported: 'الإدخال الصوتي غير مدعوم في هذا المتصفح — يمكنك الكتابة بدلاً من ذلك.',
      voiceDefaultNote: 'ملاحظة صوتية: يتم استخدام الصوت الافتراضي لهذه اللغة.',
      openChat: 'افتح المحادثة مع فريدة',
      closeChat: 'أغلق المحادثة',
      send: 'إرسال',
      mic: 'إدخال صوتي',
      speakerOn: 'إيقاف الصوت',
      speakerOff: 'تشغيل الصوت',
      askTrip: 'أي رحلة تريد أن تحجز؟',
      askTripAgain: 'لم أجد هذه الرحلة — أي رحلة تريد أن تحجز؟',
      askTripConfirm: 'هل تريد حجز {trip}؟',
      askDate: 'ما التاريخ الذي تريده؟ مثال: 2026-12-20.',
      askDateAgain: 'لم أستطع قراءة هذا التاريخ — يرجى استخدام تاريخ مثل 2026-12-20.',
      askGuests: 'كم عدد الضيوف المسافرين؟',
      askGuestsAgain: 'يرجى إخباري بعدد الضيوف — مثال: 2.',
      askName: 'ما اسمك، وفي أي فندق تقيم؟',
      confirmIntro: 'إليك ملخص حجزك:',
      confirmQuestion: 'هل هذا صحيح؟ يرجى الإجابة بنعم أو لا.',
      yes: 'نعم',
      no: 'لا',
      bookingOpening: 'رائع! سأفتح واتساب لإرسال حجزك…',
      bookingCancelled: 'لا مشكلة — تم إلغاء الحجز. هل يمكنني مساعدتك بشيء آخر؟',
      maybeLater: 'لا مشكلة — أخبرني في أي وقت عندما تريد الحجز.',
      bookOffer: 'هل تريد حجز هذه الرحلة؟',
      tplTripInfo: '{name} — تبدأ من {price} {currency}، المدة {duration}. {short}',
      tplPrice: 'سعر {name} يبدأ من {price} {currency}.',
      tplDuration: 'مدة {name} هي {duration}.',
      tplPickup: 'الاستقبال لرحلة {name}: {pickup}',
      tplTransfer: '{route} — تبدأ من {price} {currency}. {note}',
      tplTripsIntro: 'إليك رحلاتنا:',
      tplCategoryIntro: 'رحلات {category}:',
      tplPricesIntro: 'أسعارنا (تبدأ من، للشخص الواحد):',
      tplTransfersIntro: 'مواصلاتنا:',
      tplTransfersMore: '…و{n} وجهة أخرى — اسألني عن مكان محدد.',
      summaryTrip: 'الرحلة',
      summaryDate: 'التاريخ',
      summaryGuests: 'الضيوف',
      summaryName: 'الاسم / الفندق',
      chipTrips: 'عرض الرحلات',
      chipTransfers: 'المواصلات',
      chipCancellation: 'الإلغاء'
    },
    de: {
      title: 'Farida — Ihre Reiseassistentin',
      greeting: 'Hallo! Ich bin Farida, Ihre Reiseassistentin. Wie kann ich Ihnen heute helfen? Fragen Sie nach Ausflügen, Preisen oder Transfers — oder sagen Sie „buchen“, um eine Buchung zu starten.',
      placeholder: 'Nachricht schreiben…',
      listening: 'Ich höre zu…',
      didntCatch: 'Das habe ich nicht verstanden — könnten Sie es bitte tippen?',
      dontKnow: 'Das weiß ich noch nicht — ich verbinde Sie mit unserem Team auf WhatsApp.',
      connectWhatsApp: 'Auf WhatsApp chatten',
      resting: 'Farida ruht sich gerade aus — bitte kontaktieren Sie unser Team auf WhatsApp, wir helfen Ihnen sofort weiter.',
      micUnsupported: 'Spracheingabe wird in diesem Browser nicht unterstützt — Sie können tippen.',
      voiceDefaultNote: 'Hinweis: Es wird die Standardstimme für diese Sprache verwendet.',
      openChat: 'Chat mit Farida öffnen',
      closeChat: 'Chat schließen',
      send: 'Senden',
      mic: 'Spracheingabe',
      speakerOn: 'Stimme ausschalten',
      speakerOff: 'Stimme einschalten',
      askTrip: 'Welchen Ausflug möchten Sie buchen?',
      askTripAgain: 'Diesen Ausflug konnte ich nicht finden — welchen Ausflug möchten Sie buchen?',
      askTripConfirm: 'Möchten Sie {trip} buchen?',
      askDate: 'Welches Datum möchten Sie? Zum Beispiel 2026-12-20.',
      askDateAgain: 'Dieses Datum konnte ich nicht lesen — bitte verwenden Sie ein Datum wie 2026-12-20.',
      askGuests: 'Wie viele Gäste reisen mit?',
      askGuestsAgain: 'Bitte nennen Sie mir die Anzahl der Gäste — zum Beispiel 2.',
      askName: 'Wie heißen Sie, und in welchem Hotel wohnen Sie?',
      confirmIntro: 'Hier ist Ihre Buchungsübersicht:',
      confirmQuestion: 'Ist das korrekt? Bitte antworten Sie mit Ja oder Nein.',
      yes: 'Ja',
      no: 'Nein',
      bookingOpening: 'Wunderbar! Ich öffne WhatsApp, um Ihre Buchung zu senden…',
      bookingCancelled: 'Kein Problem — Ihre Buchung wurde abgebrochen. Kann ich sonst noch helfen?',
      maybeLater: 'Kein Problem — sagen Sie einfach Bescheid, wenn Sie buchen möchten.',
      bookOffer: 'Möchten Sie diesen Ausflug buchen?',
      tplTripInfo: '{name} — ab {price} {currency}, {duration}. {short}',
      tplPrice: '{name} kostet ab {price} {currency}.',
      tplDuration: '{name} dauert {duration}.',
      tplPickup: 'Abholung für {name}: {pickup}',
      tplTransfer: '{route} — ab {price} {currency}. {note}',
      tplTripsIntro: 'Hier sind unsere Ausflüge:',
      tplCategoryIntro: 'Ausflüge in {category}:',
      tplPricesIntro: 'Unsere Preise (ab, pro Person):',
      tplTransfersIntro: 'Unsere Transfers:',
      tplTransfersMore: '…und {n} weitere Routen — frag mich nach einem bestimmten Ort.',
      summaryTrip: 'Ausflug',
      summaryDate: 'Datum',
      summaryGuests: 'Gäste',
      summaryName: 'Name / Hotel',
      chipTrips: 'Ausflüge zeigen',
      chipTransfers: 'Transfers',
      chipCancellation: 'Stornierung'
    },
    ru: {
      title: 'Фарида — ваш помощник в путешествиях',
      greeting: 'Здравствуйте! Я Фарида, ваш помощник в путешествиях. Чем я могу помочь сегодня? Спросите о поездках, ценах или трансферах — или скажите «забронировать», чтобы начать бронирование.',
      placeholder: 'Введите сообщение…',
      listening: 'Слушаю…',
      didntCatch: 'Я не расслышала — не могли бы вы написать это?',
      dontKnow: 'Я пока этого не знаю — позвольте соединить вас с нашей командой в WhatsApp.',
      connectWhatsApp: 'Написать в WhatsApp',
      resting: 'Фарида сейчас отдыхает — пожалуйста, свяжитесь с нашей командой в WhatsApp, и мы сразу поможем.',
      micUnsupported: 'Голосовой ввод не поддерживается в этом браузере — вы можете написать сообщение.',
      voiceDefaultNote: 'Примечание: используется голос по умолчанию для этого языка.',
      openChat: 'Открыть чат с Фаридой',
      closeChat: 'Закрыть чат',
      send: 'Отправить',
      mic: 'Голосовой ввод',
      speakerOn: 'Выключить голос',
      speakerOff: 'Включить голос',
      askTrip: 'Какую поездку вы хотите забронировать?',
      askTripAgain: 'Я не нашла такую поездку — какую поездку вы хотите забронировать?',
      askTripConfirm: 'Хотите забронировать: {trip}?',
      askDate: 'На какую дату? Например, 2026-12-20.',
      askDateAgain: 'Я не смогла прочитать эту дату — пожалуйста, укажите дату, например 2026-12-20.',
      askGuests: 'Сколько гостей поедет?',
      askGuestsAgain: 'Пожалуйста, укажите количество гостей — например, 2.',
      askName: 'Как вас зовут и в каком отеле вы остановились?',
      confirmIntro: 'Вот краткая информация о вашем бронировании:',
      confirmQuestion: 'Всё верно? Пожалуйста, ответьте «Да» или «Нет».',
      yes: 'Да',
      no: 'Нет',
      bookingOpening: 'Отлично! Открываю WhatsApp, чтобы отправить ваше бронирование…',
      bookingCancelled: 'Ничего страшного — бронирование отменено. Могу ли я помочь с чем-то ещё?',
      maybeLater: 'Ничего страшного — сообщите, когда захотите забронировать.',
      bookOffer: 'Хотите забронировать эту поездку?',
      tplTripInfo: '{name} — от {price} {currency}, {duration}. {short}',
      tplPrice: '{name} стоит от {price} {currency}.',
      tplDuration: '{name} длится {duration}.',
      tplPickup: 'Трансфер для «{name}»: {pickup}',
      tplTransfer: '{route} — от {price} {currency}. {note}',
      tplTripsIntro: 'Вот наши поездки:',
      tplCategoryIntro: 'Поездки: {category}:',
      tplPricesIntro: 'Наши цены (от, с человека):',
      tplTransfersIntro: 'Наши трансферы:',
      tplTransfersMore: '…и ещё {n} маршрутов — спросите о конкретном месте.',
      summaryTrip: 'Поездка',
      summaryDate: 'Дата',
      summaryGuests: 'Гости',
      summaryName: 'Имя / Отель',
      chipTrips: 'Показать поездки',
      chipTransfers: 'Трансферы',
      chipCancellation: 'Отмена'
    },
    fr: {
      title: 'Farida — votre assistante voyage',
      greeting: 'Bonjour ! Je suis Farida, votre assistante voyage. Comment puis-je vous aider aujourd’hui ? Demandez-moi nos excursions, nos prix, nos transferts — ou dites « réserver » pour commencer une réservation.',
      placeholder: 'Écrivez votre message…',
      listening: 'J’écoute…',
      didntCatch: 'Je n’ai pas bien compris — pourriez-vous l’écrire ?',
      dontKnow: 'Je ne sais pas encore — laissez-moi vous mettre en contact avec notre équipe sur WhatsApp.',
      connectWhatsApp: 'Discuter sur WhatsApp',
      resting: 'Farida se repose en ce moment — veuillez contacter notre équipe sur WhatsApp, nous vous aiderons tout de suite.',
      micUnsupported: 'La saisie vocale n’est pas prise en charge par ce navigateur — vous pouvez écrire.',
      voiceDefaultNote: 'Note : utilisation de la voix par défaut pour cette langue.',
      openChat: 'Ouvrir le chat avec Farida',
      closeChat: 'Fermer le chat',
      send: 'Envoyer',
      mic: 'Saisie vocale',
      speakerOn: 'Couper la voix',
      speakerOff: 'Activer la voix',
      askTrip: 'Quelle excursion souhaitez-vous réserver ?',
      askTripAgain: 'Je n’ai pas trouvé cette excursion — laquelle souhaitez-vous réserver ?',
      askTripConfirm: 'Souhaitez-vous réserver {trip} ?',
      askDate: 'Quelle date souhaitez-vous ? Par exemple 2026-12-20.',
      askDateAgain: 'Je n’ai pas compris cette date — veuillez utiliser une date comme 2026-12-20.',
      askGuests: 'Combien de voyageurs serez-vous ?',
      askGuestsAgain: 'Veuillez m’indiquer le nombre de voyageurs — par exemple 2.',
      askName: 'Quel est votre nom, et dans quel hôtel séjournez-vous ?',
      confirmIntro: 'Voici le récapitulatif de votre réservation :',
      confirmQuestion: 'Est-ce correct ? Veuillez répondre Oui ou Non.',
      yes: 'Oui',
      no: 'Non',
      bookingOpening: 'Parfait ! J’ouvre WhatsApp pour envoyer votre réservation…',
      bookingCancelled: 'Pas de problème — votre réservation a été annulée. Puis-je vous aider autrement ?',
      maybeLater: 'Pas de problème — dites-le-moi quand vous voudrez réserver.',
      bookOffer: 'Souhaitez-vous réserver cette excursion ?',
      tplTripInfo: '{name} — à partir de {price} {currency}, {duration}. {short}',
      tplPrice: '{name} coûte à partir de {price} {currency}.',
      tplDuration: '{name} dure {duration}.',
      tplPickup: 'Prise en charge pour {name} : {pickup}',
      tplTransfer: '{route} — à partir de {price} {currency}. {note}',
      tplTripsIntro: 'Voici nos excursions :',
      tplCategoryIntro: 'Excursions : {category} :',
      tplPricesIntro: 'Nos prix (à partir de, par personne) :',
      tplTransfersIntro: 'Nos transferts :',
      tplTransfersMore: '…et {n} autres trajets — demandez-moi un lieu précis.',
      summaryTrip: 'Excursion',
      summaryDate: 'Date',
      summaryGuests: 'Voyageurs',
      summaryName: 'Nom / Hôtel',
      chipTrips: 'Voir les excursions',
      chipTransfers: 'Transferts',
      chipCancellation: 'Annulation'
    },
    it: {
      title: 'Farida — la tua assistente di viaggio',
      greeting: 'Ciao! Sono Farida, la tua assistente di viaggio. Come posso aiutarti oggi? Chiedimi delle escursioni, dei prezzi, dei trasferimenti — oppure di’ «prenotare» per iniziare una prenotazione.',
      placeholder: 'Scrivi il tuo messaggio…',
      listening: 'Ascolto…',
      didntCatch: 'Non ho capito — potresti scriverlo?',
      dontKnow: 'Non lo so ancora — ti metto in contatto con il nostro team su WhatsApp.',
      connectWhatsApp: 'Chatta su WhatsApp',
      resting: 'Farida sta riposando in questo momento — contatta il nostro team su WhatsApp e ti aiuteremo subito.',
      micUnsupported: 'L’input vocale non è supportato in questo browser — puoi scrivere.',
      voiceDefaultNote: 'Nota: viene usata la voce predefinita per questa lingua.',
      openChat: 'Apri la chat con Farida',
      closeChat: 'Chiudi la chat',
      send: 'Invia',
      mic: 'Input vocale',
      speakerOn: 'Disattiva la voce',
      speakerOff: 'Attiva la voce',
      askTrip: 'Quale escursione vuoi prenotare?',
      askTripAgain: 'Non ho trovato questa escursione — quale vuoi prenotare?',
      askTripConfirm: 'Vuoi prenotare {trip}?',
      askDate: 'Quale data preferisci? Ad esempio 2026-12-20.',
      askDateAgain: 'Non sono riuscita a leggere questa data — usa una data come 2026-12-20.',
      askGuests: 'Quanti ospiti viaggeranno?',
      askGuestsAgain: 'Dimmi il numero degli ospiti — ad esempio 2.',
      askName: 'Come ti chiami e in quale hotel soggiorni?',
      confirmIntro: 'Ecco il riepilogo della tua prenotazione:',
      confirmQuestion: 'È corretto? Rispondi Sì o No.',
      yes: 'Sì',
      no: 'No',
      bookingOpening: 'Ottimo! Apro WhatsApp per inviare la tua prenotazione…',
      bookingCancelled: 'Nessun problema — la prenotazione è stata annullata. Posso aiutarti con altro?',
      maybeLater: 'Nessun problema — fammelo sapere quando vuoi prenotare.',
      bookOffer: 'Vuoi prenotare questa escursione?',
      tplTripInfo: '{name} — da {price} {currency}, {duration}. {short}',
      tplPrice: '{name} costa da {price} {currency}.',
      tplDuration: '{name} dura {duration}.',
      tplPickup: 'Ritiro per {name}: {pickup}',
      tplTransfer: '{route} — da {price} {currency}. {note}',
      tplTripsIntro: 'Ecco le nostre escursioni:',
      tplCategoryIntro: 'Escursioni: {category}:',
      tplPricesIntro: 'I nostri prezzi (da, a persona):',
      tplTransfersIntro: 'I nostri trasferimenti:',
      tplTransfersMore: '…e altri {n} percorsi — chiedimi un luogo specifico.',
      summaryTrip: 'Escursione',
      summaryDate: 'Data',
      summaryGuests: 'Ospiti',
      summaryName: 'Nome / Hotel',
      chipTrips: 'Mostra le escursioni',
      chipTransfers: 'Trasferimenti',
      chipCancellation: 'Cancellazione'
    },
    pl: {
      title: 'Farida — Twoja asystentka podróży',
      greeting: 'Cześć! Jestem Farida, Twoja asystentka podróży. Jak mogę dziś pomóc? Zapytaj o wycieczki, ceny lub transfery — albo powiedz „zarezerwować”, aby rozpocząć rezerwację.',
      placeholder: 'Napisz wiadomość…',
      listening: 'Słucham…',
      didntCatch: 'Nie dosłyszałam — czy możesz to napisać?',
      dontKnow: 'Tego jeszcze nie wiem — połączę Cię z naszym zespołem na WhatsApp.',
      connectWhatsApp: 'Czat na WhatsApp',
      resting: 'Farida teraz odpoczywa — skontaktuj się z naszym zespołem na WhatsApp, a od razu Ci pomożemy.',
      micUnsupported: 'Wprowadzanie głosowe nie jest obsługiwane w tej przeglądarce — możesz pisać.',
      voiceDefaultNote: 'Uwaga: używany jest domyślny głos dla tego języka.',
      openChat: 'Otwórz czat z Faridą',
      closeChat: 'Zamknij czat',
      send: 'Wyślij',
      mic: 'Wprowadzanie głosowe',
      speakerOn: 'Wyłącz głos',
      speakerOff: 'Włącz głos',
      askTrip: 'Którą wycieczkę chcesz zarezerwować?',
      askTripAgain: 'Nie znalazłam takiej wycieczki — którą chcesz zarezerwować?',
      askTripConfirm: 'Czy chcesz zarezerwować: {trip}?',
      askDate: 'Na który dzień? Na przykład 2026-12-20.',
      askDateAgain: 'Nie mogłam odczytać tej daty — podaj datę, na przykład 2026-12-20.',
      askGuests: 'Ilu będzie gości?',
      askGuestsAgain: 'Podaj liczbę gości — na przykład 2.',
      askName: 'Jak masz na imię i w jakim hotelu się zatrzymałeś?',
      confirmIntro: 'Oto podsumowanie Twojej rezerwacji:',
      confirmQuestion: 'Czy wszystko się zgadza? Odpowiedz Tak lub Nie.',
      yes: 'Tak',
      no: 'Nie',
      bookingOpening: 'Świetnie! Otwieram WhatsApp, aby wysłać Twoją rezerwację…',
      bookingCancelled: 'Nie ma problemu — rezerwacja została anulowana. Czy mogę pomóc w czymś innym?',
      maybeLater: 'Nie ma problemu — daj znać, kiedy będziesz chciał zarezerwować.',
      bookOffer: 'Czy chcesz zarezerwować tę wycieczkę?',
      tplTripInfo: '{name} — od {price} {currency}, {duration}. {short}',
      tplPrice: '{name} kosztuje od {price} {currency}.',
      tplDuration: '{name} trwa {duration}.',
      tplPickup: 'Odbiór na wycieczkę {name}: {pickup}',
      tplTransfer: '{route} — od {price} {currency}. {note}',
      tplTripsIntro: 'Oto nasze wycieczki:',
      tplCategoryIntro: 'Wycieczki: {category}:',
      tplPricesIntro: 'Nasze ceny (od, za osobę):',
      tplTransfersIntro: 'Nasze transfery:',
      tplTransfersMore: '…i {n} kolejnych tras — zapytaj mnie o konkretne miejsce.',
      summaryTrip: 'Wycieczka',
      summaryDate: 'Data',
      summaryGuests: 'Goście',
      summaryName: 'Imię / Hotel',
      chipTrips: 'Pokaż wycieczki',
      chipTransfers: 'Transfery',
      chipCancellation: 'Anulowanie'
    },
    nl: {
      title: 'Farida — je reisassistente',
      greeting: 'Hallo! Ik ben Farida, je reisassistente. Hoe kan ik je vandaag helpen? Vraag naar excursies, prijzen of transfers — of zeg «boeken» om een boeking te starten.',
      placeholder: 'Typ je bericht…',
      listening: 'Ik luister…',
      didntCatch: 'Dat heb ik niet verstaan — kun je het typen?',
      dontKnow: 'Dat weet ik nog niet — ik breng je in contact met ons team op WhatsApp.',
      connectWhatsApp: 'Chat op WhatsApp',
      resting: 'Farida rust nu even uit — neem contact op met ons team op WhatsApp, dan helpen we je meteen.',
      micUnsupported: 'Spraakinvoer wordt niet ondersteund in deze browser — je kunt typen.',
      voiceDefaultNote: 'Opmerking: de standaardstem voor deze taal wordt gebruikt.',
      openChat: 'Chat met Farida openen',
      closeChat: 'Chat sluiten',
      send: 'Verzenden',
      mic: 'Spraakinvoer',
      speakerOn: 'Stem uitschakelen',
      speakerOff: 'Stem inschakelen',
      askTrip: 'Welke excursie wil je boeken?',
      askTripAgain: 'Die excursie kon ik niet vinden — welke wil je boeken?',
      askTripConfirm: 'Wil je {trip} boeken?',
      askDate: 'Welke datum wil je? Bijvoorbeeld 2026-12-20.',
      askDateAgain: 'Die datum kon ik niet lezen — gebruik een datum zoals 2026-12-20.',
      askGuests: 'Met hoeveel gasten reis je?',
      askGuestsAgain: 'Vertel me het aantal gasten — bijvoorbeeld 2.',
      askName: 'Wat is je naam, en in welk hotel verblijf je?',
      confirmIntro: 'Hier is het overzicht van je boeking:',
      confirmQuestion: 'Klopt dit? Antwoord Ja of Nee.',
      yes: 'Ja',
      no: 'Nee',
      bookingOpening: 'Geweldig! Ik open WhatsApp om je boeking te versturen…',
      bookingCancelled: 'Geen probleem — je boeking is geannuleerd. Kan ik nog ergens mee helpen?',
      maybeLater: 'Geen probleem — laat het me weten wanneer je wilt boeken.',
      bookOffer: 'Wil je deze excursie boeken?',
      tplTripInfo: '{name} — vanaf {price} {currency}, {duration}. {short}',
      tplPrice: '{name} kost vanaf {price} {currency}.',
      tplDuration: '{name} duurt {duration}.',
      tplPickup: 'Ophalen voor {name}: {pickup}',
      tplTransfer: '{route} — vanaf {price} {currency}. {note}',
      tplTripsIntro: 'Dit zijn onze excursies:',
      tplCategoryIntro: 'Excursies: {category}:',
      tplPricesIntro: 'Onze prijzen (vanaf, per persoon):',
      tplTransfersIntro: 'Onze transfers:',
      tplTransfersMore: '…en nog {n} routes — vraag me naar een specifieke plaats.',
      summaryTrip: 'Excursie',
      summaryDate: 'Datum',
      summaryGuests: 'Gasten',
      summaryName: 'Naam / Hotel',
      chipTrips: 'Toon excursies',
      chipTransfers: 'Transfers',
      chipCancellation: 'Annulering'
    },
    es: {
      title: 'Farida — tu asistente de viajes',
      greeting: '¡Hola! Soy Farida, tu asistente de viajes. ¿Cómo puedo ayudarte hoy? Pregúntame por excursiones, precios o traslados — o di «reservar» para empezar una reserva.',
      placeholder: 'Escribe tu mensaje…',
      listening: 'Escuchando…',
      didntCatch: 'No te he entendido — ¿podrías escribirlo?',
      dontKnow: 'Eso aún no lo sé — déjame ponerte en contacto con nuestro equipo en WhatsApp.',
      connectWhatsApp: 'Chatear en WhatsApp',
      resting: 'Farida está descansando ahora mismo — contacta con nuestro equipo en WhatsApp y te ayudaremos enseguida.',
      micUnsupported: 'La entrada de voz no es compatible con este navegador — puedes escribir.',
      voiceDefaultNote: 'Nota: se está usando la voz predeterminada para este idioma.',
      openChat: 'Abrir el chat con Farida',
      closeChat: 'Cerrar el chat',
      send: 'Enviar',
      mic: 'Entrada de voz',
      speakerOn: 'Apagar la voz',
      speakerOff: 'Encender la voz',
      askTrip: '¿Qué excursión quieres reservar?',
      askTripAgain: 'No encontré esa excursión — ¿cuál quieres reservar?',
      askTripConfirm: '¿Quieres reservar {trip}?',
      askDate: '¿Qué fecha quieres? Por ejemplo 2026-12-20.',
      askDateAgain: 'No pude leer esa fecha — usa una fecha como 2026-12-20.',
      askGuests: '¿Cuántos huéspedes viajarán?',
      askGuestsAgain: 'Dime el número de huéspedes — por ejemplo 2.',
      askName: '¿Cómo te llamas y en qué hotel te alojas?',
      confirmIntro: 'Este es el resumen de tu reserva:',
      confirmQuestion: '¿Es correcto? Responde Sí o No.',
      yes: 'Sí',
      no: 'No',
      bookingOpening: '¡Genial! Abro WhatsApp para enviar tu reserva…',
      bookingCancelled: 'No pasa nada — tu reserva fue cancelada. ¿Puedo ayudarte con algo más?',
      maybeLater: 'No pasa nada — avísame cuando quieras reservar.',
      bookOffer: '¿Quieres reservar esta excursión?',
      tplTripInfo: '{name} — desde {price} {currency}, {duration}. {short}',
      tplPrice: '{name} cuesta desde {price} {currency}.',
      tplDuration: '{name} dura {duration}.',
      tplPickup: 'Recogida para {name}: {pickup}',
      tplTransfer: '{route} — desde {price} {currency}. {note}',
      tplTripsIntro: 'Estas son nuestras excursiones:',
      tplCategoryIntro: 'Excursiones: {category}:',
      tplPricesIntro: 'Nuestros precios (desde, por persona):',
      tplTransfersIntro: 'Nuestros traslados:',
      tplTransfersMore: '…y {n} rutas más — pregúntame por un lugar concreto.',
      summaryTrip: 'Excursión',
      summaryDate: 'Fecha',
      summaryGuests: 'Huéspedes',
      summaryName: 'Nombre / Hotel',
      chipTrips: 'Ver excursiones',
      chipTransfers: 'Traslados',
      chipCancellation: 'Cancelación'
    },
    cs: {
      title: 'Farida — vaše cestovní asistentka',
      greeting: 'Dobrý den! Jsem Farida, vaše cestovní asistentka. Jak vám dnes mohu pomoci? Zeptejte se na výlety, ceny nebo transfery — nebo řekněte „rezervovat“ a začneme rezervaci.',
      placeholder: 'Napište zprávu…',
      listening: 'Poslouchám…',
      didntCatch: 'Nerozuměla jsem — mohli byste to napsat?',
      dontKnow: 'To zatím nevím — spojím vás s naším týmem na WhatsApp.',
      connectWhatsApp: 'Napsat na WhatsApp',
      resting: 'Farida si právě odpočívá — kontaktujte prosím náš tým na WhatsApp a hned vám pomůžeme.',
      micUnsupported: 'Hlasový vstup není v tomto prohlížeči podporován — můžete psát.',
      voiceDefaultNote: 'Poznámka: používá se výchozí hlas pro tento jazyk.',
      openChat: 'Otevřít chat s Faridou',
      closeChat: 'Zavřít chat',
      send: 'Odeslat',
      mic: 'Hlasový vstup',
      speakerOn: 'Vypnout hlas',
      speakerOff: 'Zapnout hlas',
      askTrip: 'Který výlet chcete rezervovat?',
      askTripAgain: 'Tento výlet jsem nenašla — který chcete rezervovat?',
      askTripConfirm: 'Chcete rezervovat {trip}?',
      askDate: 'Které datum si přejete? Například 2026-12-20.',
      askDateAgain: 'Toto datum jsem nepřečetla — použijte prosím datum jako 2026-12-20.',
      askGuests: 'Kolik hostů pojede?',
      askGuestsAgain: 'Sdělte mi prosím počet hostů — například 2.',
      askName: 'Jak se jmenujete a ve kterém hotelu bydlíte?',
      confirmIntro: 'Zde je shrnutí vaší rezervace:',
      confirmQuestion: 'Je to správně? Odpovězte prosím Ano nebo Ne.',
      yes: 'Ano',
      no: 'Ne',
      bookingOpening: 'Skvělé! Otevírám WhatsApp, abych odeslala vaši rezervaci…',
      bookingCancelled: 'Žádný problém — rezervace byla zrušena. Mohu pomoci s něčím jiným?',
      maybeLater: 'Žádný problém — dejte mi vědět, až budete chtít rezervovat.',
      bookOffer: 'Chcete si tento výlet rezervovat?',
      tplTripInfo: '{name} — od {price} {currency}, {duration}. {short}',
      tplPrice: '{name} stojí od {price} {currency}.',
      tplDuration: '{name} trvá {duration}.',
      tplPickup: 'Vyzvednutí na výlet {name}: {pickup}',
      tplTransfer: '{route} — od {price} {currency}. {note}',
      tplTripsIntro: 'Zde jsou naše výlety:',
      tplCategoryIntro: 'Výlety: {category}:',
      tplPricesIntro: 'Naše ceny (od, za osobu):',
      tplTransfersIntro: 'Naše transfery:',
      tplTransfersMore: '…a dalších {n} tras — zeptejte se mě na konkrétní místo.',
      summaryTrip: 'Výlet',
      summaryDate: 'Datum',
      summaryGuests: 'Hosté',
      summaryName: 'Jméno / Hotel',
      chipTrips: 'Zobrazit výlety',
      chipTransfers: 'Transfery',
      chipCancellation: 'Zrušení'
    }
  };

  /* ------------------------------------------------------------------ */
  /* Intent keywords — generic words only (never trip names).            */
  /* Matching is done against knowledge-base entries for trip names.     */
  /* ------------------------------------------------------------------ */

  var INTENT_WORDS = {
    book: {
      en: ['book', 'booking', 'reserve', 'reservation', 'i want to go', 'i would like to go'],
      ar: ['احجز', 'حجز', 'اريد احجز', 'أريد أن أحجز', 'احجز لي'],
      de: ['buchen', 'buchung', 'reservieren', 'reservierung'],
      ru: ['забронировать', 'бронировать', 'бронь', 'бронирование'],
      fr: ['réserver', 'reserver', 'réservation', 'reservation'],
      it: ['prenotare', 'prenotazione', 'prenota'],
      pl: ['zarezerwować', 'rezerwacja', 'rezerwować', 'zarezerwuj'],
      nl: ['boeken', 'boek', 'reserveren', 'boeking', 'reservering'],
      es: ['reservar', 'reserva', 'quiero reservar'],
      cs: ['rezervovat', 'rezervace', 'rezervovat si']
    },
    yes: {
      en: ['yes', 'yeah', 'sure', 'ok', 'okay', 'please do', 'go ahead'],
      ar: ['نعم', 'ايوه', 'أيوه', 'تمام', 'موافق', 'اوك'],
      de: ['ja', 'gerne', 'ok', 'okay'],
      ru: ['да', 'конечно', 'хорошо'],
      fr: ['oui', 'bien sûr', 'd’accord', 'daccord'],
      it: ['sì', 'si', 'certo', 'ok'],
      pl: ['tak', 'jasne', 'ok'],
      nl: ['ja', 'graag', 'ok'],
      es: ['sí', 'si', 'claro', 'vale', 'ok'],
      cs: ['ano', 'jasně', 'jasne', 'ok']
    },
    no: {
      en: ['no', 'nope', 'not now', 'no thanks'],
      ar: ['لا', 'ليس الان', 'لا شكرا'],
      de: ['nein', 'nicht jetzt'],
      ru: ['нет', 'не сейчас'],
      fr: ['non', 'pas maintenant'],
      it: ['no', 'non ora'],
      pl: ['nie', 'nie teraz'],
      nl: ['nee', 'niet nu'],
      es: ['no', 'ahora no'],
      cs: ['ne', 'teď ne']
    },
    cancel: {
      en: ['cancel', 'stop', 'never mind', 'forget it'],
      ar: ['الغاء', 'إلغاء', 'توقف', 'الغي'],
      de: ['abbrechen', 'stornieren', 'stop'],
      ru: ['отмена', 'отменить', 'стоп'],
      fr: ['annuler', 'arrêter', 'stop'],
      it: ['annulla', 'annullare', 'cancellare', 'stop'],
      pl: ['anuluj', 'anulować', 'stop'],
      nl: ['annuleren', 'stop'],
      es: ['cancelar', 'cancelar la reserva', 'para'],
      cs: ['zrušit', 'zrusit', 'zrušení', 'stop']
    },
    greeting: {
      en: ['hello', 'hi', 'hey', 'good morning', 'good afternoon', 'good evening'],
      ar: ['مرحبا', 'السلام', 'اهلا', 'أهلا', 'صباح الخير', 'مساء الخير'],
      de: ['hallo', 'guten tag', 'guten morgen', 'guten abend'],
      ru: ['привет', 'здравствуйте', 'добрый день', 'доброе утро'],
      fr: ['bonjour', 'salut', 'bonsoir'],
      it: ['ciao', 'buongiorno', 'buonasera', 'salve'],
      pl: ['cześć', 'dzien dobry', 'dzień dobry', 'witaj'],
      nl: ['hallo', 'goedemorgen', 'goedemiddag', 'goedenavond'],
      es: ['hola', 'buenos días', 'buenas tardes', 'buenas noches'],
      cs: ['ahoj', 'dobrý den', 'dobry den', 'zdravím']
    },
    price: {
      en: ['price', 'cost', 'how much', 'much does', 'cheap', 'expensive'],
      ar: ['سعر', 'الاسعار', 'الأسعار', 'كم سعر', 'تكلفة', 'بكم'],
      de: ['preis', 'kostet', 'kosten', 'wie viel'],
      ru: ['цена', 'стоимость', 'сколько стоит', 'сколько'],
      fr: ['prix', 'combien', 'coûte', 'coute'],
      it: ['prezzo', 'quanto costa', 'costa', 'costi'],
      pl: ['cena', 'koszt', 'ile kosztuje', 'ile'],
      nl: ['prijs', 'kosten', 'hoeveel', 'kost'],
      es: ['precio', 'cuánto cuesta', 'cuanto cuesta', 'cuesta', 'cuánto'],
      cs: ['cena', 'kolik stojí', 'kolik', 'stojí']
    },
    duration: {
      en: ['how long', 'duration', 'how many hours', 'long does it take'],
      ar: ['المدة', 'كم ساعة', 'مدة الرحلة', 'كم تستغرق'],
      de: ['dauer', 'wie lange', 'wie viele stunden'],
      ru: ['длительность', 'сколько длится', 'сколько часов'],
      fr: ['durée', 'duree', 'combien de temps', 'combien dheures'],
      it: ['durata', 'quanto dura', 'quante ore'],
      pl: ['czas trwania', 'jak długo', 'ile trwa', 'ile godzin'],
      nl: ['duur', 'hoe lang', 'hoeveel uur'],
      es: ['duración', 'duracion', 'cuánto dura', 'cuanto dura', 'cuántas horas'],
      cs: ['délka', 'delka', 'jak dlouho', 'kolik hodin']
    },
    pickup: {
      en: ['pickup', 'pick up', 'pick me up', 'hotel pickup', 'where do you pick'],
      ar: ['الاستقبال', 'الاستلام', 'من الفندق', 'تاخذونا', 'تأخذونا'],
      de: ['abholung', 'abholen', 'abholung vom hotel'],
      ru: ['заберут', 'трансфер из отеля', 'откуда забираете'],
      fr: ['prise en charge', 'ramassage', 'récupération', 'recuperation'],
      it: ['ritiro', 'prelievo', 'venite a prenderci'],
      pl: ['odbiór', 'odbior', 'odbieracie'],
      nl: ['ophalen', 'ophaal', 'halen jullie op'],
      es: ['recogida', 'recogéis', 'recogeis', 'pasan a buscarnos'],
      cs: ['vyzvednutí', 'vyzvednuti', 'vyzvednete']
    },
    transfer: {
      en: ['transfer', 'airport', 'shuttle', 'taxi', 'ride to hotel', 'from the airport'],
      ar: ['مواصلات', 'نقل', 'المطار', 'توصيل', 'سيارة'],
      de: ['transfer', 'flughafen', 'flughafentransfer'],
      ru: ['трансфер', 'аэропорт', 'трансфер из аэропорта'],
      fr: ['transfert', 'aéroport', 'aeroport', 'navette'],
      it: ['trasferimento', 'aeroporto', 'navetta'],
      pl: ['transfer', 'lotnisko', 'transfer z lotniska'],
      nl: ['transfer', 'luchthaven', 'luchthaventransfer'],
      es: ['traslado', 'aeropuerto', 'traslado al aeropuerto'],
      cs: ['transfer', 'letiště', 'letiste']
    },
    trips: {
      en: ['trips', 'tours', 'excursions', 'show me', 'what trips', 'list', 'things to do', 'activities'],
      ar: ['الرحلات', 'الجولات', 'اعرض', 'ما هي الرحلات', 'الانشطة', 'الأنشطة'],
      de: ['ausflüge', 'ausfluge', 'touren', 'was gibt es', 'angebote'],
      ru: ['экскурсии', 'туры', 'поездки', 'что есть', 'покажите'],
      fr: ['excursions', 'visites', 'que proposez', 'activités', 'activites'],
      it: ['escursioni', 'tour', 'cosa fate', 'attività', 'attivita'],
      pl: ['wycieczki', 'wycieczka', 'co oferujecie', 'atrakcje'],
      nl: ['excursies', 'tours', 'wat bieden jullie', 'activiteiten'],
      es: ['excursiones', 'tours', 'qué hay', 'que hay', 'actividades'],
      cs: ['výlety', 'vylety', 'zájezdy', 'zajezdy', 'co nabízíte', 'co nabizite']
    }
  };

  // Female-voice hints for the TTS voice heuristic (see pickFemaleVoice).
  // Step 1: voice name contains "female". Step 2: name contains one of these
  // well-known female given names / product names. Step 3: language match.
  // Step 4: browser default voice. See knowledge-schema.md for the full note.
  var FEMALE_VOICE_HINTS = [
    'female', 'zira', 'aria', 'jenny', 'samantha', 'katja', 'hortense',
    'elsa', 'alice', 'paulina', 'monica', 'irina', 'zosia', 'susan',
    'karen', 'tessa', 'moira', 'fiona', 'sara', 'anna', 'maria', 'lucia',
    'carmen', 'sofia', 'emma', 'olivia', 'ava', 'mia', 'eva', 'lena',
    'nina', 'julia', 'elena', 'natalia', 'vera', 'google uk english female',
    'google us english female', 'google deutsch female',
    'google francais female', 'google italiano female',
    'google espanol female', 'microsoft zira', 'microsoft aria',
    'microsoft katja', 'microsoft hortense', 'microsoft elsa'
  ];

  /* ------------------------------------------------------------------ */
  /* Pure helpers (no DOM) — also exported for testing.                  */
  /* ------------------------------------------------------------------ */

  function normalizeText(s) {
    return (s || '').toString().toLowerCase()
      // Arabic unification FIRST: NFD decomposes alef-with-hamza, so the
      // letter replacements must run before normalisation.
      .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      // Arabic combining marks (hamza below/above, madda, …): U+064B–U+065F.
      .replace(/[\u064b-\u065f\u0670]/g, '').replace(/ـ/g, '')
      .replace(/[^a-z0-9\u0600-\u06ff\s]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }

  function pageLang() {
    var raw = '';
    if (typeof document !== 'undefined' && document.documentElement) {
      raw = (document.documentElement.getAttribute('lang') || '').toLowerCase();
    }
    var short = raw.split('-')[0].split('_')[0];
    return SUPPORTED_LANGS.indexOf(short) !== -1 ? short : 'en';
  }

  // t('greeting') / t('askTripConfirm', 'de', { trip: '...' })
  function t(key, lang, vars) {
    var l = SUPPORTED_LANGS.indexOf(lang) !== -1 ? lang : 'en';
    var s = (STRINGS[l] && STRINGS[l][key]) || STRINGS.en[key] || key;
    if (vars) {
      Object.keys(vars).forEach(function (k) {
        s = s.split('{' + k + '}').join(String(vars[k]));
      });
    }
    return s;
  }

  // Localised knowledge field: a plain string, or { en: '…', ar: '…' }.
  // Current language first, then English, then any available language.
  function getLocalized(value, lang) {
    if (value == null) return '';
    if (typeof value === 'string') return value;
    if (typeof value === 'object') {
      if (value[lang]) return value[lang];
      if (value.en) return value.en;
      var keys = Object.keys(value);
      for (var i = 0; i < keys.length; i++) {
        if (typeof value[keys[i]] === 'string' && value[keys[i]]) return value[keys[i]];
      }
    }
    return '';
  }

  function tripName(trip, lang) { return getLocalized(trip.names || trip.name, lang); }
  function tripShort(trip, lang) { return getLocalized(trip.short || trip.description, lang); }
  function tripDuration(trip, lang) { return getLocalized(trip.duration, lang); }
  function tripPickup(trip, lang) { return getLocalized(trip.pickup, lang); }

  function wordsFor(intent, lang) {
    var per = INTENT_WORDS[intent] || {};
    var out = [];
    if (per[lang]) out = out.concat(per[lang]);
    if (lang !== 'en' && per.en) out = out.concat(per.en);
    return out;
  }

  function hasAny(normText, list) {
    for (var i = 0; i < list.length; i++) {
      var w = normalizeText(list[i]);
      if (w && normText.indexOf(w) !== -1) return true;
    }
    return false;
  }

  // Whole-word / whole-phrase match. Short words MUST match this way:
  // substring matching would fire "ok" inside "book" and "لا" inside
  // "الدلافين". Padded-space search (not \b) so it works for Arabic too.
  function hasWord(normText, list) {
    var padded = ' ' + normText + ' ';
    for (var i = 0; i < list.length; i++) {
      var w = normalizeText(list[i]);
      if (w && padded.indexOf(' ' + w + ' ') !== -1) return true;
    }
    return false;
  }

  // Best-matching trip for a normalised message, or null.
  // Scores: full name match (current lang, then English) beats keywords.
  function matchTrip(normText, kb, lang) {
    if (!kb || !kb.trips) return null;
    var best = null, bestScore = 0;
    kb.trips.forEach(function (trip) {
      var score = 0;
      [lang, 'en'].forEach(function (l) {
        var name = normalizeText(tripName(trip, l));
        if (name && normText.indexOf(name) !== -1) score = Math.max(score, 100 + name.length);
      });
      var kw = {};
      if (trip.keywords) {
        if (trip.keywords[lang]) kw[lang] = trip.keywords[lang];
        if (trip.keywords.en) kw.en = trip.keywords.en;
      }
      Object.keys(kw).forEach(function (l) {
        (kw[l] || []).forEach(function (k) {
          var nk = normalizeText(k);
          // Whole-word match, never substring: a stopword/short keyword
          // like "air" must not fire inside another word ("airport"
          // matched a Luxor balloon trip before this fix).
          if (nk && hasWord(normText, [nk])) score = Math.max(score, 10 + nk.length);
        });
      });
      if (score > bestScore) { bestScore = score; best = trip; }
    });
    return bestScore > 0 ? best : null;
  }

  function matchFaq(normText, kb, lang) {
    if (!kb || !kb.faqs) return null;
    for (var i = 0; i < kb.faqs.length; i++) {
      var faq = kb.faqs[i];
      var lists = [];
      if (faq.keywords) {
        if (faq.keywords[lang]) lists.push(faq.keywords[lang]);
        if (lang !== 'en' && faq.keywords.en) lists.push(faq.keywords.en);
      }
      for (var j = 0; j < lists.length; j++) {
        if (hasAny(normText, lists[j])) return faq;
      }
    }
    return null;
  }

  function matchCategory(normText, kb, lang) {
    if (!kb || !kb.categories) return null;
    for (var i = 0; i < kb.categories.length; i++) {
      var cat = kb.categories[i];
      var lists = [];
      if (cat.keywords) {
        if (cat.keywords[lang]) lists.push(cat.keywords[lang]);
        if (lang !== 'en' && cat.keywords.en) lists.push(cat.keywords.en);
      }
      for (var j = 0; j < lists.length; j++) {
        if (hasAny(normText, lists[j])) return cat;
      }
    }
    return null;
  }

  // A transfer matches only when the message names the route itself
  // (the full route string) or one of its place keywords. Transfer
  // keywords in knowledge.json are place tokens only — the generic
  // words "airport"/"transfer"/"taxi"/"hotel" were removed from the
  // data, so a bare "airport transfer" can never match a route here.
  // Keywords match as whole words (hasWord), never substrings.
  function matchTransfer(normText, kb, lang) {
    if (!kb || !kb.transfers) return null;
    for (var i = 0; i < kb.transfers.length; i++) {
      var tr = kb.transfers[i];
      var route = normalizeText(getLocalized(tr.route, lang) + ' ' + getLocalized(tr.route, 'en'));
      if (route && normText.indexOf(route) !== -1) return tr;
      var lists = [];
      if (tr.keywords) {
        if (tr.keywords[lang]) lists.push(tr.keywords[lang]);
        if (lang !== 'en' && tr.keywords.en) lists.push(tr.keywords.en);
      }
      for (var j = 0; j < lists.length; j++) {
        if (hasWord(normText, lists[j])) return tr;
      }
    }
    return null;
  }

  // Parse a date from free text. Accepts ISO (2026-12-20), DD/MM/YYYY,
  // DD.MM.YYYY, DD-MM-YYYY and the word "tomorrow" (per language).
  // Returns an ISO date string (YYYY-MM-DD) or null. Never invents a date.
  function parseDate(text, lang) {
    var s = (text || '').trim();
    var m = s.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (m) {
      var d1 = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
      if (d1.getUTCFullYear() === +m[1] && d1.getUTCMonth() === +m[2] - 1 && d1.getUTCDate() === +m[3]) return m[1] + '-' + m[2] + '-' + m[3];
      return null;
    }
    m = s.match(/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/);
    if (m) {
      var dd = +m[1], mm = +m[2], yy = +m[3];
      var d2 = new Date(Date.UTC(yy, mm - 1, dd));
      if (d2.getUTCFullYear() === yy && d2.getUTCMonth() === mm - 1 && d2.getUTCDate() === dd) {
        return yy + '-' + String(mm).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
      }
      return null;
    }
    var norm = normalizeText(s);
    var tom = TOMORROW_WORDS[lang] || TOMORROW_WORDS.en;
    for (var i = 0; i < tom.length; i++) {
      if (norm.indexOf(normalizeText(tom[i])) !== -1) {
        var t = new Date();
        t.setDate(t.getDate() + 1);
        return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
      }
    }
    return null;
  }

  // Guests: SUM of all whole numbers 1-30 in the text ("2 adults and
  // 3 kids" is 5 guests, not 2). Returns null when no number is found
  // or the total is out of range.
  function parseGuests(text) {
    var m = (text || '').match(/\d{1,2}/g);
    if (!m) return null;
    var total = 0;
    for (var i = 0; i < m.length; i++) total += parseInt(m[i], 10);
    return (total >= 1 && total <= 30) ? total : null;
  }

  // The WhatsApp booking message. English labels on purpose: it is read by
  // the Farida Tours team, and the visitor's language is noted at the end.
  function buildBookingText(booking, lang) {
    var name = tripName(booking.trip, 'en') || tripName(booking.trip, lang) || '';
    return 'Hello Farida Tours!\n' +
      'I would like to book:\n' +
      'Trip: ' + name + '\n' +
      'Date: ' + booking.date + '\n' +
      'Guests: ' + booking.guests + '\n' +
      'Name / Hotel: ' + booking.name + '\n' +
      'Language: ' + (lang || 'en');
  }

  function whatsappUrl(number, text) {
    var digits = (number || '').replace(/\D/g, '');
    if (!digits) return null;
    return 'https://wa.me/' + digits + '?text=' + encodeURIComponent(text);
  }

  // Intent detection. Order matters: cancel / yes / no first (flow answers),
  // then booking, then a named trip, then category / transfer / FAQ / lists.
  function detectIntent(rawText, kb, lang) {
    var norm = normalizeText(rawText);
    if (!norm) return { type: 'empty' };
    var wordCount = norm.split(' ').filter(Boolean).length;
    // Cancel wins anywhere. Yes/No only count in short replies, so a long
    // sentence like "no, I want to book the dolphin trip" still books.
    if (hasWord(norm, wordsFor('cancel', lang))) return { type: 'cancel' };
    if (wordCount <= 4 && hasWord(norm, wordsFor('yes', lang))) return { type: 'yes' };
    if (wordCount <= 4 && hasWord(norm, wordsFor('no', lang))) return { type: 'no' };
    if (wordCount <= 3 && hasWord(norm, wordsFor('greeting', lang))) return { type: 'greeting' };

    var trip = matchTrip(norm, kb, lang);
    var isBook = hasAny(norm, wordsFor('book', lang));
    if (isBook) return { type: 'book', trip: trip || null };
    // Transfer words are checked BEFORE trip handling: "airport transfer"
    // used to match a Luxor balloon trip (its keywords contained "air")
    // before the transfer branch was ever reached.
    if (hasAny(norm, wordsFor('transfer', lang))) {
      var tr = matchTransfer(norm, kb, lang);
      return tr ? { type: 'transfer', transfer: tr } : { type: 'transfers' };
    }
    if (trip) {
      if (hasAny(norm, wordsFor('price', lang))) return { type: 'price', trip: trip };
      if (hasAny(norm, wordsFor('duration', lang))) return { type: 'duration', trip: trip };
      if (hasAny(norm, wordsFor('pickup', lang))) return { type: 'pickup', trip: trip };
      return { type: 'trip', trip: trip };
    }
    var category = matchCategory(norm, kb, lang);
    if (category) return { type: 'category', category: category };
    if (hasAny(norm, wordsFor('trips', lang))) return { type: 'trips' };
    var faq = matchFaq(norm, kb, lang);
    if (faq) return { type: 'faq', faq: faq };
    if (hasAny(norm, wordsFor('price', lang))) return { type: 'prices' };
    if (hasAny(norm, wordsFor('duration', lang)) || hasAny(norm, wordsFor('pickup', lang))) {
      return { type: 'needTrip' };
    }
    return { type: 'unknown' };
  }

  // Build a bot reply (text only) for an intent. Returns { text, trip? }.
  // Every fact in the text comes from kb; nothing is invented here.
  function answerFor(intent, kb, lang) {
    var trips = (kb && kb.trips) || [];
    function offerSuffix(trip) {
      if (trip.offerPrice == null || trip.regularPrice == null) return '';
      var x = ' (-' + trip.offerPercent + '%, was ' + trip.regularPrice + ' ' + (trip.currency || 'EUR');
      if (trip.offerUntil) x += ', until ' + trip.offerUntil;
      return x + ')';
    }
    function tripLine(trip) {
      var price = (trip.priceFrom != null) ? String(trip.priceFrom) : '';
      var cur = trip.currency || '';
      var dur = tripDuration(trip, lang);
      var s = '• ' + tripName(trip, lang);
      if (price) s += ' — ' + price + (cur ? ' ' + cur : '') + offerSuffix(trip);
      if (dur) s += ', ' + dur;
      return s;
    }
    switch (intent.type) {
      case 'greeting':
        return { text: t('greeting', lang) };
      case 'trip': {
        var tr = intent.trip;
        var info;
        if (tr.priceFrom != null) {
          info = t('tplTripInfo', lang, {
            name: tripName(tr, lang),
            price: String(tr.priceFrom),
            currency: tr.currency || '',
            duration: tripDuration(tr, lang),
            short: tripShort(tr, lang)
          });
        } else {
          // No price in the knowledge base: show what is known, never a guess.
          info = tripName(tr, lang);
          if (tripDuration(tr, lang)) info += ' — ' + tripDuration(tr, lang);
          if (tripShort(tr, lang)) info += '. ' + tripShort(tr, lang);
        }
        return { text: info + offerSuffix(tr) + '\n' + t('bookOffer', lang), trip: tr };
      }
      case 'price': {
        var p = intent.trip;
        if (p.priceFrom == null) return { text: t('dontKnow', lang), whatsapp: true };
        return { text: t('tplPrice', lang, { name: tripName(p, lang), price: String(p.priceFrom), currency: p.currency || '' }) + offerSuffix(p) };
      }
      case 'duration': {
        var d = intent.trip;
        var dur = tripDuration(d, lang);
        if (!dur) return { text: t('dontKnow', lang), whatsapp: true };
        return { text: t('tplDuration', lang, { name: tripName(d, lang), duration: dur }) };
      }
      case 'pickup': {
        var pk = intent.trip;
        var pick = tripPickup(pk, lang);
        if (!pick) return { text: t('dontKnow', lang), whatsapp: true };
        return { text: t('tplPickup', lang, { name: tripName(pk, lang), pickup: pick }) };
      }
      case 'category': {
        var label = getLocalized(intent.category.label, lang) || intent.category.id;
        var inCat = trips.filter(function (x) { return x.category === intent.category.id; });
        if (!inCat.length) return { text: t('dontKnow', lang), whatsapp: true };
        return { text: t('tplCategoryIntro', lang, { category: label }) + '\n' + inCat.map(tripLine).join('\n') };
      }
      case 'trips': {
        if (!trips.length) return { text: t('dontKnow', lang), whatsapp: true };
        return { text: t('tplTripsIntro', lang) + '\n' + trips.map(tripLine).join('\n') };
      }
      case 'prices': {
        if (!trips.length) return { text: t('dontKnow', lang), whatsapp: true };
        return { text: t('tplPricesIntro', lang) + '\n' + trips.map(tripLine).join('\n') };
      }
      case 'transfer': {
        var one = intent.transfer;
        // Transfers carry prices.{sedan,hiace,coaster} — there is no
        // priceFrom on a transfer, and the old code read it anyway,
        // showing an empty price ("— from EUR."). Sedan is the "from"
        // price, matching the site's transfer tables.
        var sedan = (one.prices && one.prices.sedan != null) ? String(one.prices.sedan)
          : ((one.priceFrom != null) ? String(one.priceFrom) : '');
        return { text: t('tplTransfer', lang, {
          route: getLocalized(one.route, lang),
          price: sedan,
          currency: one.currency || '',
          note: getLocalized(one.note, lang)
        }) };
      }
      case 'transfers': {
        var trs = (kb && kb.transfers) || [];
        if (!trs.length) return { text: t('dontKnow', lang), whatsapp: true };
        // Cap the dump at 8 routes (the popular ones come first in
        // knowledge.json): the old code pasted all 306 routes, ~36,000
        // characters, into one chat bubble.
        var shown = trs.slice(0, 8);
        var text = t('tplTransfersIntro', lang) + '\n' + shown.map(function (x) {
          var s = (x.prices && x.prices.sedan != null) ? String(x.prices.sedan)
            : ((x.priceFrom != null) ? String(x.priceFrom) : '');
          return t('tplTransfer', lang, {
            route: getLocalized(x.route, lang),
            price: s,
            currency: x.currency || '',
            note: getLocalized(x.note, lang)
          });
        }).join('\n');
        if (trs.length > shown.length) {
          text += '\n' + t('tplTransfersMore', lang, { n: String(trs.length - shown.length) });
        }
        return { text: text };
      }
      case 'faq':
        return { text: getLocalized(intent.faq.answer, lang) || t('dontKnow', lang) };
      case 'needTrip':
        return { text: t('askTrip', lang) };
      case 'empty':
        return { text: '' };
      default:
        return { text: t('dontKnow', lang), whatsapp: true };
    }
  }

  /* ------------------------------------------------------------------ */
  /* Voice selection — female voice heuristic.                           */
  /* ------------------------------------------------------------------ */

  // 1) A voice whose name contains "female" (or a known female name — see
  //    FEMALE_VOICE_HINTS) AND whose language matches the page language.
  // 2) Same, in any language (a female voice is better than none).
  // 3) Any voice matching the page language.
  // 4) The browser default voice (first voice in the list).
  // Returns { voice, female } — female is false when no female voice was
  // found, so the panel can show one quiet note (not an error).
  function pickFemaleVoice(lang) {
    if (typeof speechSynthesis === 'undefined' || !speechSynthesis.getVoices) {
      return { voice: null, female: false, supported: false };
    }
    var voices = speechSynthesis.getVoices() || [];
    if (!voices.length) return { voice: null, female: false, supported: true };
    var want = (LANG_TO_SPEECH[lang] || 'en-US').toLowerCase();
    var wantShort = want.split('-')[0];
    function isFemale(v) {
      var n = (v.name || '').toLowerCase();
      return FEMALE_VOICE_HINTS.some(function (h) { return n.indexOf(h) !== -1; });
    }
    function langMatches(v) {
      var vl = (v.lang || '').toLowerCase();
      return vl === want || vl.indexOf(wantShort) === 0;
    }
    var femaleSameLang = voices.filter(function (v) { return isFemale(v) && langMatches(v); })[0];
    if (femaleSameLang) return { voice: femaleSameLang, female: true, supported: true };
    var femaleAny = voices.filter(isFemale)[0];
    if (femaleAny) return { voice: femaleAny, female: true, supported: true };
    var sameLang = voices.filter(langMatches)[0];
    if (sameLang) return { voice: sameLang, female: false, supported: true };
    return { voice: voices[0], female: false, supported: true };
  }

  /* ------------------------------------------------------------------ */
  /* UI — built entirely by JS so the build agent only adds 2 tags.      */
  /* ------------------------------------------------------------------ */

  var instance = null;

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function svgIcon(kind) {
    var span = document.createElement('span');
    span.className = 'farida-icon';
    span.setAttribute('aria-hidden', 'true');
    if (kind === 'mic') {
      span.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0"/><path d="M12 19v3"/></svg>';
    } else if (kind === 'send') {
      span.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/></svg>';
    } else if (kind === 'sound-on') {
      span.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
    } else if (kind === 'sound-off') {
      span.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/></svg>';
    } else if (kind === 'close') {
      span.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
    }
    return span;
  }

  /* Sunset F logo mark (ROMERO picked 2026-12-09): deep-navy disc, gold
     sun, gold Marcellus F, gold horizon line — the same mark as the header
     logo. One helper, reused by the floating button and the panel header.
     Each instance gets its own gradient id so the mark stays valid with
     two instances on the page. */
  var sunsetMarkCount = 0;
  function sunsetMark(cls) {
    sunsetMarkCount += 1;
    var gid = 'farida-sunset-grad-' + sunsetMarkCount;
    var span = document.createElement('span');
    span.className = cls || 'farida-sunset-mark';
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML = '<svg viewBox="0 0 64 64" role="img" aria-hidden="true">'
      + '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1">'
      + '<stop offset="0" stop-color="#0d2b3d"/><stop offset="1" stop-color="#123f52"/>'
      + '</linearGradient></defs>'
      + '<circle cx="32" cy="32" r="30" fill="url(#' + gid + ')"/>'
      + '<circle cx="45" cy="18" r="5.5" fill="#f2c14e"/>'
      + '<text x="30" y="45" text-anchor="middle" font-family="Marcellus, Georgia, serif" font-size="33" font-weight="700" fill="#f2c14e">F</text>'
      + '<path d="M13 51 H51" stroke="#f2c14e" stroke-width="2" stroke-linecap="round" opacity=".9"/>'
      + '</svg>';
    return span;
  }

  function createConcierge(options) {
    options = options || {};
    if (instance) destroyConcierge();

    var lang = pageLang();
    var knowledgeUrl = options.knowledgeUrl || DEFAULT_KNOWLEDGE_URL;
    var fallbackWhatsapp = options.whatsapp || null;
    var kb = null;          // loaded knowledge.json (null until fetched)
    var kbFailed = false;   // true when the fetch failed / file is invalid
    var greeted = false;
    var voiceNoteShown = false;
    var speakerOn = true;
    try {
      var saved = window.localStorage && window.localStorage.getItem('farida-speaker');
      if (saved === 'off') speakerOn = false;
    } catch (e) { /* storage unavailable — speaker stays on */ }

    // Booking flow state machine. stage: idle | offer | trip | date |
    // guests | name | confirm. pendingTrip is set when a trip is known.
    var flow = { stage: 'idle', trip: null, date: null, guests: null, name: null };
    function resetFlow() { flow = { stage: 'idle', trip: null, date: null, guests: null, name: null }; }

    function whatsappNumber() {
      if (kb && kb.whatsapp) return kb.whatsapp;
      if (kb && kb.contact && kb.contact.whatsapp) return kb.contact.whatsapp;
      return fallbackWhatsapp;
    }

    /* ----- DOM ----- */
    var root = el('div', 'farida-widget');
    root.setAttribute('lang', lang);

    var fab = el('button', 'farida-fab');
    fab.type = 'button';
    fab.setAttribute('aria-label', t('openChat', lang));
    fab.setAttribute('aria-expanded', 'false');
    fab.appendChild(sunsetMark('farida-sunset-mark'));

    var panel = el('div', 'farida-panel');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', t('title', lang));
    panel.hidden = true;

    var header = el('div', 'farida-header');
    var headerAvatar = sunsetMark('farida-sunset-mark farida-sunset-mark--sm');
    var headerText = el('div', 'farida-header-text');
    headerText.appendChild(el('strong', 'farida-title', t('title', lang)));
    headerText.appendChild(el('span', 'farida-subtitle', 'Farida Tours · Hurghada'));
    var headerBtns = el('div', 'farida-header-btns');
    var speakerBtn = el('button', 'farida-icon-btn');
    speakerBtn.type = 'button';
    var closeBtn = el('button', 'farida-icon-btn');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', t('closeChat', lang));
    closeBtn.appendChild(svgIcon('close'));
    headerBtns.appendChild(speakerBtn);
    headerBtns.appendChild(closeBtn);
    header.appendChild(headerAvatar);
    header.appendChild(headerText);
    header.appendChild(headerBtns);

    var messages = el('div', 'farida-messages');
    messages.setAttribute('role', 'log');
    messages.setAttribute('aria-live', 'polite');

    var voiceNote = el('div', 'farida-note');
    voiceNote.hidden = true;

    var chips = el('div', 'farida-chips');
    [['chipTrips', 'trips'], ['chipTransfers', 'transfers'], ['chipCancellation', 'faq-cancellation']].forEach(function (pair) {
      var b = el('button', 'farida-chip', t(pair[0], lang));
      b.type = 'button';
      b.setAttribute('data-chip', pair[1]);
      b.addEventListener('click', function () { onChip(pair[1]); });
      chips.appendChild(b);
    });

    var form = el('form', 'farida-form');
    var input = el('input', 'farida-input');
    input.type = 'text';
    input.placeholder = t('placeholder', lang);
    input.setAttribute('aria-label', t('placeholder', lang));
    input.autocomplete = 'off';
    var micBtn = el('button', 'farida-icon-btn farida-mic');
    micBtn.type = 'button';
    micBtn.setAttribute('aria-label', t('mic', lang));
    micBtn.appendChild(svgIcon('mic'));
    var sendBtn = el('button', 'farida-send');
    sendBtn.type = 'submit';
    sendBtn.setAttribute('aria-label', t('send', lang));
    sendBtn.appendChild(svgIcon('send'));
    form.appendChild(input);
    form.appendChild(micBtn);
    form.appendChild(sendBtn);

    var micNote = el('div', 'farida-note');
    micNote.hidden = true;
    micNote.textContent = t('micUnsupported', lang);

    panel.appendChild(header);
    panel.appendChild(messages);
    panel.appendChild(voiceNote);
    panel.appendChild(chips);
    panel.appendChild(form);
    panel.appendChild(micNote);
    root.appendChild(fab);
    root.appendChild(panel);
    document.body.appendChild(root);

    function updateSpeakerBtn() {
      speakerBtn.innerHTML = '';
      speakerBtn.appendChild(svgIcon(speakerOn ? 'sound-on' : 'sound-off'));
      speakerBtn.setAttribute('aria-label', t(speakerOn ? 'speakerOn' : 'speakerOff', lang));
      speakerBtn.setAttribute('aria-pressed', speakerOn ? 'true' : 'false');
      speakerBtn.title = t(speakerOn ? 'speakerOn' : 'speakerOff', lang);
    }
    updateSpeakerBtn();
    if (typeof speechSynthesis === 'undefined') {
      speakerBtn.style.display = 'none'; // no TTS at all -> text only
    }

    /* ----- messages ----- */
    function addMessage(text, who, withWhatsapp) {
      var row = el('div', 'farida-msg farida-msg--' + who);
      var bubble = el('div', 'farida-bubble');
      bubble.textContent = text; // textContent: no HTML injection from KB
      row.appendChild(bubble);
      if (withWhatsapp) {
        var num = whatsappNumber();
        if (num) {
          var a = document.createElement('a');
          a.className = 'farida-whatsapp';
          a.href = whatsappUrl(num, t('greeting', lang)) || '#';
          a.target = '_blank';
          a.rel = 'noopener';
          a.textContent = t('connectWhatsApp', lang);
          row.appendChild(a);
        }
      }
      messages.appendChild(row);
      messages.scrollTop = messages.scrollHeight;
      return row;
    }

    function botSay(text, opts) {
      opts = opts || {};
      if (!text) return;
      addMessage(text, 'bot', !!opts.whatsapp);
      speak(text);
    }

    /* ----- speech output ----- */
    function speak(text) {
      if (!speakerOn || typeof speechSynthesis === 'undefined') return;
      try {
        var picked = pickFemaleVoice(lang);
        if (!picked.supported || !picked.voice) return;
        if (!picked.female && !voiceNoteShown) {
          voiceNoteShown = true;
          voiceNote.textContent = t('voiceDefaultNote', lang);
          voiceNote.hidden = false;
        }
        var u = new SpeechSynthesisUtterance(text);
        u.lang = LANG_TO_SPEECH[lang] || 'en-US';
        u.voice = picked.voice;
        speechSynthesis.cancel();
        speechSynthesis.speak(u);
      } catch (e) { /* speech must never break the chat */ }
    }
    // Voices often load after the page: warm the cache so the first
    // reply already gets the right voice.
    if (typeof speechSynthesis !== 'undefined' && speechSynthesis.getVoices) {
      speechSynthesis.getVoices();
      if (speechSynthesis.addEventListener) {
        speechSynthesis.addEventListener('voiceschanged', function () { speechSynthesis.getVoices(); });
      }
    }

    /* ----- speech input ----- */
    var SR = (typeof window !== 'undefined') &&
      (window.SpeechRecognition || window.webkitSpeechRecognition);
    var recognition = null;
    var listening = false;
    if (!SR) {
      micBtn.style.display = 'none';
      micNote.hidden = false;
    } else {
      micBtn.addEventListener('click', function () {
        if (listening) { try { recognition.stop(); } catch (e) {} return; }
        try {
          recognition = new SR();
          recognition.lang = LANG_TO_SPEECH[lang] || 'en-US';
          recognition.interimResults = false;
          recognition.maxAlternatives = 1;
          recognition.onresult = function (ev) {
            var said = ev.results && ev.results[0] && ev.results[0][0] && ev.results[0][0].transcript;
            if (said) { input.value = said; handleUserText(said); }
            else botSay(t('didntCatch', lang));
          };
          recognition.onerror = function () { botSay(t('didntCatch', lang)); };
          recognition.onend = function () {
            listening = false;
            micBtn.classList.remove('farida-mic--listening');
            input.placeholder = t('placeholder', lang);
          };
          listening = true;
          micBtn.classList.add('farida-mic--listening');
          input.placeholder = t('listening', lang);
          recognition.start();
        } catch (e) {
          listening = false;
          micBtn.classList.remove('farida-mic--listening');
          input.placeholder = t('placeholder', lang);
          botSay(t('didntCatch', lang));
        }
      });
    }

    /* ----- panel open / close ----- */
    var kbLoadStarted = false;
    var pendingQueue = []; // messages/chips typed while knowledge loads
    function flushQueue() {
      var q = pendingQueue.slice();
      pendingQueue = [];
      q.forEach(function (item) {
        if (item.type === 'chip') onChip(item.kind);
        else handleUserText(item.text);
      });
    }
    function openPanel() {
      ensureKnowledge(); // lazy load: the 496 KB knowledge file is only
      // fetched when a visitor actually opens the concierge, not on
      // every page load.
      panel.hidden = false;
      // Slide/fade in: start at opacity 0 / +12px, force a reflow so
      // the start state is applied, then drop the class — the panel
      // transitions up into place. Reduced motion makes it instant.
      panel.classList.add('farida-panel--opening');
      void panel.offsetWidth;
      panel.classList.remove('farida-panel--opening');
      fab.setAttribute('aria-expanded', 'true');
      fab.setAttribute('aria-label', t('closeChat', lang));
      if (!greeted) {
        greeted = true;
        if (kbFailed) botSay(t('resting', lang), { whatsapp: true });
        else if (kb) botSay(t('greeting', lang));
        // Else the knowledge file is still loading: loadKnowledge() greets
        // (or shows the resting message) as soon as it resolves.
      }
      setTimeout(function () { input.focus(); }, 50);
    }
    function closePanel() {
      panel.hidden = true;
      fab.setAttribute('aria-expanded', 'false');
      fab.setAttribute('aria-label', t('openChat', lang));
      try { if (recognition && listening) recognition.stop(); } catch (e) {}
      if (typeof speechSynthesis !== 'undefined') { try { speechSynthesis.cancel(); } catch (e) {} }
      // Focus returns to the button that opened the dialog — it used to
      // drop to <body>, leaving keyboard users lost on the page.
      try { fab.focus(); } catch (e) {}
    }
    fab.addEventListener('click', function () { panel.hidden ? openPanel() : closePanel(); });
    closeBtn.addEventListener('click', closePanel);
    // Escape closes the dialog (from anywhere while it is open).
    document.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && !panel.hidden) { closePanel(); }
    });
    // Focus trap: Tab cycles inside the open panel instead of escaping
    // to the page behind it.
    panel.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Tab') return;
      var focusables = [];
      panel.querySelectorAll('button, input, a[href], [tabindex]').forEach(function (n) {
        if (n.offsetParent !== null && !n.disabled) focusables.push(n);
      });
      if (!focusables.length) return;
      var first = focusables[0], last = focusables[focusables.length - 1];
      if (ev.shiftKey && document.activeElement === first) {
        ev.preventDefault(); last.focus();
      } else if (!ev.shiftKey && document.activeElement === last) {
        ev.preventDefault(); first.focus();
      }
    });
    speakerBtn.addEventListener('click', function () {
      speakerOn = !speakerOn;
      try { window.localStorage.setItem('farida-speaker', speakerOn ? 'on' : 'off'); } catch (e) {}
      if (!speakerOn && typeof speechSynthesis !== 'undefined') { try { speechSynthesis.cancel(); } catch (e) {} }
      updateSpeakerBtn();
    });

    /* ----- booking flow ----- */
    function bookingSummary() {
      return t('summaryTrip', lang) + ': ' + tripName(flow.trip, lang) + '\n' +
        t('summaryDate', lang) + ': ' + flow.date + '\n' +
        t('summaryGuests', lang) + ': ' + flow.guests + '\n' +
        t('summaryName', lang) + ': ' + flow.name;
    }

    function startBooking(trip) {
      if (trip) {
        flow.trip = trip;
        flow.stage = 'date';
        botSay(t('askDate', lang));
      } else {
        flow.stage = 'trip';
        var text = t('askTrip', lang);
        if (kb && kb.trips && kb.trips.length) {
          text += '\n' + kb.trips.map(function (x) { return '• ' + tripName(x, lang); }).join('\n');
        }
        botSay(text);
      }
    }

    // Returns true when the message was consumed by the flow.
    function handleFlow(rawText, normText) {
      var intent = detectIntent(rawText, kb, lang);
      if (intent.type === 'cancel') { resetFlow(); botSay(t('bookingCancelled', lang)); return true; }
      switch (flow.stage) {
        case 'offer': {
          if (intent.type === 'yes') { flow.stage = 'date'; botSay(t('askDate', lang)); }
          else if (intent.type === 'no') { resetFlow(); botSay(t('maybeLater', lang)); }
          else botSay(t('askTripConfirm', lang, { trip: tripName(flow.trip, lang) }));
          return true;
        }
        case 'trip': {
          var trip = matchTrip(normText, kb, lang);
          if (trip) { flow.trip = trip; flow.stage = 'date'; botSay(t('askDate', lang)); }
          else {
            var again = t('askTripAgain', lang);
            if (kb && kb.trips && kb.trips.length) {
              again += '\n' + kb.trips.map(function (x) { return '• ' + tripName(x, lang); }).join('\n');
            }
            botSay(again);
          }
          return true;
        }
        case 'date': {
          var date = parseDate(rawText, lang);
          if (date) {
            // A date in the past is not bookable — ask again instead of
            // carrying a past date into the WhatsApp booking.
            var today = new Date();
            var todayIso = today.getFullYear() + '-' +
              String(today.getMonth() + 1).padStart(2, '0') + '-' +
              String(today.getDate()).padStart(2, '0');
            if (date < todayIso) { botSay(t('askDateAgain', lang)); return true; }
            flow.date = date; flow.stage = 'guests'; botSay(t('askGuests', lang));
          }
          else botSay(t('askDateAgain', lang));
          return true;
        }
        case 'guests': {
          var n = parseGuests(rawText);
          if (n != null) { flow.guests = n; flow.stage = 'name'; botSay(t('askName', lang)); }
          else botSay(t('askGuestsAgain', lang));
          return true;
        }
        case 'name': {
          var name = (rawText || '').trim();
          // "yes" / "no" (in any language) is an answer to the confirm
          // question, not a name — the old code stored it as the guest's
          // name and sent it to WhatsApp.
          var nameIntent = detectIntent(rawText, kb, lang);
          if (name.length < 2 || nameIntent.type === 'yes' || nameIntent.type === 'no') {
            botSay(t('askName', lang)); return true;
          }
          flow.name = name;
          flow.stage = 'confirm';
          botSay(t('confirmIntro', lang) + '\n' + bookingSummary() + '\n' + t('confirmQuestion', lang));
          return true;
        }
        case 'confirm': {
          if (intent.type === 'yes') {
            var num = whatsappNumber();
            var text = buildBookingText(flow, lang);
            var url = whatsappUrl(num, text);
            resetFlow();
            if (url) {
              botSay(t('bookingOpening', lang));
              window.open(url, '_blank', 'noopener');
            } else {
              botSay(t('dontKnow', lang), { whatsapp: true });
            }
          } else if (intent.type === 'no') {
            resetFlow();
            botSay(t('bookingCancelled', lang));
          } else {
            botSay(t('confirmIntro', lang) + '\n' + bookingSummary() + '\n' + t('confirmQuestion', lang));
          }
          return true;
        }
        default:
          return false;
      }
    }

    /* ----- main answering ----- */
    function handleUserText(rawText) {
      var text = (rawText || '').trim();
      if (!text) return;
      addMessage(text, 'user');
      input.value = '';

      if (kbFailed) {
        // Knowledge base unavailable: never guess — resting message + WhatsApp.
        botSay(t('resting', lang), { whatsapp: true });
        resetFlow();
        return;
      }
      if (!kb) {
        // Still loading: queue the message and answer it once the
        // knowledge file resolves — the old code answered "resting"
        // for every message typed during the load.
        ensureKnowledge();
        pendingQueue.push({ type: 'text', text: text });
        return;
      }

      var norm = normalizeText(text);
      if (flow.stage !== 'idle' && handleFlow(text, norm)) return;

      var intent = detectIntent(text, kb, lang);
      if (intent.type === 'cancel') { resetFlow(); botSay(t('bookingCancelled', lang)); return; }
      if (intent.type === 'book') { startBooking(intent.trip || null); return; }
      if (intent.type === 'yes' || intent.type === 'no') {
        // Yes/No with no open question: treat as "I don't know" — do not guess.
        botSay(t('dontKnow', lang), { whatsapp: true });
        return;
      }
      var answer = answerFor(intent, kb, lang);
      if (intent.type === 'trip' && answer.trip) {
        flow.trip = answer.trip;
        flow.stage = 'offer'; // trip named -> info shown, booking offered
      }
      botSay(answer.text, { whatsapp: !!answer.whatsapp });
    }

    function onChip(kind) {
      if (kbFailed) { botSay(t('resting', lang), { whatsapp: true }); return; }
      if (!kb) { ensureKnowledge(); pendingQueue.push({ type: 'chip', kind: kind }); return; }
      if (kind === 'trips') {
        var a = answerFor({ type: 'trips' }, kb, lang);
        botSay(a.text);
      } else if (kind === 'transfers') {
        var b = answerFor({ type: 'transfers' }, kb, lang);
        botSay(b.text, { whatsapp: !!b.whatsapp });
      } else if (kind === 'faq-cancellation') {
        var faq = (kb.faqs || []).filter(function (f) { return f.topic === 'cancellation' || f.id === 'cancellation'; })[0];
        if (faq) botSay(getLocalized(faq.answer, lang));
        else botSay(t('dontKnow', lang), { whatsapp: true });
      }
      if (panel.hidden) openPanel();
    }

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      handleUserText(input.value);
    });

    /* ----- knowledge loading (lazy: only on first panel open) ----- */
    function ensureKnowledge() {
      if (kb || kbFailed || kbLoadStarted) return;
      kbLoadStarted = true;
      loadKnowledge();
    }
    function loadKnowledge() {
      if (typeof fetch === 'undefined') { kbFailed = true; return; }
      fetch(knowledgeUrl).then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      }).then(function (data) {
        if (!data || !Array.isArray(data.trips)) throw new Error('invalid knowledge file');
        kb = data;
        // If the panel was already opened while loading, greet now.
        if (greeted && messages.childNodes.length === 0) botSay(t('greeting', lang));
        // Answer anything the visitor typed while the file was loading.
        flushQueue();
      }).catch(function () {
        kbFailed = true;
        kb = null;
        // If the panel was already opened while loading, say so now.
        if (greeted && messages.childNodes.length === 0) {
          botSay(t('resting', lang), { whatsapp: true });
        }
        // Queued messages can never be answered without knowledge:
        // show the resting message once instead of dropping them silently.
        if (pendingQueue.length) {
          pendingQueue = [];
          botSay(t('resting', lang), { whatsapp: true });
        }
      });
    }
    // NOTE: no eager loadKnowledge() here — the 496 KB knowledge file is
    // fetched on first panel open (ensureKnowledge), not on every page.

    instance = {
      root: root, lang: lang, knowledgeUrl: knowledgeUrl,
      getKnowledge: function () { return kb; },
      isKnowledgeFailed: function () { return kbFailed; },
      handleUserText: handleUserText,
      destroy: destroyConcierge
    };
    return instance;
  }

  function destroyConcierge() {
    if (!instance) return;
    try { if (instance.root && instance.root.parentNode) instance.root.parentNode.removeChild(instance.root); } catch (e) {}
    try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); } catch (e) {}
    instance = null;
  }

  function readScriptOptions() {
    var opts = {};
    if (typeof document === 'undefined') return opts;
    var script = null;
    if (document.currentScript) script = document.currentScript;
    if (!script) {
      var scripts = document.querySelectorAll('script[src*="concierge.js"]');
      if (scripts.length) script = scripts[scripts.length - 1];
    }
    if (script) {
      var k = script.getAttribute('data-knowledge');
      if (k) opts.knowledgeUrl = k;
      var w = script.getAttribute('data-whatsapp');
      if (w) opts.whatsapp = w;
    }
    return opts;
  }

  function init(options) {
    if (typeof document === 'undefined') return null;
    var opts = options || readScriptOptions();
    return createConcierge(opts);
  }

  var api = {
    init: init,
    destroy: destroyConcierge,
    getInstance: function () { return instance; },
    // Pure helpers, exported so they can be unit-tested in Node.
    STRINGS: STRINGS,
    SUPPORTED_LANGS: SUPPORTED_LANGS,
    normalizeText: normalizeText,
    pageLang: pageLang,
    t: t,
    getLocalized: getLocalized,
    parseDate: parseDate,
    parseGuests: parseGuests,
    matchTrip: matchTrip,
    detectIntent: detectIntent,
    answerFor: answerFor,
    buildBookingText: buildBookingText,
    whatsappUrl: whatsappUrl,
    pickFemaleVoice: pickFemaleVoice
  };

  if (typeof window !== 'undefined') window.FaridaConcierge = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  // Auto-init in the browser once the DOM is ready.
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { init(); });
    } else {
      init();
    }
  }
})();
