// Character creation, levelling and the saved pick all read the same option.
// Workshop authors own their labels, requirements and rules, even on a name match.
import { contentName } from "@/lib/content/names";
import { translate, translateContext, type Locale } from "@/lib/i18n/translate";
import { optionPicksSpells, optionReqWords, type OptionDef } from "./options";
import { isPoolKind } from "./workshop-pools";

export function optionWords(option: OptionDef, locale: Locale) {
  const needs = optionReqWords(option);
  const raw = { label: option.n, description: option.d, requirement: needs };
  if (locale !== "zh" || isPoolKind(option.k)) return raw;
  return {
    label: optionPicksSpells(option.k) ? contentName("spells", option.n, locale) : translateContext(locale, option.n, "builder.class.option"),
    description: translate(locale, option.d),
    requirement: needs ? translateContext(locale, needs, "builder.class.option") : null,
  };
}
