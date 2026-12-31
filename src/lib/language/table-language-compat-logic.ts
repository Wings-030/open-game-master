// Client/server compatibility rules for table and server language pickers,
// drafts and submissions. Pure and alias-free so Vitest suites can import it
// directly without React or a database.
//
// Global hostOffers(null, ...) treats an unanswered capabilities probe as
// "offer everything" so a flaky check never hides working controls. Adding a
// new TableLanguage enum value breaks that assumption in the other direction:
// sending "chinese" to an older host before capabilities arrive fails with a
// 400. These helpers guard the language picker, setup suggestion and submit
// boundaries without changing hostOffers globally.

import {
  TABLE_LANGUAGES,
  TABLE_LANGUAGE_NAMES,
  type TableLanguage,
} from "../schemas/game-settings-options.ts";
import { languageFromLocale } from "./server-language.ts";

export type LanguageCapabilities = {
  language?: string;
  features?: {
    chineseTableLanguage?: boolean;
    turkishTableLanguage?: boolean;
  };
} | null;

// Whether this host is known to accept `language` in serverLanguage /
// tableLanguage schemas. "chinese" requires positive confirmation from the
// host (never assumed while capabilities are still loading); "turkish" keeps
// the existing hostOffers convention; the original 15 languages are always
// accepted.
export function hostAcceptsTableLanguage(
  capabilities: LanguageCapabilities,
  language: TableLanguage,
): boolean {
  if (language === "chinese") {
    return capabilities?.features?.chineseTableLanguage === true;
  }
  if (language === "turkish") {
    return capabilities === null || capabilities.features?.turkishTableLanguage === true;
  }
  return true;
}

// Options shown by LanguageSelect: always keeps an already-saved value so a
// loading capability check never hides or overwrites a saved "chinese" table
// or server language, while withholding unsupported options from being picked.
export function visibleTableLanguages(
  capabilities: LanguageCapabilities,
  currentValue?: TableLanguage | null,
): TableLanguage[] {
  return TABLE_LANGUAGES.filter(
    (language) => language === currentValue || hostAcceptsTableLanguage(capabilities, language),
  );
}

// Safe language for a host that may predate newer enum values: keeps the
// chosen language when the host accepts it, otherwise falls back to the host's
// own language (if accepted) or English.
export function sanitizeTableLanguageForHost(
  language: TableLanguage,
  capabilities: LanguageCapabilities,
  fallback: TableLanguage = "english",
): TableLanguage {
  if (hostAcceptsTableLanguage(capabilities, language)) {
    return language;
  }
  return hostAcceptsTableLanguage(capabilities, fallback) ? fallback : "english";
}

// What Admin > Settings sends for serverLanguage: omits it on hosts predating
// the field, and omits an unconfirmed/unsupported "chinese" so an old host
// never receives an unknown enum value and a new host whose capabilities have
// not landed yet keeps its already-saved "chinese" untouched.
export function tableLanguageForAdminSave(
  draft: TableLanguage | undefined,
  capabilities: LanguageCapabilities,
): TableLanguage | undefined {
  if (!draft) {
    return undefined;
  }
  return hostAcceptsTableLanguage(capabilities, draft) ? draft : undefined;
}

// Late browser-language suggestion for the setup wizard's first run: if the
// host confirms chineseTableLanguage after the wizard mounted (when
// capabilities were still null), pre-fill the browser's Chinese suggestion
// only while the server is still on its fresh English default and the admin
// has not picked a language themselves.
export function suggestSetupLanguage(input: {
  firstRun: boolean;
  savedLanguage: TableLanguage | undefined;
  currentLanguage: TableLanguage | null;
  touched: boolean;
  browserTag: string | null | undefined;
  capabilities: LanguageCapabilities;
}): TableLanguage | null {
  if (!input.firstRun || input.touched || input.savedLanguage !== "english" || input.currentLanguage !== "english") {
    return input.currentLanguage;
  }
  const suggested = languageFromLocale(input.browserTag);
  if (!suggested || !hostAcceptsTableLanguage(input.capabilities, suggested)) {
    return input.currentLanguage;
  }
  return suggested;
}

// Display names for any language string, falling back to the raw value if a
// newer server sends an enum value this build does not know yet.
export function tableLanguageLabel(language: string): { english: string; native: string } {
  return Object.hasOwn(TABLE_LANGUAGE_NAMES, language)
    ? TABLE_LANGUAGE_NAMES[language as TableLanguage]
    : { english: language, native: language };
}
