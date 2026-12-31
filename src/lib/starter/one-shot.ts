import type { Locale } from "../i18n/translate.ts";
import { createCampaign, getCampaignForUser, setDmOutline, type Campaign } from "@/lib/db/campaigns";
import { getClock, setClockInstant } from "@/lib/db/clock";
import { MINUTES_PER_DAY, MINUTES_PER_HOUR } from "@/lib/dm/calendar";

// The starter one-shot: a table that opens in ten minutes for people who
// have never played. One evening, level 1, a village, a crypt, a twist.
// The premise below is what the players read; the outline is the DM's
// secret spine, written into the campaign's DM outline so the story-arc
// planner keeps to it (src/lib/dm/arc.ts reads dmOutline). The heroes are
// src/lib/starter/pregens.ts, picked from the lobby.

// Six in the evening, the hour the premise opens on.
export const STARTER_HOUR = 18;

export const STARTER_ONE_SHOT = {
  id: "silent-bell",
  title: "The Silent Bell of Marrow's Crossing",
  tagline: "A one-evening adventure for newcomers, with ready-made heroes.",
  // What the players are told.
  description:
    "Marrow's Crossing is a river village of forty souls whose chapel bell has rung the hour for two hundred years. Three nights ago it stopped. The sexton has not been seen since, the ferry will not run after dark, and the village council will pay twenty gold a head to whoever finds out why. You arrive at dusk, as the fog comes off the water.",
  theme: "A fog-bound river village, a chapel on the hill, and the crypt beneath it",
  // The DM's secret spine. Short on purpose: a one-shot wants three beats
  // and a turn, not a saga.
  outline: [
    "ONE-SHOT, three beats, one evening. Keep scenes short, give the party a decision every few passages, and land the ending by the third beat. Level 1 throughout; no level-up.",
    "The truth: the sexton, Aldo Merrin, stole the chapel bell himself to pay a smuggler's debt. His brother-in-law Tam (the ferryman) helped him lower it into the flooded crypt under the chapel, meaning to sell it downriver. Aldo went back alone the next night to move it, disturbed the old dead, and was killed; he now walks the crypt as a ghoul. Tam is terrified, lying, and guilty.",
    "Beat 1, the village at dusk: the council's offer (Mother Hesk, sharp and tired), the empty sexton's cottage (a ledger with crossed-out debts and a smuggler's mark: a fish hook), Tam at the ferry who will not meet anyone's eye. A Persuasion or Insight success on Tam reveals the debt; a failure sends the party to the chapel with only the ledger. Reward curiosity, never block the path.",
    "Beat 2, the chapel and the crypt: the belfry's rope cut clean, drag marks to the crypt stair, the lower crypt knee-deep in black water. Threats, in order: a swarm of giant rats in the ossuary, a snare trap on the stair (DC 12 Perception to spot, 1d6 if sprung), then the ghoul that was Aldo in the bell chamber beside the bell. Four heroes at level 1 can take the ghoul; two or three should get the chance to lure it into the water or bar a door. Aldo still wears the sexton's key on a cord; the ghoul's paralysis is the danger to telegraph.",
    "Beat 3, the reckoning: the bell is found, the heroes decide what to say. If they expose Tam, the council banishes him and the ferry needs a new hand; if they cover for him, the bell rings again and the debt follows them downriver as a hook for another evening. Either way the bell is rung at dawn. Close with the sound carrying over the water, and ask each player what their hero does with twenty gold.",
    "Tone: gentle river gothic horror, fog and lamplight, no gore. NPC names: Mother Hesk (council), Tam Rill (ferryman), Aldo Merrin (sexton), Widow Pell (runs the inn, knows everyone's business, trades gossip for help with the stove).",
  ].join("\n\n"),
};

