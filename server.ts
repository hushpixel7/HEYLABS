import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { getApp, getApps, initializeApp as initializeAdminApp } from 'firebase-admin/app';
import { getAuth as getAdminAuth, type DecodedIdToken } from 'firebase-admin/auth';
import { getVoiceById, type GeminiPrebuiltVoice, type VoiceDefinition } from './src/lib/voices.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const UNLIMITED_FREE_EMAIL = 'hushpixel7@gmail.com';

interface FirebaseConfigFile {
  projectId?: string;
}

function getFirebaseProjectId(): string {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  const parsed = JSON.parse(raw) as FirebaseConfigFile;
  if (!parsed.projectId || parsed.projectId === 'remixed-project-id') {
    throw new Error('Firebase projectId is not configured in firebase-applet-config.json');
  }
  return parsed.projectId;
}

function getFirebaseAdminAuth() {
  const projectId = getFirebaseProjectId();
  const adminApp = getApps().length ? getApp() : initializeAdminApp({ projectId });
  return getAdminAuth(adminApp);
}

interface AuthenticatedRequest extends Request {
  decodedToken?: DecodedIdToken;
  isUnlimitedFree?: boolean;
  clientIp?: string;
}

const bannedIps = new Set<string>();

function extractClientIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  let raw = '';
  if (typeof xff === 'string' && xff.trim().length > 0) {
    raw = xff.split(',')[0].trim();
  } else if (Array.isArray(xff) && xff.length > 0) {
    raw = String(xff[0]).split(',')[0].trim();
  } else {
    raw = req.socket.remoteAddress || req.ip || 'unknown';
  }
  if (raw.startsWith('::ffff:')) {
    raw = raw.slice(7);
  }
  return raw.slice(0, 64) || 'unknown';
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const clientIp = extractClientIp(req);
  req.clientIp = clientIp;

  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Please sign in to access HEY LABS.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing authentication token.' });
    return;
  }

  try {
    const decoded = await getFirebaseAdminAuth().verifyIdToken(token);
    if (!decoded.email) {
      res.status(403).json({ error: 'An account email is required.' });
      return;
    }
    const signInProvider = decoded.firebase?.sign_in_provider;
    const isPasswordProvider = signInProvider === 'password';
    if (!isPasswordProvider && !decoded.email_verified) {
      res.status(403).json({ error: 'A verified Google account is required.' });
      return;
    }

    const isUnlimitedFree =
      decoded.email.trim().toLowerCase() === UNLIMITED_FREE_EMAIL &&
      decoded.email_verified === true;

    if (!isUnlimitedFree && bannedIps.has(clientIp)) {
      res.status(403).json({
        error: 'Access from this IP address has been restricted by the administrator.',
      });
      return;
    }

    req.decodedToken = decoded;
    req.isUnlimitedFree = isUnlimitedFree;
    next();
  } catch {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
  }
}

function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.isUnlimitedFree) {
    res.status(403).json({ error: 'Administrator privileges required.' });
    return;
  }
  next();
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

type TonePreset = 'narration' | 'conversational' | 'cinematic' | 'broadcast' | 'intimate';
type PacingMode = 'measured' | 'natural' | 'brisk';
type TagIntensity = 'subtle' | 'balanced' | 'cinematic';

const TONE_DESCRIPTIONS: Record<TonePreset, string> = {
  narration: 'calm, resonant audiobook narrator with warm baritone poise',
  conversational: 'relaxed, friendly, approachable podcast host speaking naturally',
  cinematic: 'deep, commanding cinematic storyteller with rich low-end gravitas',
  broadcast: 'crisp, articulate studio voiceover presenter with clean diction',
  intimate: 'soft-spoken, close-microphone late-night storyteller, quiet and reflective',
};

const PACING_DESCRIPTIONS: Record<PacingMode, string> = {
  measured: 'measured, unhurried, deliberate pacing with generous phrasing',
  natural: 'natural human conversational cadence',
  brisk: 'crisp, confident, slightly brisk forward pacing',
};

const DELIVERY_TAG_STYLES: Record<string, string> = {
  calm: 'calm, composed, steady and soothing',
  warmly: 'warm, affectionate, gently smiling tone',
  serious: 'grave, serious, focused authority and weight',
  whispers: 'hushed, quiet close-mic whisper, intimate and tense',
  excited: 'energized, enthusiastic, bright lifted inflection',
  dramatic: 'dramatic, theatrical weight and heightened emotional emphasis',
  reflective: 'wistful, thoughtful, introspective cadence',
  curious: 'inquisitive, intrigued, slightly lifted questioning tone',
  sigh: 'softly exhaling with quiet resignation or relief',
};

