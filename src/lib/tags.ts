export type TonePreset =
  | 'narration'
  | 'conversational'
  | 'cinematic'
  | 'broadcast'
  | 'intimate';

export type PacingMode = 'measured' | 'natural' | 'brisk';
export type TagIntensity = 'subtle' | 'balanced' | 'cinematic';

export interface AudioTagDefinition {
  tag: string;
  label: string;
  category: 'vocal' | 'delivery' | 'pacing';
  description: string;
  example: string;
}

export const AUDIO_TAGS: AudioTagDefinition[] = [
  {
    tag: '[calm]',
    label: 'Calm',
    category: 'delivery',
    description: 'Grounded, unhurried, and steady baritone warmth.',
    example: '[calm] Take a slow breath before the doors open.',
  },
  {
    tag: '[warmly]',
    label: 'Warmly',
    category: 'delivery',
    description: 'Friendly, inviting, and conversational reassurance.',
    example: '[warmly] We are genuinely glad you made it tonight.',
  },
  {
    tag: '[serious]',
    label: 'Serious',
    category: 'delivery',
    description: 'Focused gravitas and quiet authority for key stakes.',
    example: '[serious] Everything changed at three minutes past midnight.',
  },
  {
    tag: '[whispers]',
    label: 'Whispers',
    category: 'delivery',
    description: 'Close-mic, hushed intimacy for secrets or tension.',
    example: '[whispers] Nobody else in the room knew the code.',
  },
  {
    tag: '[excited]',
    label: 'Excited',
    category: 'delivery',
    description: 'Lifted energy and bright forward momentum.',
    example: '[excited] And right there, the entire sky lit up in gold!',
  },
  {
    tag: '[dramatic]',
    label: 'Dramatic',
    category: 'delivery',
    description: 'Theatrical weight and deliberate cinematic emphasis.',
    example: '[dramatic] One decision would echo for a hundred years.',
  },
  {
    tag: '[reflective]',
    label: 'Reflective',
    category: 'delivery',
    description: 'Thoughtful, wistful cadence suited for memoir and essays.',
    example: '[reflective] Funny how the smallest summers stay the longest.',
  },
  {
    tag: '[curious]',
    label: 'Curious',
    category: 'delivery',
    description: 'Inquisitive upward inflection that pulls listeners forward.',
    example: '[curious] Have you ever wondered why the signal stops here?',
  },
  {
    tag: '[breath]',
    label: 'Breath',
    category: 'vocal',
    description: 'Natural human inhale before an important line.',
    example: 'I stood on the platform. [breath] Then the train arrived.',
  },
  {
    tag: '[laugh]',
    label: 'Laugh',
    category: 'vocal',
    description: 'Brief, genuine chuckle woven naturally into speech.',
    example: 'I swore I would never move back. [laugh] Famous last words.',
  },
  {
    tag: '[gasp]',
    label: 'Gasp',
    category: 'vocal',
    description: 'Sudden sharp intake of air for surprise or shock.',
    example: 'I turned the corner and [gasp] the vault was wide open.',
  },
  {
    tag: '[sigh]',
    label: 'Sigh',
    category: 'vocal',
    description: 'Soft exhale conveying relief, fatigue, or resignation.',
    example: '[sigh] At least we tried every single option we had.',
  },
  {
    tag: '[pause]',
    label: 'Pause',
    category: 'pacing',
    description: 'Clean beat of silence to let a point land.',
    example: 'Three years of silence. [pause] Then a single message.',
  },
];

export const TONE_PRESETS: Array<{
  id: TonePreset;
  label: string;
  summary: string;
}> = [
  {
    id: 'narration',
    label: 'Audiobook & Narration',
    summary: 'Balanced, resonant storytelling with natural breath pacing',
  },
  {
    id: 'conversational',
    label: 'Warm Conversational',
    summary: 'Relaxed, approachable podcast and essay delivery',
  },
  {
    id: 'cinematic',
    label: 'Cinematic Trailer',
    summary: 'Deep chest resonance with heightened dramatic contrast',
  },
  {
    id: 'broadcast',
    label: 'Studio Broadcast',
    summary: 'Crisp articulation for explainers, news, and product films',
  },
  {
    id: 'intimate',
    label: 'Late-Night Intimate',
    summary: 'Close-mic, soft-spoken tone for reflections and calm reads',
  },
];

export interface ScriptStarter {
  id: string;
  title: string;
  category: string;
  tonePreset: TonePreset;
  rawText: string;
  taggedText: string;
}