// The same evening in French (the official French SRD's terms): a table
// created by a French-reading creator keeps its whole premise, spine
// included, in the language the table plays in. English tables are unchanged.
export const STARTER_ONE_SHOT_FR = {
  title: "La cloche silencieuse de Gué-Marais",
  tagline: "Une aventure d’un soir pour débutants, avec des héros prêts à jouer.",
  description:
    "Gué-Marais est un village riverain de quarante âmes dont la cloche de la chapelle sonne les heures depuis deux cents ans. Il y a trois nuits, elle s’est tue. Le sonneur n’a plus donné signe de vie, le bac ne traverse plus après la nuit tombée, et le conseil du village paiera vingt pièces d’or à quiconque découvrira pourquoi. Vous arrivez au crépuscule, tandis que la brume monte de l’eau.",
  theme: "Un village au bord de la rivière noyé de brume, une chapelle sur la colline, et la crypte en dessous",
  outline: [
    "ONE-SHOT : trois temps, un soir. Garde les scènes courtes, offre une décision au groupe tous les deux ou trois passages, et conclus au troisième temps. Niveau 1 du début à la fin ; pas de montée de niveau.",
    "La vérité : le sonneur, Aldo Merrin, a lui-même volé la cloche de la chapelle pour payer une dette de contrebande. Son beau-frère Tam (le passeur) l’a aidé à la descendre dans la crypte inondée sous la chapelle, pour la vendre plus loin au fil de l’eau. Aldo est revenu seul la nuit suivante pour la déplacer, a dérangé les morts anciens, et y a laissé sa vie ; il hante à présent la crypte en goule. Tam, lui, est terrifié, menteur et coupable.",
    "Temps 1, le village au crépuscule : l’offre du conseil (mère Hesk, acérée et épuisée), la maisonnette vide du sonneur (un registre de dettes raturées et une marque de contrebandier : un hameçon), Tam au bac qui ne regarde personne dans les yeux. Un succès de Persuasion ou de Discernement sur Tam révèle la dette ; un échec envoie le groupe à la chapelle avec seulement le registre. Récompense la curiosité, ne bouche jamais le chemin.",
    "Temps 2, la chapelle et la crypte : la corde du beffroi tranchée net, des traînées de dragage jusqu’à l’escalier de la crypte, la crypte basse avec de l’eau noire jusqu’aux genoux. Les menaces, dans l’ordre : une nuée de rats géants dans l’ossuaire, un lacet dans l’escalier (DD 12 de Perception pour le repérer, 1d6 s’il se déclenche), puis la goule qu’était Aldo dans la chambre de la cloche, auprès de la cloche. Quatre héros de niveau 1 viennent à bout de la goule ; à deux ou trois, il faut pouvoir jouer de la ruse : l’attirer dans l’eau ou barricader une porte. Aldo porte toujours la clé du sonneur au bout d’un cordon ; la paralysie de la goule est le danger à annoncer.",
    "Temps 3, le règlement : la cloche est retrouvée, les héros décident de ce qu’ils diront. S’ils dénoncent Tam, le conseil le bannit et le bac cherche une nouvelle main ; s’ils le couvrent, la cloche sonnera de nouveau et la dette les suivra au fil de l’eau, en appât pour un autre soir. Dans tous les cas, la cloche sonne à l’aube. Conclus sur le son qui porte au-dessus de l’eau, et demande à chaque joueuse et joueur ce que son héros fait des vingt pièces d’or.",
    "Ton : horreur gothique fluviale tout en douceur, brume et lumières de lampe, rien de gore. PNJ : mère Hesk (conseil), Tam Rill (passeur), Aldo Merrin (sonneur), veuve Pell (tient l’auberge, sait tout de la vie de chacun, troque des ragots contre un coup de main à la cuisine).",
  ].join("\n\n"),
};

