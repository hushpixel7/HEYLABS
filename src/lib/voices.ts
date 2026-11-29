export type VoiceCategory =
  | 'creator_male'
  | 'creator_female'
  | 'narrator_specialist'
  | 'character_iconic';

export type GeminiPrebuiltVoice = 'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Zephyr';

export interface VoiceDefinition {
  id: string;
  name: string;
  category: VoiceCategory;
  categoryLabel: string;
  gender: 'Male' | 'Female' | 'Character';
  accent: string;
  register: string;
  summary: string;
  prebuiltVoiceName: GeminiPrebuiltVoice;
  voiceDesignStyle: string;
  sampleLine: string;
  isLicensedIconic?: boolean;
}

export const VOICE_CATEGORIES: Array<{
  id: 'all' | VoiceCategory;
  label: string;
}> = [
  { id: 'all', label: 'All Voices (27)' },
  { id: 'creator_male', label: 'Creator · Male' },
  { id: 'creator_female', label: 'Creator · Female' },
  { id: 'narrator_specialist', label: 'Narrators & Specialists' },
  { id: 'character_iconic', label: 'Character & Iconic' },
];

export const VOICES: VoiceDefinition[] = [
  // Popular Creator Voices — Male
  {
    id: 'adam',
    name: 'Adam',
    category: 'creator_male',
    categoryLabel: 'Popular Creator · Male',
    gender: 'Male',
    accent: 'American',
    register: 'Deep Baritone',
    summary: 'Warm, resonant narrator with grounded chest authority.',
    prebuiltVoiceName: 'Charon',
    voiceDesignStyle:
      'Adam: deep, rich American male baritone voice, warm chest resonance, grounded and authoritative',
    sampleLine:
      '[calm] Four thousand meters below the Pacific, sunlight is only a rumor. [pause] [serious] Then a faint blue pulse answers back.',
  },
  {
    id: 'brian',
    name: 'Brian',
    category: 'creator_male',
    categoryLabel: 'Popular Creator · Male',
    gender: 'Male',
    accent: 'American',
    register: 'Warm Baritone',
    summary: 'Steady, comforting voice ideal for explainers and narration.',
    prebuiltVoiceName: 'Charon',
    voiceDesignStyle:
      'Brian: deep, calm, reassuring American male voice, clean documentary and commercial clarity',
    sampleLine:
      '[warmly] Every great system starts with a single quiet question. [breath] Let us trace how it all fits together.',
  },
  {
    id: 'liam',
    name: 'Liam',
    category: 'creator_male',
    categoryLabel: 'Popular Creator · Male',
    gender: 'Male',
    accent: 'American',
    register: 'Clear Tenor',
    summary: 'Articulate young adult tone with bright conversational energy.',
    prebuiltVoiceName: 'Puck',
    voiceDesignStyle:
      'Liam: articulate, energetic young adult American male voice, bright conversational warmth and natural pace',
    sampleLine:
      '[excited] Welcome back to the channel! [breath] Today we are testing something we spent three months building.',
  },
  {
    id: 'josh',
    name: 'Josh',
    category: 'creator_male',
    categoryLabel: 'Popular Creator · Male',
    gender: 'Male',
    accent: 'American',
    register: 'Natural Mid-Baritone',
    summary: 'Modern podcast and creator cadence with effortless realism.',
    prebuiltVoiceName: 'Fenrir',
    voiceDesignStyle:
      'Josh: smooth, modern American male voice in his late 20s, natural conversational podcast cadence',
    sampleLine:
      '[warmly] Honestly, I did not expect this result at first. [laugh] Once we checked the numbers, everything clicked.',
  },
  {
    id: 'james',
    name: 'James',
    category: 'creator_male',
    categoryLabel: 'Popular Creator · Male',
    gender: 'Male',
    accent: 'British',
    register: 'Poised Baritone',
    summary: 'Sophisticated British delivery for prestige films and audiobooks.',
    prebuiltVoiceName: 'Charon',
    voiceDesignStyle:
      'James: sophisticated British male baritone, crisp Received Pronunciation, poised documentary gravitas',
    sampleLine:
      '[calm] Behind these stone walls lies three centuries of quiet craft. [pause] Nothing here was ever hurried.',
  },
  {
    id: 'daniel',
    name: 'Daniel',
    category: 'creator_male',
    categoryLabel: 'Popular Creator · Male',
    gender: 'Male',
    accent: 'British',
    register: 'Broadcast Baritone',
    summary: 'Clear, authoritative British newsroom and editorial presence.',
    prebuiltVoiceName: 'Fenrir',
    voiceDesignStyle:
      'Daniel: clear, steady British male broadcaster, measured authoritative delivery and crisp articulation',
    sampleLine:
      '[serious] Good evening. Tonight we examine the quiet shift reshaping how studios create audio.',
  },
  {
    id: 'charlie',
    name: 'Charlie',
    category: 'creator_male',
    categoryLabel: 'Popular Creator · Male',
    gender: 'Male',
    accent: 'Australian',
    register: 'Warm Tenor',
    summary: 'Friendly, easygoing Australian storyteller with natural charm.',
    prebuiltVoiceName: 'Puck',
    voiceDesignStyle:
      'Charlie: warm, casual Australian male voice, friendly approachable storytelling tone',
    sampleLine:
      '[warmly] Pull up a chair and take it easy. [breath] You are going to love how this coastal trail unfolds.',
  },

  // Popular Creator Voices — Female
  {
    id: 'jessica',
    name: 'Jessica',
    category: 'creator_female',
    categoryLabel: 'Popular Creator · Female',
    gender: 'Female',
    accent: 'American',
    register: 'Bright Alto',
    summary: 'Expressive, upbeat conversational voice for modern video.',
    prebuiltVoiceName: 'Kore',
    voiceDesignStyle:
      'Jessica: expressive, warm young American female voice, natural bright conversational sparkle',
    sampleLine:
      '[warmly] Hey! I am so glad you stopped by. [excited] Wait until you hear how clean this new setup sounds.',
  },
  {
    id: 'matilda',
    name: 'Matilda',
    category: 'creator_female',
    categoryLabel: 'Popular Creator · Female',
    gender: 'Female',
    accent: 'American',
    register: 'Warm Alto',
    summary: 'Melodic, reassuring audiobook and lifestyle narrator.',
    prebuiltVoiceName: 'Zephyr',
    voiceDesignStyle:
      'Matilda: warm, refined American female audiobook narrator, smooth melodic mid-range and calm clarity',
    sampleLine:
      '[reflective] Morning light always reached the kitchen window first. [breath] She poured the coffee and listened to the rain.',
  },
  {
    id: 'sarah',
    name: 'Sarah',
    category: 'creator_female',
    categoryLabel: 'Popular Creator · Female',
    gender: 'Female',
    accent: 'American',
    register: 'Soft Soprano-Alto',
    summary: 'Gentle, articulate clarity suited for calm guides and news.',
    prebuiltVoiceName: 'Zephyr',
    voiceDesignStyle:
      'Sarah: soft, articulate, reassuring American female voice, gentle clarity and warm poise',
    sampleLine:
      '[calm] Take one unhurried breath in. [pause] Notice how quickly the room settles when you slow down.',
  },
  {
    id: 'rachel',
    name: 'Rachel',
    category: 'creator_female',
    categoryLabel: 'Popular Creator · Female',
    gender: 'Female',
    accent: 'American',
    register: 'Balanced Alto',
    summary: 'Crisp, poised narrative clarity for long-form audiobooks.',
    prebuiltVoiceName: 'Kore',
    voiceDesignStyle:
      'Rachel: calm, poised American female narrator, clear crisp diction ideal for audiobooks and essays',
    sampleLine:
      '[serious] Chapter One. [pause] The letter had waited inside the desk drawer for fourteen winters.',
  },
  {
    id: 'bella',
    name: 'Bella',
    category: 'creator_female',
    categoryLabel: 'Popular Creator · Female',
    gender: 'Female',
    accent: 'American',
    register: 'Soft Velvety',
    summary: 'Intimate, breathy close-mic delivery for fiction and poetry.',
    prebuiltVoiceName: 'Zephyr',
    voiceDesignStyle:
      'Bella: soft, intimate, velvety American female voice, warm late-night close-mic storytelling cadence',
    sampleLine:
      '[whispers] Stay right where you are. [breath] Nobody else knows the garden gate is unlocked tonight.',
  },
  {
    id: 'amelia',
    name: 'Amelia',
    category: 'creator_female',
    categoryLabel: 'Popular Creator · Female',
    gender: 'Female',
    accent: 'British',
    register: 'Crisp Soprano',
    summary: 'Bright, expressive British voice with lively editorial charm.',
    prebuiltVoiceName: 'Kore',
    voiceDesignStyle:
      'Amelia: bright, cheerful British female voice, crisp articulate charm and lively natural inflection',
    sampleLine:
      '[curious] Have you ever noticed how London sounds completely different at five in the morning? [warmly] It feels like a secret.',
  },
  {
    id: 'grace',
    name: 'Grace',
    category: 'creator_female',
    categoryLabel: 'Popular Creator · Female',
    gender: 'Female',
    accent: 'American Southern',
    register: 'Gentle Alto',
    summary: 'Heartfelt, unhurried warmth for memoirs and personal stories.',
    prebuiltVoiceName: 'Zephyr',
    voiceDesignStyle:
      'Grace: gentle, poised warm Southern-inflected American female voice, soothing and heartfelt',
    sampleLine:
      '[warmly] Back home on the porch, nobody checked a watch after sundown. [reflective] Time just moved at the speed of conversation.',
  },

  // Narrators & Specialists
  {
    id: 'mark',
    name: 'Mark',
    category: 'narrator_specialist',
    categoryLabel: 'Narrator & Specialist',
    gender: 'Male',
    accent: 'American',
    register: 'Conversational Baritone',
    summary: 'Direct, relatable specialist voice for tutorials and briefings.',
    prebuiltVoiceName: 'Fenrir',
    voiceDesignStyle:
      'Mark: natural, grounded American male conversational specialist, relatable, crisp, and unhurried',
    sampleLine:
      '[warmly] Here is the part most guides skip over. [breath] Once you see this step, the rest takes ten seconds.',
  },
  {
    id: 'brittney',
    name: 'Brittney',
    category: 'narrator_specialist',
    categoryLabel: 'Narrator & Specialist',
    gender: 'Female',
    accent: 'American',
    register: 'Crisp Commercial',
    summary: 'Confident, upbeat specialist for product launches and promos.',
    prebuiltVoiceName: 'Kore',
    voiceDesignStyle:
      'Brittney: upbeat, crisp American female commercial and social specialist voice, clean modern energy',
    sampleLine:
      '[excited] Three clicks, zero clutter, and studio-ready audio in seconds. [warmly] Let us show you how it works.',
  },
  {
    id: 'allison',
    name: 'Allison',
    category: 'narrator_specialist',
    categoryLabel: 'Narrator & Specialist',
    gender: 'Female',
    accent: 'American',
    register: 'Editorial Alto',
    summary: 'Polished, trustworthy educator for courses and training.',
    prebuiltVoiceName: 'Zephyr',
    voiceDesignStyle:
      'Allison: polished, warm American female e-learning and corporate narrator, articulate and steady',
    sampleLine:
      '[calm] In this module, we will walk through three practical principles you can apply immediately.',
  },
  {
    id: 'christopher',
    name: 'Christopher',
    category: 'narrator_specialist',
    categoryLabel: 'Narrator & Specialist',
    gender: 'Male',
    accent: 'British',
    register: 'Literary Baritone',
    summary: 'Classic British audiobook narrator with nuanced literary pacing.',
    prebuiltVoiceName: 'Charon',
    voiceDesignStyle:
      'Christopher: deep, resonant British male audiobook narrator, classic literary warmth and refined diction',
    sampleLine:
      '[reflective] The fog had settled along the Thames long before the lamps were lit. [pause] Yet the old clock tower kept watch.',
  },
  {
    id: 'henry',
    name: 'Henry',
    category: 'narrator_specialist',
    categoryLabel: 'Narrator & Specialist',
    gender: 'Male',
    accent: 'British',
    register: 'Scholarly Baritone',
    summary: 'Composed, thoughtful voice suited for history and essays.',
    prebuiltVoiceName: 'Fenrir',
    voiceDesignStyle:
      'Henry: thoughtful, refined middle-aged British male voice, scholarly, measured, and composed',
    sampleLine:
      '[serious] What survived in the archive was not a crown or a treaty, [pause] but a single handwritten margin note.',
  },
  {
    id: 'archer',
    name: 'Archer',
    category: 'narrator_specialist',
    categoryLabel: 'Narrator & Specialist',
    gender: 'Male',
    accent: 'British',
    register: 'Crisp Tenor-Baritone',
    summary: 'Sharp, confident narrative drive for thrillers and games.',
    prebuiltVoiceName: 'Puck',
    voiceDesignStyle:
      'Archer: confident, sharp-witted British male voice, crisp modern drama and interactive storytelling',
    sampleLine:
      '[serious] Two exits, ninety seconds on the clock, and a locked stairwell. [breath] Pick your move.',
  },
  {
    id: 'william-shanks',
    name: 'William Shanks',
    category: 'narrator_specialist',
    categoryLabel: 'Narrator & Specialist',
    gender: 'Male',
    accent: 'Classical British',
    register: 'Theatrical Baritone',
    summary: 'Rich classical projection crafted for drama and period prose.',
    prebuiltVoiceName: 'Charon',
    voiceDesignStyle:
      'William Shanks: rich theatrical classical British male voice, Shakespearean resonance and commanding stage projection',
    sampleLine:
      '[dramatic] All the world is indeed a stage, [pause] and every whispered vow leaves an echo in the rafters.',
  },

  // Character & Iconic Voices
  {
    id: 'grandpa-spuds-oxley',
    name: 'Grandpa Spuds Oxley',
    category: 'character_iconic',
    categoryLabel: 'Character & Iconic',
    gender: 'Character',
    accent: 'Folksy Rural American',
    register: 'Gravelly Elder',
    summary: 'Warm, raspy grandfatherly storyteller full of folksy humor.',
    prebuiltVoiceName: 'Fenrir',
    voiceDesignStyle:
      'Grandpa Spuds Oxley: folksy, gravelly elderly country grandfather character voice, warm raspy chuckle and unhurried porch storytelling',
    sampleLine:
      '[laugh] Well now, pull up a stool! [warmly] Back in sixty-four, we fixed tractors with baling wire and stubbornness.',
  },
  {
    id: 'bunty',
    name: 'Bunty',
    category: 'character_iconic',
    categoryLabel: 'Character & Iconic',
    gender: 'Character',
    accent: 'Eccentric British',
    register: 'Animated Character',
    summary: 'Quirky, spirited character voice for animation and comedy.',
    prebuiltVoiceName: 'Puck',
    voiceDesignStyle:
      'Bunty: quirky, animated, high-spirited eccentric British character voice, playful theatrical energy',
    sampleLine:
      '[gasp] Oh, heavens above! [excited] Do not touch the teapot—that is where I hid the spare dragon keys!',
  },
  {
    id: 'michael-c-vincent',
    name: 'Michael C. Vincent',
    category: 'character_iconic',
    categoryLabel: 'Character & Iconic',
    gender: 'Character',
    accent: 'Classic Mid-Atlantic',
    register: 'Smoky Noir Baritone',
    summary: 'Vintage radio drama and detective noir narrator.',
    prebuiltVoiceName: 'Charon',
    voiceDesignStyle:
      'Michael C. Vincent: smooth, dramatic noir-era classic radio voice, rich mid-Atlantic poise and smoky gravitas',
    sampleLine:
      '[serious] Rain tapped against the neon sign outside my office. [breath] When a case walks in at midnight, it never brings good news.',
  },
  {
    id: 'sir-michael-caine',
    name: 'Sir Michael Caine',
    category: 'character_iconic',
    categoryLabel: 'Iconic Marketplace',
    gender: 'Character',
    accent: 'Cockney British',
    register: 'Iconic Elder Baritone',
    summary: 'Wry, unhurried British cinema wisdom with classic poise.',
    prebuiltVoiceName: 'Charon',
    voiceDesignStyle:
      'Sir Michael Caine inspired iconic Cockney-inflected British elder statesman cinema voice, wry, unhurried, unmistakable clipped wisdom',
    sampleLine:
      '[calm] You see, not a lot of people know this, [pause] but the quietest voice in the room usually runs the whole show.',
    isLicensedIconic: true,
  },
  {
    id: 'stan-lee',
    name: 'Stan Lee',
    category: 'character_iconic',
    categoryLabel: 'Iconic Marketplace',
    gender: 'Character',
    accent: 'Classic New York',
    register: 'Exuberant Storyteller',
    summary: 'Energetic, raspy comic-book legend warmth and flair.',
    prebuiltVoiceName: 'Puck',
    voiceDesignStyle:
      'Stan Lee inspired exuberant, raspy, warm New York comic-book legend voice, enthusiastic dramatic flair and playful grandfatherly energy',
    sampleLine:
      '[excited] Greetings, true believers! [laugh] Hold onto your hats, because this next chapter is pure magic. Excelsior!',
    isLicensedIconic: true,
  },
  {
    id: 'optimus-prime',
    name: 'Optimus Prime',
    category: 'character_iconic',
    categoryLabel: 'Iconic Marketplace',
    gender: 'Character',
    accent: 'Heroic Resonant',
    register: 'Commanding Bass-Baritone',
    summary: 'Towering, solemn heroic commander voice with deep gravitas.',
    prebuiltVoiceName: 'Charon',
    voiceDesignStyle:
      'Optimus Prime inspired towering, noble, deeply resonant heroic commander bass-baritone, slow measured gravitas and solemn resolve',
    sampleLine:
      '[dramatic] Freedom is the right of all sentient beings. [pause] [serious] No matter how dark the night, we stand together.',
    isLicensedIconic: true,
  },
];

export const DEFAULT_VOICE_ID = 'adam';

export function getVoiceById(voiceId?: string | null): VoiceDefinition {
  if (!voiceId) return VOICES[0];
  return VOICES.find((v) => v.id === voiceId) ?? VOICES[0];
}
