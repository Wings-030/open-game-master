// A player's hero does not cast a spell nobody asked for (full arc run
// 2026-12-28, #62): Wren's player wrote "I look at the plates in the frames
// as we pass", and the GM had her lay Guidance on Ode, a spell cast the turn
// before by its player's own card. Out of a fight only: in one, the hero's
// own turn is held to its player's words already (player-word.ts
// characterCallUnasked).
//
// Refused once a turn for each spell. Words that ask for magic without naming
// it ("I pray over her wounds") are the model's to read, so a call sent again
// with them as its reason stands (the same call word for word is answered as
// any repeat is: refused-calls-logic.ts sameCallAnswer). A player who wrote
// nothing since the GM spoke is not this either, since the scene may have been
// carried on for them.
import { spellFactsFor } from "@/lib/content";
import type { Campaign } from "@/lib/db/campaigns";
import type { DmTurn } from "@/lib/db/dm-turns";
import { getActiveEncounter } from "@/lib/db/encounters";
import { aiPlaysSheet } from "@/lib/dm/companion-command";
import { castAsked, spellNamesAt } from "@/lib/dm/cast-asked";
import { bareCast } from "@/lib/dm/slotless-cast-logic";
import { spellHeldProblem } from "@/lib/dm/cast-rules";
import { spellAuthorsFor } from "@/lib/dm/spell-authors";
import type { ToolError } from "@/lib/dm/tool-errors";
import { argsObject, linesOf, playerLinesSinceDm, type TurnContext } from "@/lib/dm/turn-context";
import { containsPhrase, hasHan, textKey, words } from "@/lib/language/text-logic";
import type { CharacterSheet } from "@/lib/schemas/sheet";

const ASKS_FOR_MAGIC = /(?<!\p{L})(?:cast|spell|magic|heal|bless|pray|prayer|chant|ritual|conjur|summon|enchant|incant|invoke|mend|cure)\p{L}*/iu;

// "Yes, do it." answers what the GM just offered, a spell as much as anything.
const SHORT_ANSWER = 5;

export function castUnasked(campaign: Campaign, turn: Pick<DmTurn, "actor" | "conversation" | "createdAt">, sheet: CharacterSheet | undefined, spell: string): ToolError | null {
  const fight = getActiveEncounter(campaign.id);
  if (turn.actor !== "ai" || !sheet || !spell.trim() || campaign.gameSettings.tableLanguage !== "english" || aiPlaysSheet(campaign, sheet) || (fight && fight.kind !== "scene")) {
    return null;
  }
  // A feature sent as a spell, and a spell the hero does not have, have a more
  // useful answer of their own.
  const facts = spellFactsFor(spell, spellAuthorsFor(campaign));
  if (!facts || spellHeldProblem(sheet, spell, facts)) {
    return null;
  }
  const lines = playerLinesSinceDm(campaign.id).filter((line) => Date.parse(line.createdAt) <= Date.parse(turn.createdAt));
  const own = lines.filter((line) => line.characterId === sheet.id);
  const names = spellNamesAt(campaign, spell);
  if (!own.length || own.some((line) => line.intent || words(line.content).length <= SHORT_ANSWER || ASKS_FOR_MAGIC.test(line.content)) || lines.some((line) => (line.intent?.spell && textKey(line.intent.spell) === textKey(spell)) || names.some((name) => containsPhrase(line.content, name)))) {
    return null;
  }
  const refusal = `${sheet.name}'s player did not ask for ${spell}, so it was not cast and nothing was spent.`;
  if (turn.conversation.some((message) => message.role === "tool" && String(message.content).includes(JSON.stringify(refusal).slice(1, -1)))) {
    return null;
  }
  return { error: `${refusal} What a hero casts is their player's to choose: tell what they did write, and never that ${sheet.name} cast it. If their words do ask for this magic in another way, send it again with those words as the reason.`, retry: true };
}

// A model can issue the tool directly, before the narration guard has
// anything to check. Read the same player's words on both paths.
const SPELL_CALLS = new Set(["aoe_damage", "cast_area", "cast_at_enemy", "cast_buff", "use_spell_slot", "heal", "pc_attack"]);

export async function checkSpokenCast(context: TurnContext, turn: DmTurn, name: string, rawArguments: string): Promise<ToolError | null> {
  if (turn.actor !== "ai" || !SPELL_CALLS.has(name)) return null;
  const args = argsObject(rawArguments);
  const caster = args.casterCharacterId ?? args.casterId ?? args.characterId;
  const spells = [args.spell, ...(Array.isArray(args.attacks) ? args.attacks.map((attack) => attack?.spell) : [])]
    .filter((spell): spell is string => typeof spell === "string" && Boolean(spell.trim()));
  if (!spells.length) return null;
  const sheet = typeof caster === "string" ? context.sheetsById.get(caster) : undefined;
  if (!sheet || aiPlaysSheet(context.campaign, sheet)) return null;
  const lines = linesOf(context, turn, sheet.id);
  if (!lines.some((line) => hasHan(line.content))) return null;
  for (const spell of new Set(spells)) {
    const names = spellNamesAt(context.campaign, spell, "chinese");
    if (!lines.some((line) => names.some((alias) => containsPhrase(line.content, alias)))) continue;
    if (!(await castAsked(context.campaign, { caster: sheet.name, spell }, lines, []))) {
      return { error: `${sheet.name}'s player did not request this cast of ${spell}. Nothing was spent. Ask before casting.`, refused: "rules" };
    }
    if (name === "aoe_damage" && lines.every((line) => !line.intent && bareCast(names, line.content))) {
      return { error: "Ask the player where to place the spell before casting it. Nothing was spent.", refused: "rules" };
    }
  }
  return null;
}
