/**
 * The German/Bangla word pairs for the third A1 set.
 *
 * Each row is `[german, bangla, partOfSpeech, article?, topic]`.
 * The generator in `scripts/generate-extra-2.ts` expands every row into a
 * complete seed entry with an example sentence and a pronunciation.
 *
 * The words are everyday items a beginner meets in daily life that are not
 * yet part of the first two A1 sets. No German word and no Bangla meaning
 * is used twice, in this table or anywhere else in the dataset.
 */
export type Pair = [
  german: string,
  bangla: string,
  partOfSpeech: 'noun' | 'verb' | 'adjective' | 'adverb' | 'phrase',
  article: 'der' | 'die' | 'das' | '',
  topic: string,
];

export const A1_PAIRS: Pair[] = [
  // --- Home & Everyday Objects (28) ---
  ['Wasserkocher', 'কেটলি', 'noun', 'der', 'Home & Everyday Objects'],
  ['Geschirrspüler', 'ডিশওয়াশার', 'noun', 'der', 'Home & Everyday Objects'],
  ['Kleiderbügel', 'হাঙ্গার', 'noun', 'der', 'Home & Everyday Objects'],
  ['Steckdose', 'বৈদ্যুতিক সকেট', 'noun', 'die', 'Home & Everyday Objects'],
  ['Gartenschlauch', 'বাগানের নল', 'noun', 'der', 'Home & Everyday Objects'],
  ['Handtuch', 'হাত-মোছা', 'noun', 'das', 'Home & Everyday Objects'],
  ['Deckel', 'ঢাকনা', 'noun', 'der', 'Home & Everyday Objects'],
  ['Schwamm', 'স্পঞ্জ', 'noun', 'der', 'Home & Everyday Objects'],
  ['Papierkorb', 'কাগজের ঝুড়ি', 'noun', 'der', 'Home & Everyday Objects'],
  ['Briefkasten', 'চিঠিবাক্স', 'noun', 'der', 'Home & Everyday Objects'],
  ['Blumentopf', 'ফুলের বাটি', 'noun', 'der', 'Home & Everyday Objects'],
  ['Eimer', 'বালতি', 'noun', 'der', 'Home & Everyday Objects'],
  ['Besen', 'পরিষ্কারের ব্রশ', 'noun', 'der', 'Home & Everyday Objects'],
  ['Boden', 'মেঝে', 'noun', 'der', 'Home & Everyday Objects'],
  ['Wand', 'দেয়াল', 'noun', 'die', 'Home & Everyday Objects'],
  ['Teppich', 'কার্পেট', 'noun', 'der', 'Home & Everyday Objects'],
  ['Wohnzimmer', 'বসার ঘর', 'noun', 'das', 'Home & Everyday Objects'],
  ['Flur', 'করিডোর', 'noun', 'der', 'Home & Everyday Objects'],
  ['Keller', 'তুলা', 'noun', 'der', 'Home & Everyday Objects'],
  ['Küchenzeile', 'রান্নাঘরের কাউন্টার', 'noun', 'die', 'Home & Everyday Objects'],
  ['Gardinenstange', 'পর্দার কাঠি', 'noun', 'die', 'Home & Everyday Objects'],
  ['Kissenbezug', 'বালিশের কভার', 'noun', 'der', 'Home & Everyday Objects'],
  ['Balkontür', 'বারান্দার দরজা', 'noun', 'die', 'Home & Everyday Objects'],
  ['Heizung', 'হিটিং', 'noun', 'die', 'Home & Everyday Objects'],
  ['Stromrechnung', 'বিদ্যুৎর বিল', 'noun', 'die', 'Home & Everyday Objects'],
  ['Hausordnung', 'বাড়ির নিয়ম', 'noun', 'die', 'Home & Everyday Objects'],
  ['Garderobe', 'বাড়ির হলঘর', 'noun', 'die', 'Home & Everyday Objects'],
  ['Vorratskammer', 'খাদ্যের গুদাম', 'noun', 'die', 'Home & Everyday Objects'],

  // --- Greetings & Introductions (8) ---
  ['Gastgeber', 'আয়োজক', 'noun', 'der', 'Greetings & Introductions'],
  ['Empfang', 'স্বাগত অনুষ্ঠান', 'noun', 'der', 'Greetings & Introductions'],
  ['Begrüßungsrede', 'স্বাগত বক্তৃতা', 'noun', 'die', 'Greetings & Introductions'],
  ['Abschiedsgruß', 'বিদায়ের অভিবাদন', 'noun', 'der', 'Greetings & Introductions'],
  ['Einladung', 'আমন্ত্রণ', 'noun', 'die', 'Greetings & Introductions'],
  ['Vorstellungsgespräch', 'পরিচয় সাক্ষাৎ', 'noun', 'das', 'Greetings & Introductions'],
  ['vertraut', 'অভ্যস্ত', 'adjective', '', 'Greetings & Introductions'],
  ['grüßen', 'শুভেচ্ছা জানানো', 'verb', '', 'Greetings & Introductions'],

  // --- Family & People (8) ---
  ['Sohn', 'ছেলে', 'noun', 'der', 'Family & People'],
  ['Tochter', 'মেয়ে', 'noun', 'die', 'Family & People'],
  ['Gatten', 'প্রিয়তম সঙ্গী', 'noun', 'der', 'Family & People'],
  ['Ehegespann', 'দাম্পত্য', 'noun', 'das', 'Family & People'],
  ['Enkelkind', 'নাতি-নাতনি', 'noun', 'das', 'Family & People'],
  ['Schwiegersohn', 'জামাত', 'noun', 'der', 'Family & People'],
  ['Schwiegertochter', 'জামাতি', 'noun', 'die', 'Family & People'],
  ['Braut', 'নববধূ', 'noun', 'die', 'Family & People'],

  // --- Food & Drinks (8) ---
  ['Käse', 'পনির', 'noun', 'der', 'Food & Drinks'],
  ['Kuhmilch', 'গরুর দুধ', 'noun', 'die', 'Food & Drinks'],
  ['Butter', 'মাখন', 'noun', 'die', 'Food & Drinks'],
  ['Sahne', 'ক্রিম', 'noun', 'die', 'Food & Drinks'],
  ['Honig', 'মধু', 'noun', 'der', 'Food & Drinks'],
  ['Zuckerguss', 'চিনির গলা', 'noun', 'der', 'Food & Drinks'],
  ['Blattsalat', 'পাতা সালাদ', 'noun', 'der', 'Food & Drinks'],
  ['Gericht', 'খাবার', 'noun', 'das', 'Food & Drinks'],

  // --- Travel & Transport (8) ---
  ['Fahrplan', 'রওনার সময়সূচি', 'noun', 'der', 'Travel & Transport'],
  ['Fahrschein', 'টিকিট কাগজ', 'noun', 'der', 'Travel & Transport'],
  ['Bahnsteig', 'প্ল্যাটফর্ম', 'noun', 'der', 'Travel & Transport'],
  ['Abfahrt', 'রওনা', 'noun', 'die', 'Travel & Transport'],
  ['Ankunft', 'পৌঁছানো', 'noun', 'die', 'Travel & Transport'],
  ['Koffer', 'স্যুটকেস', 'noun', 'der', 'Travel & Transport'],
  ['Warteraum', 'অপেক্ষার ঘর', 'noun', 'der', 'Travel & Transport'],
  ['Ausgang', 'প্রস্থান', 'noun', 'der', 'Travel & Transport'],

  // --- Shopping & Money (8) ---
  ['Kassenbon', 'ক্যাশ রসিদ', 'noun', 'der', 'Shopping & Money'],
  ['Quittung', 'রসিদ', 'noun', 'die', 'Shopping & Money'],
  ['Geldbeutel', 'ওয়ালেট', 'noun', 'der', 'Shopping & Money'],
  ['Sparschwein', 'পিগি বাঁধি', 'noun', 'das', 'Shopping & Money'],
  ['Grundpreis', 'ভিত্তি মূল্য', 'noun', 'der', 'Shopping & Money'],
  ['Mengenrabatt', 'পরিমাণ ছাড়', 'noun', 'der', 'Shopping & Money'],
  ['Verkaufspreis', 'বিক্রয়মূল্য', 'noun', 'der', 'Shopping & Money'],
  ['abzahlen', 'টাকা দেওয়া', 'verb', '', 'Shopping & Money'],

  // --- Education (8) ---
  ['Tafel', 'ব্ল্যাকবোর্ড', 'noun', 'die', 'Education'],
  ['Kreide', 'চক', 'noun', 'die', 'Education'],
  ['Schulheft', 'শিক্ষার খাতা', 'noun', 'das', 'Education'],
  ['Buchstabe', 'বর্ণ', 'noun', 'der', 'Education'],
  ['Wortschatz', 'শব্দভাণ্ডার', 'noun', 'der', 'Education'],
  ['Satz', 'বাক্য', 'noun', 'der', 'Education'],
  ['aufschreiben', 'লিখে রাখা', 'verb', '', 'Education'],
  ['zuhören', 'মনোযোগ দিয়ে শোনা', 'verb', '', 'Education'],

  // --- Work & Career (8) ---
  ['Abteilungsleiter', 'বিভাগের প্রধান', 'noun', 'der', 'Work & Career'],
  ['Bürogebäude', 'দপ্তর বিল্ডিং', 'noun', 'das', 'Work & Career'],
  ['Merkbuch', 'নোটবুক', 'noun', 'das', 'Work & Career'],
  ['Arbeitsplan', 'কাজের পরিকল্পনা', 'noun', 'der', 'Work & Career'],
  ['Arbeitsaufgabe', 'কাজের দায়িত্ব', 'noun', 'die', 'Work & Career'],
  ['Besprechungstermin', 'সাক্ষাৎয়ের সময়', 'noun', 'der', 'Work & Career'],
  ['telefonieren', 'ফোনে কথা বলা', 'verb', '', 'Work & Career'],
  ['unterschreiben', 'স্বাক্ষর করা', 'verb', '', 'Work & Career'],

  // --- Health & Body (8) ---
  ['Kopfschmerz', 'মাথাব্যথা', 'noun', 'der', 'Health & Body'],
  ['Arm', 'বাহু', 'noun', 'der', 'Health & Body'],
  ['Beinchen', 'পায়ের অংশ', 'noun', 'das', 'Health & Body'],
  ['Haar', 'চুল', 'noun', 'das', 'Health & Body'],
  ['Zahnarzt', 'দাঁতের ডাক্তার', 'noun', 'der', 'Health & Body'],
  ['Apotheke', 'ঔষধের দোকান', 'noun', 'die', 'Health & Body'],
  ['sich fühlen', 'নিজেকে অনুভব করা', 'verb', '', 'Health & Body'],
  ['sich waschen', 'নিজে হাত-পা ধোয়া', 'verb', '', 'Health & Body'],

  // --- Technology (8) ---
  ['Laptop', 'ল্যাপটপ', 'noun', 'der', 'Technology'],
  ['Monitorschirm', 'কম্পিউটারের পর্দা', 'noun', 'der', 'Technology'],
  ['Aktenordner', 'ফাইলের ফোল্ডার', 'noun', 'der', 'Technology'],
  ['Druckergerät', 'প্রিন্টার যন্ত্র', 'noun', 'das', 'Technology'],
  ['Speicherplatz', 'স্টোরেজ জায়গা', 'noun', 'der', 'Technology'],
  ['Anwendungsprogramm', 'অ্যাপ্লিকেশন প্রোগ্রাম', 'noun', 'das', 'Technology'],
  ['downloaden', 'নামিয়ে নেওয়া', 'verb', '', 'Technology'],
  ['absichern', 'সংরক্ষণ করা', 'verb', '', 'Technology'],

  // --- Common Verbs & Adjectives (8) ---
  ['aufmachen', 'খুলে দেওয়া', 'verb', '', 'Common Verbs & Adjectives'],
  ['zuklappen', 'বন্ধ করা', 'verb', '', 'Common Verbs & Adjectives'],
  ['tragen', 'বহন করা', 'verb', '', 'Common Verbs & Adjectives'],
  ['halten', 'ধরে রাখা', 'verb', '', 'Common Verbs & Adjectives'],
  ['legen', 'রাখা', 'verb', '', 'Common Verbs & Adjectives'],
  ['leer', 'খালি', 'adjective', '', 'Common Verbs & Adjectives'],
  ['voll', 'ভর্তি', 'adjective', '', 'Common Verbs & Adjectives'],
  ['schwer', 'ভারী', 'adjective', '', 'Common Verbs & Adjectives'],

  // --- Numbers, Dates & Time (8) ---
  ['Zeitanzeige', 'ঘড়িতে দেখা সময়', 'noun', 'die', 'Numbers, Dates & Time'],
  ['Minutenlang', 'কয়েক মিনিট', 'adverb', '', 'Numbers, Dates & Time'],
  ['Stundenlang', 'কয়েক ঘণ্টা', 'adverb', '', 'Numbers, Dates & Time'],
  ['Datum', 'তারিখ', 'noun', 'das', 'Numbers, Dates & Time'],
  ['Kalenderblatt', 'ক্যালেন্ডারের পাতা', 'noun', 'das', 'Numbers, Dates & Time'],
  ['Arbeitsende', 'অফিস ছাড়ার সময়', 'noun', 'das', 'Numbers, Dates & Time'],
  ['früh', 'ভোরে', 'adverb', '', 'Numbers, Dates & Time'],
  ['spät', 'দেরি করে', 'adverb', '', 'Numbers, Dates & Time'],

  // --- Daily Routines (4) ---
  ['Morgenroutine', 'সকালের অভ্যাস', 'noun', 'die', 'Daily Routines'],
  ['Abendroutine', 'সন্ধ্যার অভ্যাস', 'noun', 'die', 'Daily Routines'],
  ['einschlafen', 'ঘুমে পড়া', 'verb', '', 'Daily Routines'],
  ['bettgehen', 'বিছানা থেকে ওঠা', 'verb', '', 'Daily Routines'],
];
