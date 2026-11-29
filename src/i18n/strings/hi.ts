/**
 * Hindi (hi) — culturally-native string table.
 *
 * NOT a literal translation of en.ts. Tone target: respectful, classical,
 * jyotiṣa-aware register. Sanskrit-derived vocabulary preferred over English
 * loanwords where the spiritual register reads better in Devanagari.
 *
 * Script: Devanagari, rendered via Noto Sans Devanagari.
 * Direction: LTR.
 *
 * Currency: ₹ (Indian Rupee, locked decision).
 */

import type { StringTable } from '@i18n/types';
import { en } from './en';

export const hi: StringTable = {
  app: {
    name: 'शम्सुल असरार',
    tagline: 'दिव्य मार्गदर्शन का ज्योतिष ओरेकल',
    poweredBy: 'प्रस्तुति: एस्ट्रो सरफ़राज़',
  },

  common: {
    continue: 'जारी रखें',
    cancel: 'रद्द करें',
    save: 'सहेजें',
    retry: 'पुनः प्रयास',
    close: 'बंद करें',
    back: 'वापस',
    skip: 'छोड़ें',
    yes: 'हाँ',
    no: 'नहीं',
    ok: 'ठीक है',
    loading: 'लोड हो रहा है…',
    error: 'कुछ त्रुटि हुई',
    pleaseWait: 'कृपया प्रतीक्षा करें…',
  },

  splash: {
    invocation: 'आकाश सुन रहा है।',
  },

  nav: {
    homeTab: 'होम',
    alFalakTab: 'अल-फ़लक',
    readingsTab: 'रीडिंग',
  },

  permission: {
    locationTitle: 'आकाश-दृश्य के लिए स्थान',
    locationRationale:
      'शम्स अल-असरार आपका स्थान केवल इसी फ़ोन पर उपयोग करता है, ताकि आकाश-घटिका और ग्रह-होरा आपके स्थान के अनुसार दिखें। रीडिंग स्थान का उपयोग नहीं करतीं और इसके बिना भी मिलती हैं। आपके निर्देशांक कभी हमारे सर्वर पर नहीं भेजे जाते।',
    grantAccess: 'स्थान की अनुमति दें',
    notNow: 'अभी नहीं',
    deniedTitle: 'स्थान बंद है',
    deniedBody:
      'रीडिंग पहले की तरह मिलेंगी। आकाश-दृश्य एक तय स्थान का उपयोग करेगा; आप बाद में सेटिंग्स से स्थान चालू कर सकते हैं।',
    openSettings: 'सेटिंग्स खोलें',
    privacyNote: 'निर्देशांक इसी फ़ोन में रहते हैं और कभी हमारे सर्वर पर नहीं भेजे जाते।',
  },

  auth: {
    signInTab: 'साइन इन',
    signUpTab: 'खाता बनाएँ',
    email: 'ईमेल',
    password: 'पासवर्ड',
    confirmPassword: 'पासवर्ड की पुष्टि',
    name: 'पूरा नाम',
    showPassword: 'पासवर्ड दिखाएँ',
    hidePassword: 'पासवर्ड छिपाएँ',
    forgotPassword: 'पासवर्ड भूल गए?',
    signIn: 'साइन इन',
    signUp: 'खाता बनाएँ',
    orContinueWith: 'या इससे जारी रखें',
    google: 'गूगल',
    languageLabel: 'भाषा',
    termsNotice: 'जारी रखकर आप हमारी',
    privacyLink: 'गोपनीयता नीति',
    termsLink: 'सेवा-शर्तें',
    invalidEmail: 'सही ईमेल पता दर्ज करें',
    weakPassword: 'पासवर्ड कम से कम आठ अक्षरों का होना चाहिए',
    passwordMismatch: 'पासवर्ड मेल नहीं खाते',
    nameRequired: 'कृपया अपना नाम दर्ज करें',
    forgotPasswordTitle: 'पासवर्ड पुनः सेट करें',
    forgotPasswordBody: 'अपना ईमेल दर्ज करें, हम आपको पुनःसेट लिंक भेजेंगे।',
    sendResetLink: 'पुनःसेट लिंक भेजें',
    resetLinkSent:
      'पुनःसेट लिंक आपके इनबॉक्स में भेजा जा रहा है। उस पर जाकर नया पासवर्ड सेट करें, फिर यहाँ लौटकर साइन इन करें।',
    accountCreated: 'आपका खाता अंकित हो गया। शम्स आपकी प्रतीक्षा में है।',
    accountExists: 'यह ईमेल पहले से हमारे साथ है। जारी रखने के लिए साइन इन करें।',
    haveAccount: 'पहले से साधकों में शामिल हैं? ',
    noAccount: 'शम्स में नए हैं? ',
  },

  oracle: {
    locationOptional:
      'स्थान से आकाश का दृश्य बेहतर होता है। इसके बिना भी रीडिंग प्राप्त की जा सकती है।',
    headerTitle: 'शम्स की वाणी',
    verdictYes: 'हाँ',
    verdictNo: 'नहीं',
    verdictConditional: 'सशर्त',
    verdictDelayed: 'विलंब से',
    verdictUnclear: 'अस्पष्ट',
    confidenceLabel: 'विश्वास',
    reasoningLabel: 'कारण',
    timingLabel: 'समय',
    remedyLabel: 'उपाय',
    dailySkyTitle: 'आज का आकाश आपके लिए',
    askShamsCta: 'शम्स से पूछें',
    moonWatchTitle: 'चंद्र निगरानी',
    voidOfCourseBanner:
      'चंद्रमा {{time}} तक निष्प्रभावी (void of course) है — ओरेकल नए प्रश्न के लिए प्रतीक्षा को प्राथमिकता देता है।',
    sunriseLabel: 'सूर्योदय',
    sunsetLabel: 'सूर्यास्त',
    favoredNowTitle: 'अभी अनुकूल',
    favoredNowBody: 'यह घड़ी अनुकूल है:',
    dailyDhikrTitle: 'आज का ज़िक्र',
    dailyDhikrRecite: 'पढ़ें',
    blessingTitle: 'आज की बरकत',
    currentHoraLabel: 'वर्तमान होरा',
    remainingLabel: 'शेष',
    todaysQuotaLabel: 'आज का कोटा',
    yourTierLabel: 'आपका स्तर',
    tierWanderer: 'साधक',
    askNewQuestionCta: 'नया प्रश्न पूछें',
    askPrompt: 'आप क्या पूछना चाहते हैं?',
    askPlaceholder: 'शम्स से पूछें…',
    consultOracleSubtitle: 'ओरेकल से परामर्श करें',
    readingHistoryCta: 'पिछली रीडिंग',
    viewPastReadingsSubtitle: 'अपनी पिछली रीडिंग देखें',
    moonManzilTitle: 'मंज़िल-ए-क़मर',
    rulingPlanetsNowLabel: 'वर्तमान शासक ग्रह',
    currentHoraLordLabel: 'वर्तमान होरा स्वामी',
    horaName: '{{planet}} होरा',
    dayIsUnder: 'में',
    hourCarries: 'इस समय',
    openAlFalakA11y: 'अल-फ़लक खोलें — आकाशीय समय',
    // TODO(owner): translation needed — English placeholder.
    menuA11y: 'Menu',
    trialEndsSoon: 'आपके खुले द्वार 2 दिन में बंद हो जाएँगे।',
    trialEndsTonight: 'आपके खुले द्वार आज रात बंद हो जाएँगे — अपना मार्ग चुनें',
    choosePathA11y: 'अपना मार्ग चुनें — सदस्यता योजनाएँ खोलें',
  },

  oracleChat: {
    headerTitle: 'शम्स से पूछें',
    placeholder: 'अपना प्रश्न लिखें…',
    listening: 'सुन रहा है…',
    send: 'पूछें',
    voiceInputTag: 'आवाज़',
    startRecording: 'आवाज़ से प्रश्न शुरू करें',
    stopRecording: 'रिकॉर्डिंग रोकें',
    readingChart: 'कुंडली पढ़ी जा रही है…',
    retry: 'दोबारा कोशिश करें',
    failedGeneric: 'इस क्षण की मुहर नहीं खुली। दोबारा कोशिश करें।',
    outOfScope:
      'मैं आपकी अपनी ज़िंदगी के सवालों का चार्ट देखता हूँ — काम, परिवार, प्यार, पैसा, सेहत या आपकी योजनाएँ। जैसे पूछिए: “क्या मुझे नौकरी मिलेगी?” या “क्या इस साल मेरी शादी होगी?”',
    failureRef: 'संदर्भ {{ref}}',
    quotaExhausted: 'आज के प्रश्न समाप्त हो चुके। कल वापस आएं, या असीमित के लिए अपग्रेड करें।',
    micPermissionDenied:
      'आवाज़ से प्रश्न के लिए माइक्रोफ़ोन की अनुमति चाहिए। सेटिंग्स में सक्षम करें।',
    voiceUnavailable: 'इस डिवाइस पर वॉइस इनपुट उपलब्ध नहीं है। प्रश्न लिखकर भेजें।',
    noSpeechDetected: 'कुछ सुनाई नहीं दिया — दोबारा कोशिश करें।',
    errorAlreadyRunning: 'यह प्रश्न पहले से पढ़ा जा रहा है। थोड़ा रुककर पुनः प्रयास करें।',
    errorTimeout: 'ओरेकल को उत्तर देने में बहुत समय लगा। दोबारा कोशिश करें।',
    errorSignIn: 'जारी रखने के लिए दोबारा साइन इन करें।',
    listenToVerdict: 'सुनें',
    playNarration: 'वर्णन चलाएं',
    pauseNarration: 'वर्णन रोकें',
    speaking: 'बोल रहा है…',
    paused: 'रुका हुआ',
    emptyTitle: 'अपना पहला प्रश्न पूछें',
    emptyBody: 'लिखें, या माइक दबाकर बोलें। ओरेकल इसी क्षण से उत्तर देता है।',
    reply: 'उत्तर',
    considering: 'आपकी बात पर विचार हो रहा है…',
    modeDiscuss: 'इसी उत्तर पर चर्चा',
    modeNewQuestion: 'नया प्रश्न',
    placeholderDiscuss: 'इस उत्तर के बारे में पूछें…',
    askAsNewQuestion: 'इसके लिए नई रीडिंग खोलें',
    separateQuestionNote: 'यह अलग प्रश्न हो सकता है — इसे अपना क्षण चाहिए।',
    discussionUnavailable: 'ओरेकल ने इसका उत्तर नहीं दिया। पुनः पूछें।',
    discussionReadingGone: 'यह उत्तर अब चर्चा के लिए उपलब्ध नहीं है।',
    discussionLimitReached:
      'यह रीडिंग जो कह सकती थी, कह चुकी। अपना अगला प्रश्न नई रीडिंग के रूप में पूछें।',
    discussionClosedHint: '✦ यह रीडिंग जो कह सकती थी, कह चुकी — अपना अगला प्रश्न पूछें',
    suggestedQuestionsLabel: 'आप पूछ सकते हैं',
    // Frozen language (see i18n/types.ts): new keys are not translated —
    // they carry the English text, the same result as the runtime fallback.
    dayToday: en.oracleChat.dayToday,
    dayYesterday: en.oracleChat.dayYesterday,
    copied: en.oracleChat.copied,
    copyHint: en.oracleChat.copyHint,
  },

  reading: {
    sectionLabel: 'रीडिंग',
    yourQuestion: 'आपका प्रश्न',
    newReading: 'नई रीडिंग',
    shareReading: 'रीडिंग साझा करें',
  },

  skyClock: {
    headerTitle: 'आकाश-घटिका',
    nowLabel: 'अभी',
    saveWallpaper: 'वॉलपेपर के रूप में सहेजें',
    wallpaperSaved: 'गैलरी में सहेजा गया',
    wallpaperFailed: 'वॉलपेपर सहेजा नहीं जा सका',
    horaLabel: 'होरा',
    moonPhaseLabel: 'चंद्र',
    ascendantLabel: 'लग्न',
  },

  history: {
    headerTitle: 'पूर्व निर्णय',
    emptyTitle: 'अभी कोई निर्णय नहीं',
    emptyBody: 'आपके पिछले प्रश्न और निर्णय यहाँ दिखेंगे।',
    filterAll: 'सभी',
    filterYes: 'हाँ',
    filterNo: 'नहीं',
    filterConditional: 'सशर्त',
    sortNewest: 'नए पहले',
    sortOldest: 'पुराने पहले',
    deleteConfirm: 'इस निर्णय को हटाएँ? यह वापस नहीं आएगा।',
    deleteAction: 'हटाएँ',
    searchPlaceholder: 'रीडिंग खोजें',
    noResults: 'कोई रीडिंग नहीं मिली।',
    newReading: 'नई रीडिंग',
    beginReading: 'रीडिंग शुरू करें',
    groupToday: 'आज',
    groupYesterday: 'कल',
    groupPrevious7: 'पिछले ७ दिन',
    groupPrevious30: 'पिछले ३० दिन',
    groupOlder: 'इससे पहले',
    pendingReading: 'क्षण पढ़ा जा रहा है…',
    failedReading: 'अपूर्ण',
  },

  premium: {
    headerTitle: 'अपना मार्ग चुनें',
    subheading: 'तीन द्वार। एक ही तंत्र। भिन्न गहराई।',
    tierStarter: 'प्रारंभिक',
    tierPremium: 'प्रीमियम',
    tierConsultation: 'परामर्श',
    starterPrice: '₹299',
    premiumPrice: '₹999',
    consultationPrice: '₹1,499',
    starterPeriod: 'प्रति सप्ताह',
    premiumPeriod: 'प्रति माह',
    consultationPeriod: 'प्रति माह',
    starterDescription: 'एक सप्ताह के लिए असीमित प्रश्न। एक विषय के लिए उत्तम।',
    premiumDescription: 'हर माह असीमित प्रश्न, पूर्ण इतिहास, और उपाय-मार्गदर्शन।',
    consultationDescription:
      'प्रीमियम की सभी सुविधाओं के साथ रणनीतिक बहु-प्रश्न सत्र, प्राथमिक ग्रह-काल, और पीडीएफ रिपोर्ट।',
    selectPlan: 'चुनें',
    currentPlan: 'वर्तमान योजना',
    moneyBackPromise: '7 दिन में धन-वापसी',
    restorePurchase: 'खरीद पुनःस्थापित करें',
    manageSubscription: 'सदस्यता प्रबंधन',
    feature_unlimited_questions: 'असीमित प्रश्न',
    feature_full_history: 'पूर्ण निर्णय-इतिहास',
    feature_remedies: 'उपाय-मार्गदर्शन',
    feature_pdf_export: 'पीडीएफ रिपोर्ट',
    feature_priority_windows: 'प्राथमिक ग्रह-काल',
    feature_strategic_sessions: 'रणनीतिक सत्र',
  },

  settings: {
    headerTitle: 'सेटिंग्स',
    profileSection: 'प्रोफ़ाइल',
    appearanceSection: 'रूप-रंग',
    preferencesSection: 'प्राथमिकताएँ',
    accountSection: 'खाता',
    legalSection: 'क़ानूनी',
    themeLabel: 'थीम',
    languageLabel: 'भाषा',
    languageFrozenNotice:
      'इस भाषा को अब सक्रिय रूप से अपडेट नहीं किया जाता। नया पाठ अंग्रेज़ी में दिखाई देगा।',
    notificationsLabel: 'सूचनाएँ',
    notificationsHint: 'जब ग्रह-काल आपके प्रश्नों के अनुरूप हों, तब स्मरण पाएँ।',
    subscriptionLabel: 'सदस्यता',
    privacyPolicy: 'गोपनीयता नीति',
    termsOfService: 'सेवा-शर्तें',
    aboutLabel: 'परिचय',
    versionLabel: 'संस्करण',
    signOut: 'साइन आउट',
    signOutConfirm: 'शम्सुल असरार से साइन आउट करें?',
    deleteAccount: 'खाता हटाएं',
    deleteAccountConfirmTitle: 'क्या आप अपना खाता स्थायी रूप से हटाना चाहते हैं?',
    deleteAccountConfirmBody:
      'इससे आपका खाता, हर रीडिंग, और आपकी सदस्यता स्थिति हट जाएगी। इसे पूर्ववत नहीं किया जा सकता।',
    deleteAccountError: 'खाता हटाया नहीं जा सका। कृपया पुनः प्रयास करें या सहायता से संपर्क करें।',
  },

  // TODO(owner): Hindi translation needed — English placeholder.
  wallet: {
    title: 'Your coins',
    coinsA11y: '{{coins}} coins. Open wallet',
    unknown: 'Your balance appears here once coins are active on your account.',
    rate: '1 coin = ₹10',
    freeAvailable: 'Your free question for this week is available.',
    nextFree: 'Next free question: {{date}}',
    priceQuestion: 'An extra question costs {{coins}} coins.',
    priceDiscussion:
      'Discussion after a verdict is charged by length, like ChatGPT: 1 coin per 10,000 tokens. A typical reply costs less than 1 coin.',
    premium:
      'Premium ₹299/month: unlimited questions (fair use: 10 a day). Discussion still uses coins.',
    buySoon: 'Buying coins is coming soon.',
    seePremium: 'See Premium',
    freeQuestionLabel: 'Free question',
    available: 'Available',
    nextLabel: 'Next free',
    todayLabel: 'Today',
    freeQuestionUsed:
      'Your free question for this week is used. An extra question costs {{cost}} coins; you have {{balance}}.',
    fairUseReached:
      "You've reached today's fair-use limit of {{limit}} questions. It resets at midnight UTC.",
    discussionNeedsCoins:
      'Discussing a reading uses coins. You have {{balance}}; at least {{min}} is needed to continue.',
  },

  theme: {
    midnightCelestial: 'Midnight Celestial',
    darAlShams: 'दारुल शम्स',
    laylAlBahr: 'लैलुल बह्र',
    narAlHadid: 'नारुल हदीद',
    subhAlWahy: 'सुब्हुल वह्य',
    zaytunAlHikma: 'ज़ैतूनुल हिक्मा',
  },

  errors: {
    network: 'इंटरनेट उपलब्ध नहीं। नेटवर्क जाँचकर पुनः प्रयास करें।',
    unknown: 'एक अप्रत्याशित त्रुटि हुई।',
    sessionExpired: 'आपका सत्र समाप्त हो गया है। पुनः साइन इन करें।',
    signInFailed: 'द्वार नहीं खुला। अपना ईमेल और पासवर्ड जाँचें।',
    signUpFailed: 'खाता अंकित नहीं हो सका। कृपया पुनः प्रयास करें।',
    tooManyAttempts: 'बहुत अधिक प्रयास। द्वार {{seconds}} सेकंड के लिए विश्राम में है।',
    tooManyAttemptsWait: 'बहुत अधिक प्रयास। पुनः प्रयास से पहले थोड़ा रुकें।',
  },
};

export default hi;