const VOCAL_INLINE_MAP: Record<string, string> = {
  breath: '<breath>',
  breathe: '<breath>',
  inhale: '<breath>',
  sigh: '<breath>',
  sighs: '<breath>',
  laugh: '<laugh>',
  laughs: '<laugh>',
  chuckle: '<laugh>',
  gasp: '<gasp>',
  gasps: '<gasp>',
  pause: '...',
  beat: '...',
};

interface SpeechSegment {
  deliveryTag: string | null;
  text: string;
}

function stripExistingTags(input: string): string {
  return input
    .replace(/\[[a-zA-Z][a-zA-Z\s_-]{1,24}\]\s*/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,!?;:])/g, '$1')
    .trim();
}

function parseScriptIntoSegments(taggedText: string): SpeechSegment[] {
  const tokenRegex = /\[([a-zA-Z][a-zA-Z\s_-]{1,24})\]/g;
  const rawSegments: SpeechSegment[] = [];
  let currentStyle: string | null = null;
  let currentBuffer = '';
  let lastIndex = 0;

  for (const match of taggedText.matchAll(tokenRegex)) {
    const idx = match.index ?? 0;
    if (idx > lastIndex) {
      currentBuffer += taggedText.slice(lastIndex, idx);
    }
    const tagKey = match[1].trim().toLowerCase();

    if (tagKey in VOCAL_INLINE_MAP) {
      currentBuffer += ` ${VOCAL_INLINE_MAP[tagKey]} `;
      // If sigh also shifts delivery slightly, note it when buffer is empty
      if (tagKey === 'sigh' && !currentStyle) {
        currentStyle = 'sigh';
      }
    } else if (tagKey in DELIVERY_TAG_STYLES) {
      const flushed = currentBuffer.replace(/\s{2,}/g, ' ').trim();
      if (flushed) {
        rawSegments.push({ deliveryTag: currentStyle, text: flushed });
        currentBuffer = '';
      }
      currentStyle = tagKey;
    } else {
      // Unknown bracket tag: treat as subtle style hint if text is empty, never read bracket literally
      const flushed = currentBuffer.replace(/\s{2,}/g, ' ').trim();
      if (flushed) {
        rawSegments.push({ deliveryTag: currentStyle, text: flushed });
        currentBuffer = '';
      }
      currentStyle = tagKey;
    }

    lastIndex = idx + match[0].length;
  }

  if (lastIndex < taggedText.length) {
    currentBuffer += taggedText.slice(lastIndex);
  }

  const tail = currentBuffer.replace(/\s{2,}/g, ' ').trim();
  if (tail) {
    rawSegments.push({ deliveryTag: currentStyle, text: tail });
  }

  // Filter out segments that contain only vocal cues/punctuation without speakable words,
  // merging them onto adjacent segments so TTS always has words to speak.
  const validSegments: SpeechSegment[] = [];
  for (const seg of rawSegments) {
    const hasWords = /[a-zA-Z0-9\u00C0-\u024F]/.test(
      seg.text.replace(/<(breath|laugh|gasp)>/g, '')
    );
    if (!hasWords) {
      if (validSegments.length > 0) {
        validSegments[validSegments.length - 1].text =
          `${validSegments[validSegments.length - 1].text} ${seg.text}`.trim();
      }
      continue;
    }
    validSegments.push(seg);
  }

  // Cap at 5 segments to keep multi-emotion stitching fast and cohesive
  if (validSegments.length > 5) {
    const merged: SpeechSegment[] = validSegments.slice(0, 4);
    const remainderText = validSegments
      .slice(4)
      .map((s) => s.text)
      .join(' ');
    merged.push({
      deliveryTag: validSegments[4].deliveryTag,
      text: remainderText,
    });
    return merged;
  }

  return validSegments;
}

interface ParsedWav {
  sampleRate: number;
  numChannels: number;
  bitsPerSample: number;
  pcmData: Buffer;
}