const STARTER_ONE_SHOT_TR = {
  title: "Marrow Geçidi’nin Sessiz Çanı",
  tagline: "Yeni başlayanlar için hazır kahramanlarla bir akşamlık macera.",
  description: "Marrow Geçidi, kırk kişinin yaşadığı bir nehir köyü. Şapelin çanı iki yüz yıldır her saat başı çalardı. Üç gece önce sustu. O günden beri çancı ortalıkta yok, sandal hava karardıktan sonra karşıya geçmiyor. Köy meclisi çanın neden sustuğunu öğrenenlere kişi başı yirmi altın verecek. Sudan sis yükselirken, gün batımında köye varıyorsunuz.",
  theme: "Sise gömülmüş bir nehir köyü, tepedeki şapel ve altındaki mahzen",
  outline: [
    "Tek akşamlık macera, üç aşama. Sahneleri kısa tut, gruba birkaç anlatımda bir karar verdir ve üçüncü aşamada bitir. Karakterler macera boyunca 1. seviyede kalır.",
    "Gerçek: Çancı Aldo Merrin, kaçakçılara olan borcunu kapatmak için şapelin çanını çaldı. Kayıkçı Tam Rill, akrabası Aldo’ya çanı nehrin aşağısında satmak üzere şapelin altındaki su basmış mahzene indirmesinde yardım etti. Aldo ertesi gece çanı taşımak için tek başına dönünce kadim ölüleri uyandırdı ve öldürüldü. Şimdi mahzende bir Ghoul olarak dolaşıyor. Tam hem suçlu hem korkuyor ve gerçeği saklıyor.",
    "Birinci aşama, gün batımında köy. Yorgun ve sivri dilli Hesk Ana meclisin teklifini iletir. Çancının boş evindeki defterde üstü çizili borçlar ve balık kancası biçiminde bir kaçakçı işareti vardır. Sandalın başındaki Tam kimseyle göz göze gelmez. Tam’a karşı başarılı bir Persuasion veya Insight testi borcu ortaya çıkarır. Başarısızlıkta grup elindeki defterle şapele gider. Merakı ödüllendir ve yolu kapatma.",
    "İkinci aşama, şapel ve mahzen. Çan ipi temizce kesilmiş, merdivene kadar sürükleme izleri var. Alt mahzende diz boyu kara su birikmiş. Sırayla kemiklikte dev sıçan sürüsü, merdivende bir kapan (fark etmek için ZS 12 Perception, tetiklenirse 1d6 hasar) ve çan odasında Aldo’dan dönüşen Ghoul bekler. Dört 1. seviye kahraman Ghoul ile baş edebilir. İki veya üç kahramana onu suya çekme veya kapıyı barikatla kapatma fırsatı ver. Aldo çancının anahtarını boynunda taşır. Ghoul’un felç tehlikesini önceden sezdir.",
    "Üçüncü aşama, hesaplaşma. Kahramanlar çanı bulur ve ne söyleyeceklerine karar verir. Tam’ı ele verirlerse meclis onu sürer ve yeni bir kayıkçı aranır. Onu korurlarsa çan yeniden çalar ve borcun ucu bir sonraki macera için nehrin aşağısına uzanır. Her durumda çan şafakta çalar. Suyun üzerinde yankılanan sesle bitir ve her oyuncuya kahramanının yirmi altınla ne yapacağını sor.",
    "Ton: nehir kıyısında hafif gotik korku, sis ve lamba ışığı. Kanlı tasvirlerden kaçın. Karakterler: meclisten Hesk Ana, kayıkçı Tam Rill, çancı Aldo Merrin, köyün dedikodularını bilen ve ocakta yardım karşılığında anlatan hancı Dul Pell.",
  ].join("\n\n"),
};

