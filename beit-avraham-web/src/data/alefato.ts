export interface AlefatoConsonant {
  id: number;
  letter: string;
  final: string | null;
  name: string;
  pron: string;
  gematria: string;
  gematriaFinal?: string;
}

export interface AlefatoVowel {
  id: number;
  letter: string;
  name: string;
  pron: string;
  desc: string;
}

export const ALEFATO_CONSONANTS: AlefatoConsonant[] = [
  { id: 1, letter: "א", final: null, name: "Álef", pron: "Muda", gematria: "1" },
  { id: 2, letter: "ב", final: null, name: "Bet / Vet", pron: "B / V", gematria: "2" },
  { id: 3, letter: "ג", final: null, name: "Guímel", pron: "G", gematria: "3" },
  { id: 4, letter: "ד", final: null, name: "Dálet", pron: "D", gematria: "4" },
  { id: 5, letter: "ה", final: null, name: "He", pron: "H (aspirada)", gematria: "5" },
  { id: 6, letter: "ו", final: null, name: "Vav", pron: "V / O / U", gematria: "6" },
  { id: 7, letter: "ז", final: null, name: "Zayin", pron: "Z", gematria: "7" },
  { id: 8, letter: "ח", final: null, name: "Het", pron: "J (fuerte)", gematria: "8" },
  { id: 9, letter: "ט", final: null, name: "Tet", pron: "T (enfática)", gematria: "9" },
  { id: 10, letter: "י", final: null, name: "Yod", pron: "Y / I", gematria: "10" },
  { id: 11, letter: "כ", final: "ך", name: "Kaf / Jaf", pron: "K / J", gematria: "20", gematriaFinal: "500" },
  { id: 12, letter: "ל", final: null, name: "Lámed", pron: "L", gematria: "30" },
  { id: 13, letter: "מ", final: "ם", name: "Mem", pron: "M", gematria: "40", gematriaFinal: "600" },
  { id: 14, letter: "נ", final: "ן", name: "Nun", pron: "N", gematria: "50", gematriaFinal: "700" },
  { id: 15, letter: "ס", final: null, name: "Sámej", pron: "S", gematria: "60" },
  { id: 16, letter: "ע", final: null, name: "Ayin", pron: "Gutural", gematria: "70" },
  { id: 17, letter: "פ", final: "ף", name: "Pe / Fe", pron: "P / F", gematria: "80", gematriaFinal: "800" },
  { id: 18, letter: "צ", final: "ץ", name: "Tsadi", pron: "TS", gematria: "90", gematriaFinal: "900" },
  { id: 19, letter: "ק", final: null, name: "Qof", pron: "K (garganta)", gematria: "100" },
  { id: 20, letter: "ר", final: null, name: "Resh", pron: "R", gematria: "200" },
  { id: 21, letter: "ש", final: null, name: "Shin / Sin", pron: "SH / S", gematria: "300" },
  { id: 22, letter: "ת", final: null, name: "Tav", pron: "T", gematria: "400" }
];

export const ALEFATO_VOWELS: AlefatoVowel[] = [
  { id: 101, letter: "אָ", name: "Kamatz", pron: "a (larga)", desc: "T o cruz debajo" },
  { id: 102, letter: "אַ", name: "Patach", pron: "a (corta)", desc: "Línea horizontal debajo" },
  { id: 103, letter: "אֲ", name: "Chataf Patach", pron: "a (muy corta)", desc: "Línea horizontal con dos puntos verticales" },
  { id: 104, letter: "אֶ", name: "Segol", pron: "e (corta)", desc: "Tres puntos en triángulo invertido" },
  { id: 105, letter: "אֵ", name: "Tsere", pron: "e (larga)", desc: "Dos puntos horizontales debajo" },
  { id: 106, letter: "אֱ", name: "Chataf Segol", pron: "e (muy corta)", desc: "Cinco puntos debajo" },
  { id: 107, letter: "אִ", name: "Chirik", pron: "i", desc: "Un punto debajo" },
  { id: 108, letter: "אֹ", name: "Cholam Chaser", pron: "o", desc: "Un punto arriba a la izquierda" },
  { id: 109, letter: "אוֹ", name: "Cholam Male", pron: "o", desc: "Letra Vav con punto arriba" },
  { id: 110, letter: "אֳ", name: "Chataf Kamatz", pron: "o (muy corta)", desc: "T y dos puntos verticales" },
  { id: 111, letter: "אֻ", name: "Kubutz", pron: "u (corta)", desc: "Tres puntos en diagonal ascendente" },
  { id: 112, letter: "אוּ", name: "Shuruk", pron: "u (larga)", desc: "Letra Vav con punto en el medio" },
  { id: 113, letter: "אְ", name: "Sh'va", pron: "Muda / e corta", desc: "Dos puntos verticales debajo" }
];

/** Navegación circular segura para mazos de flashcards. */
export function getCircularIndex(current: number, length: number, delta: number): number {
  if (length <= 0) return 0;
  return ((current + delta) % length + length) % length;
}