function extractWavPcm(wavBuffer: Buffer): ParsedWav {
  // Verify RIFF/WAVE header; fallback to standard 44-byte offset if non-standard
  if (
    wavBuffer.length < 44 ||
    wavBuffer.toString('ascii', 0, 4) !== 'RIFF' ||
    wavBuffer.toString('ascii', 8, 12) !== 'WAVE'
  ) {
    return {
      sampleRate: 24000,
      numChannels: 1,
      bitsPerSample: 16,
      pcmData: wavBuffer.subarray(Math.min(44, wavBuffer.length)),
    };
  }

  let sampleRate = 24000;
  let numChannels = 1;
  let bitsPerSample = 16;
  let pcmData: Buffer = wavBuffer.subarray(44);

  let offset = 12;
  while (offset + 8 <= wavBuffer.length) {
    const chunkId = wavBuffer.toString('ascii', offset, offset + 4);
    const chunkSize = wavBuffer.readUInt32LE(offset + 4);
    const dataStart = offset + 8;
    const dataEnd = Math.min(dataStart + chunkSize, wavBuffer.length);

    if (chunkId === 'fmt ' && chunkSize >= 16 && dataStart + 16 <= wavBuffer.length) {
      numChannels = wavBuffer.readUInt16LE(dataStart + 2);
      sampleRate = wavBuffer.readUInt32LE(dataStart + 4);
      bitsPerSample = wavBuffer.readUInt16LE(dataStart + 14);
    } else if (chunkId === 'data') {
      pcmData = wavBuffer.subarray(dataStart, dataEnd);
      break;
    }

    // RIFF chunks are word-aligned (even byte boundary)
    offset = dataStart + chunkSize + (chunkSize % 2);
  }

  return { sampleRate, numChannels, bitsPerSample, pcmData };
}

function buildWavFromPcm(
  pcmChunks: Buffer[],
  sampleRate: number,
  numChannels: number,
  bitsPerSample: number
): Buffer {
  const gapBytes = Math.floor((sampleRate * numChannels * (bitsPerSample / 8) * 110) / 1000);
  // Align silence gap to frame size
  const frameAlign = numChannels * (bitsPerSample / 8);
  const alignedGap = gapBytes - (gapBytes % frameAlign);
  const silenceGap = alignedGap > 0 ? Buffer.alloc(alignedGap, 0) : Buffer.alloc(0);

  const combinedParts: Buffer[] = [];
  pcmChunks.forEach((chunk, index) => {
    if (index > 0 && silenceGap.length > 0) {
      combinedParts.push(silenceGap);
    }
    combinedParts.push(chunk);
  });

  const totalPcm = Buffer.concat(combinedParts);
  const header = Buffer.alloc(44);
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;

  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + totalPcm.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16); // PCM fmt chunk size
  header.writeUInt16LE(1, 20); // AudioFormat = 1 (PCM)
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(totalPcm.length, 40);

  return Buffer.concat([header, totalPcm]);
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      const transient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
      if (!transient || attempt === retries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 450 * (attempt + 1)));
    }
  }
  throw lastErr;
}

async function runAutoTag(
  ai: GoogleGenAI,
  rawInput: string,
  intensity: TagIntensity = 'balanced',
  voice: VoiceDefinition = getVoiceById('adam')
): Promise<{
  taggedText: string;
  recommendedTone: TonePreset;
  summary: string;
  tagCount: number;
}> {
  const cleanText = stripExistingTags(rawInput);
  const densityGuide =
    intensity === 'subtle'
      ? 'Insert only 1 to 3 essential tags at the strongest emotional transitions.'
      : intensity === 'cinematic'
        ? 'Insert expressive performance cues richly across key beats, shifts, breaths, and dramatic pauses without cluttering every single word.'
        : 'Insert a balanced, natural number of tags at phrasing boundaries, emotional shifts, and human breaths.';

  const systemInstruction = `You are an expert voice-directing assistant for "${voice.name}" (${voice.voiceDesignStyle}).
Your job is to annotate the user's script with inline expressive audio tags so ${voice.name} delivers a lifelike, human performance.

STRICT RULES:
1. NEVER rewrite, alter, add, or delete any of the user's spoken words, punctuation, or spelling. Preserve the exact spoken text verbatim.
2. ONLY insert tags from this exact approved list:
   - Delivery cues: [calm], [warmly], [serious], [whispers], [excited], [dramatic], [reflective], [curious]
   - Vocal bursts: [breath], [laugh], [gasp], [sigh]
   - Pacing: [pause]
3. Place delivery cues right before the clause or sentence they govern. Place [breath], [laugh], [gasp], [sigh], and [pause] at natural breathing or beat points.
4. ${densityGuide}
5. Also pick the single best overall tone preset from: narration, conversational, cinematic, broadcast, intimate.
6. Write a concise 1-sentence directing note in summary explaining your tag choices.`;

  const callTagModel = async (model: string, useThinking: boolean) => {
    return ai.models.generateContent({
      model,
      contents: cleanText,
      config: {
        ...(useThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            taggedText: {
              type: Type.STRING,
              description: 'The exact user script with inline [tag] markers inserted.',
            },
            recommendedTone: {
              type: Type.STRING,
              description: 'One of: narration, conversational, cinematic, broadcast, intimate',
            },
            summary: {
              type: Type.STRING,
              description: 'One-sentence directing rationale for the tags.',
            },
          },
          required: ['taggedText', 'recommendedTone', 'summary'],
        },
      },
    });
  };

  let response;
  try {
    response = await withRetry(() => callTagModel('gemini-4-hydrogen', true), 1);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('404')) {
      response = await withRetry(() => callTagModel('gemini-3.1-flash-lite', false), 1);
    } else {
      throw err;
    }
  }

  const parsed = JSON.parse((response.text ?? '{}').trim()) as {
    taggedText?: string;
    recommendedTone?: string;
    summary?: string;
  };

  const taggedText = (parsed.taggedText || cleanText).trim();
  const validTones: TonePreset[] = [
    'narration',
    'conversational',
    'cinematic',
    'broadcast',
    'intimate',
  ];
  const recommendedTone = validTones.includes(parsed.recommendedTone as TonePreset)
    ? (parsed.recommendedTone as TonePreset)
    : 'narration';

  const matches = taggedText.match(/\[[a-zA-Z][a-zA-Z\s_-]{1,24}\]/g);
  return {
    taggedText,
    recommendedTone,
    summary:
      parsed.summary ||
      `Added natural breathing beats and emotional delivery cues tailored for ${voice.name}.`,
    tagCount: matches ? matches.length : 0,
  };
}