export const SCRIPT_STARTERS: ScriptStarter[] = [
  {
    id: 'documentary',
    title: 'Deep Ocean Documentary',
    category: 'Documentary',
    tonePreset: 'cinematic',
    rawText:
      'Four thousand meters below the Pacific, sunlight is only a rumor. No wind. No seasons. Just crushing silence. And then, out of the dark, a faint blue pulse answers back.',
    taggedText:
      '[calm] Four thousand meters below the Pacific, sunlight is only a rumor. [pause] [serious] No wind. No seasons. Just crushing silence. [breath] [whispers] And then, out of the dark, a faint blue pulse answers back.',
  },
  {
    id: 'audiobook',
    title: 'The Locked Study',
    category: 'Audiobook',
    tonePreset: 'narration',
    rawText:
      'I turned the brass key twice before pushing the oak door open. Dust hung in the afternoon beam like frozen snow. Honestly, I laughed to myself—after ten years away, the clock on the mantle was still ticking.',
    taggedText:
      '[reflective] I turned the brass key twice before pushing the oak door open. [breath] Dust hung in the afternoon beam like frozen snow. [laugh] Honestly, I laughed to myself—after ten years away, [warmly] the clock on the mantle was still ticking.',
  },
  {
    id: 'podcast',
    title: 'Late-Night Podcast Intro',
    category: 'Podcast',
    tonePreset: 'conversational',
    rawText:
      'Hey everyone, welcome back to the midnight studio. Pour yourself something warm, turn the volume down just a notch, and let us unpack the story nobody expected this week.',
    taggedText:
      '[warmly] Hey everyone, welcome back to the midnight studio. [breath] Pour yourself something warm, [calm] turn the volume down just a notch, [curious] and let us unpack the story nobody expected this week.',
  },
  {
    id: 'launch',
    title: 'Hardware Film Voiceover',
    category: 'Product Film',
    tonePreset: 'broadcast',
    rawText:
      'Most tools ask you to learn their language. We built one that listens to yours. Precision milled from a single block of aluminum, tuned for the quiet hours when your best work happens.',
    taggedText:
      '[serious] Most tools ask you to learn their language. [pause] [warmly] We built one that listens to yours. [calm] Precision milled from a single block of aluminum, tuned for the quiet hours when your best work happens.',
  },
];

export interface ScriptToken {
  type: 'text' | 'tag';
  value: string;
  known?: AudioTagDefinition;
}

const KNOWN_TAG_MAP = new Map<string, AudioTagDefinition>(
  AUDIO_TAGS.map((t) => [t.tag.toLowerCase(), t])
);

export function tokenizeTaggedScript(input: string): ScriptToken[] {
  const regex = /(\[[a-zA-Z][a-zA-Z\s_-]{1,24}\])/g;
  const tokens: ScriptToken[] = [];
  let lastIndex = 0;

  for (const match of input.matchAll(regex)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      tokens.push({ type: 'text', value: input.slice(lastIndex, idx) });
    }
    const rawTag = match[0];
    const normalized = rawTag.toLowerCase();
    tokens.push({
      type: 'tag',
      value: rawTag,
      known: KNOWN_TAG_MAP.get(normalized),
    });
    lastIndex = idx + rawTag.length;
  }

  if (lastIndex < input.length) {
    tokens.push({ type: 'text', value: input.slice(lastIndex) });
  }

  return tokens;
}

export function stripAudioTags(input: string): string {
  return input
    .replace(/\[[a-zA-Z][a-zA-Z\s_-]{1,24}\]\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .trim();
}

export function countScriptMetrics(input: string): {
  characters: number;
  spokenWords: number;
  tagCount: number;
  estimatedSeconds: number;
} {
  const tokens = tokenizeTaggedScript(input);
  let tagCount = 0;
  let spokenText = '';
  for (const token of tokens) {
    if (token.type === 'tag') {
      tagCount += 1;
    } else {
      spokenText += ' ' + token.value;
    }
  }
  const words = spokenText
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0);
  const spokenWords = words.length;
  // Average Adam narration pace ~145 words/min (~2.42 words/sec) + pause/vocal tag overhead
  const estimatedSeconds =
    spokenWords === 0 ? 0 : Math.max(1, Math.round(spokenWords / 2.4 + tagCount * 0.35));

  return {
    characters: input.length,
    spokenWords,
    tagCount,
    estimatedSeconds,
  };
}
