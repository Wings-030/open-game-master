import type { Locale } from "../i18n/translate.ts";

// Reading a preview is personal. The saved adventure and seated hero
// keep the original text when the preview language is display-only.
export function starterStorageLocale(reader: Locale): Locale {
  return reader === "fr" || reader === "tr" ? reader : "en";
}