function buildVoiceStyle(
  voice: VoiceDefinition,
  tonePreset: TonePreset,
  pacing: PacingMode,
  expressiveness: number,
  clarity: number,
  deliveryTag: string | null
): string {
  const baseTone = TONE_DESCRIPTIONS[tonePreset] ?? TONE_DESCRIPTIONS.narration;
  const paceDesc = PACING_DESCRIPTIONS[pacing] ?? PACING_DESCRIPTIONS.natural;

  const exprDesc =
    expressiveness >= 75
      ? 'highly expressive dynamic range and vivid emotional inflection'
      : expressiveness <= 30
        ? 'restrained, even-keeled, understated delivery'
        : 'natural, nuanced emotional inflection';

  const clarityDesc =
    clarity >= 75
      ? 'studio condenser microphone proximity, crisp articulation'
      : 'warm, organic room presence';

  const tagDesc = deliveryTag
    ? DELIVERY_TAG_STYLES[deliveryTag] ?? `${deliveryTag} vocal delivery`
    : null;

  const parts = [
    voice.voiceDesignStyle,
    baseTone,
    paceDesc,
    exprDesc,
    clarityDesc,
  ];
  if (tagDesc) {
    parts.push(`current line delivery: ${tagDesc}`);
  }
  return parts.join('; ');
}

function formatApiError(err: unknown): { status: number; message: string } {
  const rawMsg = err instanceof Error ? err.message : String(err);
  if (rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('403')) {
    return {
      status: 403,
      message:
        'Gemini API access could not be authorized. Please verify your API key in Settings > Secrets.',
    };
  }
  if (rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('429')) {
    return {
      status: 429,
      message:
        'Speech generation quota was temporarily reached. Please wait a moment and try again.',
    };
  }
  if (rawMsg.includes('GEMINI_API_KEY is not configured')) {
    return {
      status: 500,
      message: 'GEMINI_API_KEY is missing in the server environment.',
    };
  }
  return {
    status: 500,
    message: rawMsg || 'Unable to complete request.',
  };
}

