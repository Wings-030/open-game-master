// The published spell a name in another table language is: "Soins" is Cure
// Wounds, "Magie entdecken" Detect Magic, "火球术" Fireball.
// Read on a miss alone (src/lib/content/index.ts findSpellByName), so a spell
// or a table's homebrew that is itself called by such a word stays itself.
import { DE_NAMES_BY_TABLE } from "@/lib/content/names-de";
import { SPELL_NAMES_FR } from "@/lib/content/names-fr";
import { textKey } from "@/lib/language/text-logic";
import zhNames from "./names-zh.json";

// The catalog may carry several spellings of a slug (Hunter's Mark).
// Only rows actually present in the active pack can answer.
const slugsByName = new Map<string, Set<string>>();
for (const table of [SPELL_NAMES_FR, DE_NAMES_BY_TABLE.spells ?? {}, zhNames.spells]) {
  for (const [slug, written] of Object.entries(table)) {
    const key = textKey(written);
    const slugs = slugsByName.get(key) ?? new Set<string>();
    slugs.add(slug);
    slugsByName.set(key, slugs);
  }
}

export function publishedSpellNamed<T extends { slug: string }>(name: string, pack: () => T[]): T | null | undefined {
  const slugs = slugsByName.get(textKey(name));
  if (!slugs) return undefined;
  const matches = pack().filter((row) => slugs.has(row.slug));
  // An ambiguous translation must not fall through to an unrelated action.
  return matches.length > 1 ? null : matches[0];
}