const STARTER_ONE_SHOT_ZH = {
  title: "髓渡村的无声钟",
  tagline: "专为新手准备的一晚短篇冒险，附带预设英雄。",
  description:
    "髓渡村是一座只有四十来人的河畔村落，小教堂的钟声两百年来准点报时。三夜前，钟声戛然而止。敲钟人自此下落不明，渡船入夜后不再开行，村议会悬赏每人二十枚金币，请人查明缘由。薄暮时分，河面起雾，你们抵达了村口。",
  theme: "雾气笼罩的河畔村落、山丘上的小教堂，以及教堂之下的地穴",
  outline: [
    "一晚短篇冒险，三幕结构。保持场景紧凑，每隔两三段叙述就给小队一个选择，在第三幕收尾。全程 1 级，不升级。",
    "真相：敲钟人奥尔多·梅林（Aldo Merrin）为了偿还走私者的债务，自己偷走了教堂大钟。他的妻兄渡夫塔姆（Tam）帮他把钟吊进教堂下方积水的地穴，打算顺流运去卖掉。次夜奥尔多独自折返挪动大钟时惊扰了沉睡的亡灵，丢了性命，如今化作食尸鬼（Ghoul）在地穴游荡。塔姆又怕又愧，满口谎言。",
    "第一幕，薄暮村口：村议会的委托（赫斯克大妈，精明而疲惫）、空荡的敲钟人小屋（一本划掉债务的账簿，上面留着走私者的鱼钩标记）、渡口边不敢与人对视的塔姆。对塔姆的游说或洞察检定成功可套出债务真相；失败则让小队凭账簿前往教堂。奖励探索与好奇心，绝不堵死推进路线。",
    "第二幕，教堂与地穴：钟楼绳索被利落割断，拖拽痕迹通向地穴台阶，下层地穴齐膝深的黑水。依次遭遇：骸骨室的巨鼠群、台阶上的套索陷阱（DC 12 察觉发现，触发造成 1d6 伤害），以及钟室大钟旁由奥尔多化作的食尸鬼。四名 1 级英雄可正面应对食尸鬼；两三人小队应有机会把它引入深水或堵门周旋。奥尔多颈间仍挂着敲钟人的钥匙；务必提前预警食尸鬼的麻痹威胁。",
    "第三幕，清算：大钟寻回，英雄们决定如何向村里交代。若揭发塔姆，村议会将其放逐，渡口需另觅渡夫；若替他隐瞒，钟声重响，但走私者的债务会顺流而下成为下一次冒险的引子。无论哪种选择，黎明时钟声都会再次敲响。以钟声回荡水面作结，问每位玩家他们的英雄打算怎么花这二十枚金币。",
    "基调：克制的河畔哥特惊悚，雾气与提灯光晕，不血腥。NPC：赫斯克大妈（村议会）、塔姆·里尔（渡夫）、奥尔多·梅林（敲钟人）、佩尔寡妇（经营旅店，消息灵通，帮她照看炉灶就会分享八卦）。",
  ].join("\n\n"),
};

// The seed the creator reads: the request’s language, English by default,
// so an English table’s stored premise and spine stay English.
export function starterSeedFor(locale: Locale) {
  if (locale === "fr") return { ...STARTER_ONE_SHOT, ...STARTER_ONE_SHOT_FR };
  if (locale === "tr") return { ...STARTER_ONE_SHOT, ...STARTER_ONE_SHOT_TR };
  if (locale === "zh") return { ...STARTER_ONE_SHOT, ...STARTER_ONE_SHOT_ZH };
  return STARTER_ONE_SHOT;
}

// narration: whether the server can read aloud (narrationAvailable in
// src/lib/capabilities.ts); unsaid, the table's switch starts on.
export function createStarterCampaign(userId: string, options: { solo: boolean; narration?: boolean; locale?: Locale }): Campaign {
  const seed = starterSeedFor(options.locale ?? "en");
  const tableLanguage =
    options.locale === "tr" ? "turkish" : options.locale === "zh" ? "chinese" : undefined;
  const campaign = createCampaign(userId, {
    title: seed.title,
    description: seed.description,
    theme: seed.theme,
    maxPlayers: options.solo ? 1 : 5,
    startingLevel: 1,
    difficulty: "normal",
    gameSettings: {
      dmMode: "ai",
      // The starter is played, not prepped: its lead meets the story as a
      // player does (issue 1688), as every new AI-run table's does.
      playUnspoiled: true,
      genre: "high_fantasy",
      campaignLength: "short",
      ...(tableLanguage ? { tableLanguage } : {}),
      ttsEnabled: options.narration ?? true,
      // The outline is written below, before anyone presses Begin, so the
      // setup pass stands aside (src/lib/dm/setup.ts runs only for a table
      // with no outline yet) and the arc planner builds from the outline.
      // The setting stays at its default; it has nothing to do here.
      aiStorySetup: true,
    },
  });
  setDmOutline(campaign.id, seed.outline);
  // "You arrive at dusk": the clock says so too. A new campaign's clock opens
  // at eight in the morning, and the DM narrates the hour the clock shows, so
  // the premise and the opening scene disagreed until a model thought to
  // pass the day itself. Only the hour moves: the day and the calendar stay
  // the ones the campaign opened with.
  const opened = getClock(campaign.id).instant;
  setClockInstant(campaign.id, opened - (opened % MINUTES_PER_DAY) + STARTER_HOUR * MINUTES_PER_HOUR);
  // Read back as the owner sees it, so the starter route reports the same
  // role POST /api/campaigns does.
  return getCampaignForUser(campaign.id, userId) ?? campaign;
}
