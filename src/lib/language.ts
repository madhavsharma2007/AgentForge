import type { LanguageCode } from "@/types";

const HINGLISH_KEYWORDS = new Set([
  "kya", "hai", "hain", "kaise", "kaisa", "kaisi", "nahi", "nhi", "haan", "han",
  "bhai", "yaar", "aap", "tum", "mera", "meri", "mere", "karo", "karna", "karenge",
  "hoga", "hogi", "batao", "bataye", "chahiye", "milega", "kitna", "kitne", "kahan",
  "kab", "kyun", "kyu", "bahut", "thoda", "acha", "accha", "theek", "thik", "shukriya",
  "dhanyawad", "namaste", "mujhe", "humko", "hum", "liye", "wala", "wali", "paisa",
  "paise", "daam", "samay", "khula", "band", "dost", "madad", "bhejo", "dedo", "de",
  "lelo", "mil", "sakta", "sakti", "raha", "rahi", "hun", "hoon", "ko", "ki", "ka",
  "ke", "mein", "par", "se", "aur", "ya", "toh", "bhi", "kuch", "sab", "koi",
]);

export function detectLanguage(text: string): LanguageCode {
  if (!text || !text.trim()) return "en";

  // Devanagari Unicode block: U+0900 to U+097F
  const devanagariMatches = text.match(/[\u0900-\u097F]/g);
  if (devanagariMatches && devanagariMatches.length >= 2) {
    return "hi";
  }

  const tokens = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) return "en";

  let hits = 0;
  for (const t of tokens) {
    if (HINGLISH_KEYWORDS.has(t)) hits++;
  }

  // Require at least 2 Hinglish markers or >= 35% Hinglish tokens for short msgs
  if (hits >= 2 || (tokens.length <= 4 && hits >= 1 && HINGLISH_KEYWORDS.has(tokens[0]))) {
    // Avoid flagging lone English stopwords like "de"
    const strongHits = tokens.filter((t) =>
      ["kya", "hai", "hain", "kaise", "nahi", "nhi", "batao", "chahiye", "kitna", "kahan", "mujhe", "namaste", "accha", "theek", "haan", "hoon", "hun"].includes(t)
    ).length;
    if (strongHits >= 1 || hits >= 2) {
      return "hinglish";
    }
  }

  return "en";
}

export function languageInstruction(lang: LanguageCode): string {
  switch (lang) {
    case "hi":
      return "The user is writing in Hindi (Devanagari). Reply naturally in polite Hindi (Devanagari script).";
    case "hinglish":
      return "The user is writing in Hinglish (Hindi written in Roman/English letters). Reply naturally in friendly Hinglish using Roman letters (e.g., 'Haan bilkul, ...').";
    default:
      return "Reply clearly in English.";
  }
}

export function languageLabel(lang: LanguageCode): string {
  switch (lang) {
    case "hi":
      return "Hindi";
    case "hinglish":
      return "Hinglish";
    default:
      return "English";
  }
}