async function synthesizeWithVoice(
  text: string,
  style: string,
  prebuiltVoiceName: GeminiPrebuiltVoice
): Promise<Buffer> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in environment.');
  }

  const aiDefault = getAiClient();
  const aiAlpha = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1alpha',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const cleanTextForPrompt = text
    .replace(/<breath>/g, ' ')
    .replace(/<laugh>/g, ' (chuckles softly) ')
    .replace(/<gasp>/g, ' (gasps softly) ')
    .replace(/\s{2,}/g, ' ')
    .trim();

  const attempts: Array<{
    name: string;
    run: () => Promise<string | undefined>;
  }> = [
    {
      name: 'gemini-3.8-flash-tts (default + speechMetadata)',
      run: async () => {
        const res = await aiDefault.models.generateContent({
          model: 'gemini-3.8-flash-tts',
          contents: [{ role: 'user', parts: [{ text, speechMetadata: { style } }] }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: prebuiltVoiceName } },
            },
          },
        });
        return res.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      },
    },
    {
      name: 'gemini-3.8-flash-tts (v1alpha + speechMetadata)',
      run: async () => {
        const res = await aiAlpha.models.generateContent({
          model: 'gemini-3.8-flash-tts',
          contents: [{ role: 'user', parts: [{ text, speechMetadata: { style } }] }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: prebuiltVoiceName } },
            },
          },
        });
        return res.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      },
    },
    {
      name: 'gemini-3.8-flash-lite-tts (v1alpha + speechMetadata)',
      run: async () => {
        const res = await aiAlpha.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [{ role: 'user', parts: [{ text, speechMetadata: { style } }] }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: prebuiltVoiceName } },
            },
          },
        });
        return res.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      },
    },
    {
      name: 'gemini-2.5-flash-preview-tts (default + speechConfig)',
      run: async () => {
        const res = await aiDefault.models.generateContent({
          model: 'gemini-2.5-flash-preview-tts',
          contents: [
            {
              role: 'user',
              parts: [{ text: `Say in this style (${style}): ${cleanTextForPrompt}` }],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: prebuiltVoiceName } },
            },
          },
        });
        return res.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      },
    },
  ];

  let lastErr: unknown;
  for (const attempt of attempts) {
    try {
      const b64 = await withRetry(attempt.run, 1);
      if (b64) {
        console.log(`[HEY LABS TTS:${prebuiltVoiceName}] Success via ${attempt.name}`);
        return Buffer.from(b64, 'base64');
      }
    } catch (err) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`[HEY LABS TTS:${prebuiltVoiceName}] ${attempt.name} failed: ${msg.slice(0, 180)}`);
    }
  }

  throw lastErr instanceof Error
    ? lastErr
    : new Error('Speech synthesis returned an empty audio payload.');
}

interface CachedDemoAudio {
  audioBase64: string;
  mimeType: string;
  durationSeconds: number;
  voiceId: string;
  voiceName: string;
  sampleLine: string;
}

const demoAudioCache = new Map<string, CachedDemoAudio>();
const demoInFlight = new Map<string, Promise<CachedDemoAudio>>();

async function getOrSynthesizeVoiceDemo(voice: VoiceDefinition): Promise<CachedDemoAudio> {
  const existing = demoAudioCache.get(voice.id);
  if (existing) {
    return existing;
  }
  const pending = demoInFlight.get(voice.id);
  if (pending) {
    return pending;
  }

  const job = (async () => {
    const segments = parseScriptIntoSegments(voice.sampleLine);
    const segmentBuffers = await Promise.all(
      segments.map(async (seg) => {
        const style = buildVoiceStyle(
          voice,
          'narration',
          'natural',
          72,
          84,
          seg.deliveryTag
        );
        return synthesizeWithVoice(seg.text, style, voice.prebuiltVoiceName);
      })
    );

    let finalWavBuffer: Buffer;
    let sampleRate = 24000;
    let numChannels = 1;
    let bitsPerSample = 16;

    if (segmentBuffers.length === 1) {
      const single = segmentBuffers[0];
      if (single.length >= 4 && single.toString('ascii', 0, 4) === 'RIFF') {
        finalWavBuffer = single;
        const parsed = extractWavPcm(finalWavBuffer);
        sampleRate = parsed.sampleRate;
        numChannels = parsed.numChannels;
        bitsPerSample = parsed.bitsPerSample;
      } else {
        finalWavBuffer = buildWavFromPcm([single], sampleRate, numChannels, bitsPerSample);
      }
    } else {
      const parsedSegments = segmentBuffers.map(extractWavPcm);
      sampleRate = parsedSegments[0].sampleRate;
      numChannels = parsedSegments[0].numChannels;
      bitsPerSample = parsedSegments[0].bitsPerSample;
      finalWavBuffer = buildWavFromPcm(
        parsedSegments.map((p) => p.pcmData),
        sampleRate,
        numChannels,
        bitsPerSample
      );
    }

    const finalPcm = extractWavPcm(finalWavBuffer);
    const bytesPerSec = sampleRate * numChannels * (bitsPerSample / 8);
    const durationSeconds =
      bytesPerSec > 0 ? Number((finalPcm.pcmData.length / bytesPerSec).toFixed(2)) : 0;

    const payload: CachedDemoAudio = {
      audioBase64: finalWavBuffer.toString('base64'),
      mimeType: 'audio/wav',
      durationSeconds,
      voiceId: voice.id,
      voiceName: voice.name,
      sampleLine: voice.sampleLine,
    };
    demoAudioCache.set(voice.id, payload);
    return payload;
  })();

  demoInFlight.set(voice.id, job);
  try {
    return await job;
  } finally {
    demoInFlight.delete(voice.id);
  }
}

const NAYAPAY_NUMBER = '03035265794';

function resolveSafeAppOrigin(req: Request): string {
  const configured = (process.env.APP_URL || '').trim();
  if (configured && configured !== 'MY_APP_URL') {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // Fallback to host header
    }
  }
  const host = String(req.headers['x-forwarded-host'] || req.get('host') || 'localhost:3000')
    .split(',')[0]
    .trim()
    .replace(/[^a-zA-Z0-9.:-]/g, '');
  const protoHeader = String(req.headers['x-forwarded-proto'] || req.protocol || 'https')
    .split(',')[0]
    .trim();
  const proto = protoHeader === 'http' ? 'http' : 'https';
  return `${proto}://${host || 'localhost:3000'}`;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/robots.txt', (req: Request, res: Response) => {
    const origin = resolveSafeAppOrigin(req);
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const origin = resolveSafeAppOrigin(req);
    const today = new Date().toISOString().slice(0, 10);
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${origin}/</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`
    );
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, brand: 'HEY LABS', voice: 'Adam', voicesCount: 27 });
  });

  app.get('/api/payments/config', (_req: Request, res: Response) => {
    res.json({
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
      nayapayNumber: NAYAPAY_NUMBER,
      nayapayAccountTitle: 'HEY LABS',
      pkrEstimates: {
        starter: 280,
        pro: 3350,
      },
    });
  });

  app.post('/api/payments/stripe/create-checkout-session', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
      if (!stripeKey) {
        res.status(503).json({
          error:
            'Stripe Checkout is not configured yet (missing STRIPE_SECRET_KEY in Settings > Secrets). Use NayaPay (03035265794) or add your Stripe secret key.',
        });
        return;
      }

      const body = req.body as { plan?: unknown };
      const plan = body.plan === 'starter' || body.plan === 'pro' ? body.plan : null;
      if (!plan) {
        res.status(400).json({ error: 'Valid plan (starter or pro) is required.' });
        return;
      }

      const uid = req.decodedToken?.uid || '';
      const email = req.decodedToken?.email || '';
      const origin = resolveSafeAppOrigin(req);

      const unitAmount = plan === 'pro' ? '1199' : '100';
      const productName =
        plan === 'pro'
          ? 'HEY LABS Pro Plan — 90 Monthly Credits'
          : 'HEY LABS Starter Plan — 30,000 Monthly Credits';

      const params = new URLSearchParams({
        mode: 'payment',
        'line_items[0][price_data][currency]': 'usd',
        'line_items[0][price_data][unit_amount]': unitAmount,
        'line_items[0][price_data][product_data][name]': productName,
        'line_items[0][quantity]': '1',
        'metadata[uid]': uid,
        'metadata[plan]': plan,
        success_url: `${origin}/?stripe_session_id={CHECKOUT_SESSION_ID}&plan=${plan}`,
        cancel_url: `${origin}/?stripe_cancelled=1`,
      });
      if (email) {
        params.set('customer_email', email);
      }

      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      });

      const stripeData = (await stripeRes.json()) as {
        id?: string;
        url?: string;
        error?: { message?: string };
      };

      if (!stripeRes.ok || !stripeData.id || !stripeData.url) {
        res.status(502).json({
          error: stripeData.error?.message || 'Unable to start Stripe Checkout session.',
        });
        return;
      }

      res.json({
        sessionId: stripeData.id,
        checkoutUrl: stripeData.url,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to start Stripe Checkout.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/payments/stripe/verify-session', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const stripeKey = (process.env.STRIPE_SECRET_KEY || '').trim();
      if (!stripeKey) {
        res.status(503).json({
          error: 'STRIPE_SECRET_KEY is not configured in server environment.',
        });
        return;
      }

      const body = req.body as { sessionId?: unknown };
      const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
      if (!/^cs_[a-zA-Z0-9_]{8,128}$/.test(sessionId)) {
        res.status(400).json({ error: 'Invalid Stripe Checkout session ID.' });
        return;
      }

      const stripeRes = await fetch(
        `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}?expand[]=payment_intent.payment_method`,
        {
          headers: {
            Authorization: `Bearer ${stripeKey}`,
          },
        }
      );

      const session = (await stripeRes.json()) as {
        id?: string;
        payment_status?: string;
        metadata?: { uid?: string; plan?: string };
        payment_intent?: {
          payment_method?: {
            card?: { last4?: string };
          };
        };
        error?: { message?: string };
      };

      if (!stripeRes.ok) {
        res.status(502).json({
          error: session.error?.message || 'Unable to verify Stripe Checkout session.',
        });
        return;
      }

      if (session.payment_status !== 'paid') {
        res.status(402).json({
          error: 'Stripe payment has not been completed yet.',
        });
        return;
      }

      if (session.metadata?.uid && session.metadata.uid !== req.decodedToken?.uid) {
        res.status(403).json({
          error: 'This Stripe session belongs to a different account.',
        });
        return;
      }

      const plan =
        session.metadata?.plan === 'pro' || session.metadata?.plan === 'starter'
          ? session.metadata.plan
          : null;
      if (!plan) {
        res.status(400).json({ error: 'Verified Stripe session is missing plan metadata.' });
        return;
      }

      const rawLast4 = session.payment_intent?.payment_method?.card?.last4 || '0000';
      const cardLast4 = /^[0-9]{4}$/.test(rawLast4) ? rawLast4 : '0000';

      res.json({
        verified: true,
        sessionId: session.id || sessionId,
        plan,
        cardLast4,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to verify Stripe payment.';
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/voice-demo', async (req: Request, res: Response) => {
    try {
      const clientIp = extractClientIp(req);
      if (bannedIps.has(clientIp)) {
        res.status(403).json({
          error: 'Access from this IP address has been restricted by the administrator.',
        });
        return;
      }
      const body = req.body as { voiceId?: string };
      const voice = getVoiceById(body.voiceId);
      const demo = await getOrSynthesizeVoiceDemo(voice);
      res.json(demo);
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/session/check', requireFirebaseAuth, (req: AuthenticatedRequest, res: Response) => {
    const provider =
      req.decodedToken?.firebase?.sign_in_provider === 'google.com'
        ? 'google.com'
        : 'password';
    res.json({
      ip: req.clientIp || 'unknown',
      authProvider: provider,
      isAdmin: Boolean(req.isUnlimitedFree),
      banned: false,
    });
  });

  app.post('/api/admin/sync-bans', requireFirebaseAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { ips?: unknown };
    if (Array.isArray(body.ips)) {
      bannedIps.clear();
      for (const item of body.ips) {
        if (typeof item === 'string' && item.trim().length > 0) {
          bannedIps.add(item.trim().slice(0, 64));
        }
      }
    }
    res.json({ ok: true, count: bannedIps.size });
  });

  app.post('/api/admin/ban-ip', requireFirebaseAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { ip?: unknown };
    const ip = typeof body.ip === 'string' ? body.ip.trim().slice(0, 64) : '';
    if (!ip || ip === 'unknown') {
      res.status(400).json({ error: 'Valid IP address is required.' });
      return;
    }
    if (ip === req.clientIp) {
      res.status(400).json({ error: 'You cannot ban your own current admin IP address.' });
      return;
    }
    bannedIps.add(ip);
    res.json({ ok: true, ip });
  });

  app.post('/api/admin/unban-ip', requireFirebaseAuth, requireAdmin, (req: AuthenticatedRequest, res: Response) => {
    const body = req.body as { ip?: unknown };
    const ip = typeof body.ip === 'string' ? body.ip.trim().slice(0, 64) : '';
    if (!ip) {
      res.status(400).json({ error: 'IP address is required.' });
      return;
    }
    bannedIps.delete(ip);
    res.json({ ok: true, ip });
  });

  app.post('/api/auto-tag', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as {
        text?: string;
        intensity?: TagIntensity;
        voiceId?: string;
      };
      const text = typeof body.text === 'string' ? body.text.trim() : '';
      if (!text) {
        res.status(400).json({ error: 'Please enter a script before auto-tagging.' });
        return;
      }
      if (text.length > 4000) {
        res.status(400).json({ error: 'Script must be 4,000 characters or fewer.' });
        return;
      }

      const intensity: TagIntensity =
        body.intensity === 'subtle' || body.intensity === 'cinematic'
          ? body.intensity
          : 'balanced';

      const voice = getVoiceById(body.voiceId);
      const ai = getAiClient();
      const result = await runAutoTag(ai, text, intensity, voice);
      res.json({
        ...result,
        voiceId: voice.id,
        voiceName: voice.name,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/synthesize', requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body as {
        text?: string;
        voiceId?: string;
        tonePreset?: TonePreset;
        pacing?: PacingMode;
        expressiveness?: number;
        clarity?: number;
        autoTagFirst?: boolean;
        intensity?: TagIntensity;
        accountPlan?: string;
        creditsRemaining?: number;
      };

      const voice = getVoiceById(body.voiceId);
      const rawInput = typeof body.text === 'string' ? body.text.trim() : '';
      if (!rawInput) {
        res.status(400).json({ error: `Please enter text for ${voice.name} to speak.` });
        return;
      }
      if (rawInput.length > 4000) {
        res.status(400).json({ error: 'Script must be 4,000 characters or fewer.' });
        return;
      }

      if (!req.isUnlimitedFree) {
        const plan = body.accountPlan;
        const credits =
          typeof body.creditsRemaining === 'number' ? body.creditsRemaining : 0;
        if (plan !== 'starter' && plan !== 'pro') {
          res.status(402).json({
            error:
              'A Starter ($1/mo · 30k credits) or Pro ($11.99/mo · 90 credits) plan is required for this account.',
          });
          return;
        }
        const spokenChars = Math.max(1, stripExistingTags(rawInput).length);
        const requiredCost = plan === 'pro' ? 1 : spokenChars;
        if (credits < requiredCost) {
          res.status(402).json({
            error: `Insufficient credits (${credits} remaining, ${requiredCost} needed). Please renew or switch plans.`,
          });
          return;
        }
      }

      const ai = getAiClient();

      let workingText = rawInput;
      let tonePreset: TonePreset = body.tonePreset || 'narration';
      let autoTagged = false;
      let tagSummary: string | undefined;

      const hasExistingTags = /\[[a-zA-Z][a-zA-Z\s_-]{1,24}\]/.test(rawInput);
      if (body.autoTagFirst && !hasExistingTags) {
        const tagged = await runAutoTag(ai, rawInput, body.intensity || 'balanced', voice);
        workingText = tagged.taggedText;
        if (!body.tonePreset) {
          tonePreset = tagged.recommendedTone;
        }
        autoTagged = true;
        tagSummary = tagged.summary;
      }

      const pacing: PacingMode =
        body.pacing === 'measured' || body.pacing === 'brisk' ? body.pacing : 'natural';
      const expressiveness =
        typeof body.expressiveness === 'number'
          ? Math.max(0, Math.min(100, body.expressiveness))
          : 65;
      const clarity =
        typeof body.clarity === 'number' ? Math.max(0, Math.min(100, body.clarity)) : 80;

      const segments = parseScriptIntoSegments(workingText);
      if (segments.length === 0) {
        res.status(400).json({
          error: 'Script must contain speakable words in addition to audio tags.',
        });
        return;
      }

      // Synthesize each emotional block using the selected voice profile
      const segmentBuffers = await Promise.all(
        segments.map(async (seg) => {
          const style = buildVoiceStyle(
            voice,
            tonePreset,
            pacing,
            expressiveness,
            clarity,
            seg.deliveryTag
          );
          return synthesizeWithVoice(seg.text, style, voice.prebuiltVoiceName);
        })
      );

      let finalWavBuffer: Buffer;
      let sampleRate = 24000;
      let numChannels = 1;
      let bitsPerSample = 16;

      if (segmentBuffers.length === 1) {
        const single = segmentBuffers[0];
        if (single.length >= 4 && single.toString('ascii', 0, 4) === 'RIFF') {
          finalWavBuffer = single;
          const parsed = extractWavPcm(finalWavBuffer);
          sampleRate = parsed.sampleRate;
          numChannels = parsed.numChannels;
          bitsPerSample = parsed.bitsPerSample;
        } else {
          finalWavBuffer = buildWavFromPcm([single], sampleRate, numChannels, bitsPerSample);
        }
      } else {
        const parsedSegments = segmentBuffers.map(extractWavPcm);
        sampleRate = parsedSegments[0].sampleRate;
        numChannels = parsedSegments[0].numChannels;
        bitsPerSample = parsedSegments[0].bitsPerSample;
        finalWavBuffer = buildWavFromPcm(
          parsedSegments.map((p) => p.pcmData),
          sampleRate,
          numChannels,
          bitsPerSample
        );
      }

      const finalPcm = extractWavPcm(finalWavBuffer);
      const bytesPerSec = sampleRate * numChannels * (bitsPerSample / 8);
      const durationSeconds =
        bytesPerSec > 0 ? Number((finalPcm.pcmData.length / bytesPerSec).toFixed(2)) : 0;

      res.json({
        audioBase64: finalWavBuffer.toString('base64'),
        mimeType: 'audio/wav',
        durationSeconds,
        taggedText: workingText,
        tonePreset,
        autoTagged,
        tagSummary,
        segmentsCount: segments.length,
        voiceId: voice.id,
        voiceName: voice.name,
      });
    } catch (err) {
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HEY LABS server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
