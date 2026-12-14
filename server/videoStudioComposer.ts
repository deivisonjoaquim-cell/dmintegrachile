import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import sharp from 'sharp';
import { assertPathInsideBaseDir } from './imagePreprocessor.ts';

const execFileAsync = promisify(execFile);

export const VIDEO_WIDTH = 1280;
export const VIDEO_HEIGHT = 720;
export const VIDEO_FPS = 24;
export const DEFAULT_REFERENCE_PRESENTER_REL =
  'public/assets/aistudio/gemini_generated_video_4d7f79a9_de794672.mp4';
export const DEFAULT_VINHETA_REL =
  'public/assets/aistudio/videos/vinheta-dm-integra-chile.mp4';
export const DEFAULT_DARK_LOGO_REL =
  'public/assets/aistudio/logo-dm-integra-completa-escura_7e8a55ea.png';
export const DEFAULT_EMBLEM_DARK_REL =
  'public/assets/aistudio/logo-dm-integra-emblema-escuro_1658e49b.png';

export type StudioVoiceName = 'Charon' | 'Fenrir' | 'Puck' | 'Orus';

export interface StudioVideoChapter {
  label: string;
  heading: string;
  narration: string;
  bullets: string[];
  highlightMetric?: string;
}

export interface StudioVideoRenderInput {
  episodeId: string;
  episodeOrder: number;
  categoryLabel: string;
  title: string;
  subtitle: string;
  legalReference: string;
  speakerName: string;
  speakerRole: string;
  ctaText: string;
  chapters: StudioVideoChapter[];
  /** When true, plays the full original reference video with authentic audio right after the vinheta. */
  preserveOriginalIntroClip?: boolean;
  /** Optional custom narration voice (default Charon). */
  voiceName?: StudioVoiceName;
  /** Toggle including the D&M intro vinheta (default true). */
  includeVinheta?: boolean;
  /** Absolute path to reference presenter video. */
  referenceVideoPath: string;
  /** Absolute path to intro vinheta video. */
  vinhetaVideoPath: string;
  /** Absolute path to output MP4 file. */
  outputVideoPath: string;
  /** Absolute path to output JPG poster file. */
  outputPosterPath: string;
  /** Optional progress callback (0..100). */
  onProgress?: (stage: string, progress: number) => void;
}

export interface StudioVideoRenderResult {
  outputVideoPath: string;
  outputPosterPath: string;
  durationSeconds: number;
  sizeBytes: number;
  chapterCount: number;
}

export interface DraftedEpisodeScript {
  tituloPt: string;
  subtituloPt: string;
  resumoPt: string;
  transcricaoPt: string;
  pontosChavePt: string[];
  referenciaLegalPt: string;
  ctaTextoPt: string;
  tituloEs: string;
  subtituloEs: string;
  resumoEs: string;
  transcricaoEs: string;
  pontosChaveEs: string[];
  referenciaLegalEs: string;
  ctaTextoEs: string;
  chapters: StudioVideoChapter[];
}

// Single module-scope Gemini clients (per gemini-api skill)
let cachedTextAi: GoogleGenAI | null = null;
let cachedTtsAi: GoogleGenAI | null = null;

function getGeminiApiKey(): string {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key || key === 'MY_GEMINI_API_KEY' || key === 'YOUR_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY não configurada no servidor. Verifique as configurações de chave antes de gerar o áudio ou roteiro.',
    );
  }
  return key;
}

function getTextAiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!cachedTextAi) {
    cachedTextAi = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTextAi;
}

function getTtsAiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!cachedTtsAi) {
    // speechMetadata and speechConfig require v1beta on @google/genai >= 3.0.0
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsAi;
}

export function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function wrapSvgText(raw: string, maxCharsPerLine: number, maxLines: number): string[] {
  const clean = String(raw || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
      continue;
    }
    if ((current + ' ' + word).length <= maxCharsPerLine) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  // Truncate last line gracefully if overflowed
  const consumedWords = lines.join(' ').split(' ').length;
  if (consumedWords < words.length && lines.length > 0) {
    const lastIdx = lines.length - 1;
    lines[lastIdx] = lines[lastIdx].replace(/[.,;:\s]*$/, '') + '…';
  }
  return lines;
}

/**
 * Splits a full spoken transcript + bullet list into balanced studio chapters (~10–14s each)
 * so every explainer video runs 35–55 seconds with clear visual pacing.
 */
export function buildChaptersFromEpisodeData(params: {
  title: string;
  transcript: string;
  pontosChave: string[];
  legalReference: string;
}): StudioVideoChapter[] {
  const sentences = (params.transcript || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const points = (params.pontosChave || [])
    .map((p) => p.trim())
    .filter(Boolean);

  // Target 3 well-paced chapters (each ~10-14s of narration)
  const chapterCount = sentences.length >= 5 || points.length >= 4 ? 3 : Math.max(2, Math.min(3, sentences.length || 2));
  const chapters: StudioVideoChapter[] = [];

  const stageLabels = [
    '01 · CONTEXTO E REGRA PRINCIPAL',
    '02 · PASSO A PASSO E DOCUMENTOS',
    '03 · ORIENTAÇÃO PRÁTICA E BASE LEGAL',
  ];

  const chunkSize = Math.max(1, Math.ceil(sentences.length / chapterCount));

  for (let i = 0; i < chapterCount; i++) {
    const sliceSentences = sentences.slice(i * chunkSize, (i + 1) * chunkSize);
    const narration =
      sliceSentences.join(' ').trim() ||
      points[i] ||
      params.title;

    const bulletStart = Math.floor((i * points.length) / chapterCount);
    const bulletEnd = Math.max(bulletStart + 1, Math.floor(((i + 1) * points.length) / chapterCount));
    const chapterBullets = points.slice(bulletStart, bulletEnd);
    if (chapterBullets.length === 0 && points.length > 0) {
      chapterBullets.push(points[Math.min(i, points.length - 1)]);
    }

    const heading =
      i === 0
        ? params.title
        : chapterBullets[0]
          ? chapterBullets[0].slice(0, 82)
          : `Etapa ${i + 1} do Processo`;

    chapters.push({
      label: stageLabels[i] || `0${i + 1} · ETAPA`,
      heading,
      narration,
      bullets: chapterBullets.slice(0, 3),
      highlightMetric: i === chapterCount - 1 ? params.legalReference : undefined,
    });
  }

  return chapters;
}

export async function probeMediaDurationSeconds(filePath: string): Promise<number> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    filePath,
  ]);
  const parsed = Number.parseFloat(stdout.trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

async function runFfmpeg(args: string[]): Promise<void> {
  try {
    await execFileAsync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
      maxBuffer: 20 * 1024 * 1024,
    });
  } catch (err) {
    const stderr = (err as { stderr?: string })?.stderr || '';
    throw new Error(
      `Falha ao processar vídeo no servidor: ${stderr.slice(0, 320) || (err instanceof Error ? err.message : 'erro desconhecido')}`,
    );
  }
}

interface ChimeNote {
  freq: number;
  startSec: number;
  decay: number;
  amp: number;
}

/**
 * Generates a warm, studio-clean 48kHz stereo 16-bit PCM WAV corporate chime directly in memory.
 */
export function writeHarmonicChimeWav(
  outputPath: string,
  durationSec: number,
  notes: ChimeNote[],
): void {
  const sampleRate = 48000;
  const numChannels = 2;
  const bitsPerSample = 16;
  const totalSamples = Math.max(1, Math.round(durationSec * sampleRate));
  const dataBytes = totalSamples * numChannels * (bitsPerSample / 8);
  const buffer = Buffer.alloc(44 + dataBytes);

  // Standard RIFF/WAVE header
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataBytes, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28);
  buffer.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataBytes, 40);

  let offset = 44;
  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const globalFadeIn = Math.min(1, t / 0.18);
    const globalFadeOut = Math.min(1, Math.max(0, (durationSec - t) / 0.7));
    const masterEnv = globalFadeIn * globalFadeOut;

    let sampleL = 0;
    let sampleR = 0;
    for (let nIdx = 0; nIdx < notes.length; nIdx++) {
      const n = notes[nIdx];
      if (t < n.startSec) continue;
      const dt = t - n.startSec;
      const attack = Math.min(1, dt / 0.035);
      const env = attack * Math.exp(-n.decay * dt) * n.amp;
      // Fundamental + soft 2nd harmonic warmth
      const wave =
        Math.sin(2 * Math.PI * n.freq * dt) +
        0.22 * Math.sin(2 * Math.PI * n.freq * 2 * dt) * Math.exp(-1.5 * dt);
      const pan = nIdx % 2 === 0 ? 0.54 : 0.46;
      sampleL += wave * env * pan;
      sampleR += wave * env * (1 - pan);
    }

    const clampedL = Math.max(-0.95, Math.min(0.95, sampleL * masterEnv));
    const clampedR = Math.max(-0.95, Math.min(0.95, sampleR * masterEnv));
    buffer.writeInt16LE(Math.round(clampedL * 32767), offset);
    buffer.writeInt16LE(Math.round(clampedR * 32767), offset + 2);
    offset += 4;
  }

  fs.writeFileSync(outputPath, buffer);
}

/**
 * Synthesizes natural Brazilian Portuguese executive voiceover via Gemini 3.8 Flash Lite TTS.
 * Returns a complete RIFF WAV Buffer (24kHz, mono, 16-bit).
 */
export async function synthesizeExplainerNarrationWav(params: {
  text: string;
  voiceName?: StudioVoiceName;
  style?: string;
}): Promise<Buffer> {
  const cleanText = params.text.replace(/\s+/g, ' ').trim();
  if (!cleanText) {
    throw new Error('Texto vazio para geração de narração.');
  }

  const ttsAi = getTtsAiClient();
  const voiceName = params.voiceName || 'Charon';
  const style =
    params.style ||
    'Confident, warm, clear Brazilian Portuguese executive immigration specialist speaking directly and calmly to clients in a studio';

  // Try high-efficiency lite TTS first, falling back to flagship gemini-3.8-flash-tts if 429 quota is hit
  const ttsModels = ['gemini-3.8-flash-lite-tts', 'gemini-3.8-flash-tts'] as const;
  let lastError: unknown = null;

  for (const model of ttsModels) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await ttsAi.models.generateContent({
          model,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: cleanText,
                  speechMetadata: { style },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        });

        const base64Audio =
          response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) {
          throw new Error(`O modelo ${model} não retornou dados de áudio.`);
        }
        return Buffer.from(base64Audio, 'base64');
      } catch (err) {
        lastError = err;
        const status = (err as { status?: number })?.status;
        const msg = err instanceof Error ? err.message : String(err);
        // On 429 quota exceeded, switch immediately to the next TTS model instead of retrying the exhausted model
        if (status === 429 || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('quota')) {
          break;
        }
        if (attempt < 1) {
          await new Promise((resolve) => setTimeout(resolve, 900));
        }
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Falha ao sintetizar narração de voz com Gemini.');
}

/**
 * Generates an executive PT-BR + ES-CL script, legal citation, checkpoints, and studio chapters
 * for any Chile immigration or relocation topic using free-tier gemini-4-hydrogen.
 */
export async function draftExplainerEpisodeWithGemini(params: {
  topic: string;
  categoryLabel: string;
  targetSeconds?: number;
}): Promise<DraftedEpisodeScript> {
  const topic = params.topic.trim();
  if (topic.length < 4) {
    throw new Error('Informe um tema mais descritivo para gerar o roteiro.');
  }
  const targetSecs = Math.max(30, Math.min(75, Math.round(params.targetSeconds || 45)));
  const targetWords = Math.round(targetSecs * 2.25);

  const ai = getTextAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: [
      `Tema do episódio: "${topic}"`,
      `Categoria: ${params.categoryLabel}`,
      `Duração alvo do vídeo completo: ~${targetSecs} segundos (~${targetWords} palavras faladas em PT-BR).`,
      'Escreva na primeira pessoa como Deivison Joaquim, especialista da D&M Integra Chile (assessoria migratória Brasil–Chile, Lei Nº 21.325, Decreto Nº 177/2022, SERMIG, Registro Civil/RUT).',
      'IMPORTANTE: D&M atua exclusivamente na assessoria migratória (Visto SERMIG e RUT) e conecta clientes a parceiros independentes para serviços complementares (moradia, contabilidade, etc.). Nunca prometa aprovação automática nem confunda consultoria migratória com serviço bancário/imobiliário próprio.',
      'Estruture em exatamente 3 capítulos equilibrados (cada um com 30 a 45 palavras de narração natural em português do Brasil para locução fluida, título curto e 2 bullets objetivos).',
    ].join('\n'),
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          tituloPt: { type: Type.STRING },
          subtituloPt: { type: Type.STRING },
          resumoPt: { type: Type.STRING },
          transcricaoPt: { type: Type.STRING },
          pontosChavePt: { type: Type.ARRAY, items: { type: Type.STRING } },
          referenciaLegalPt: { type: Type.STRING },
          ctaTextoPt: { type: Type.STRING },
          tituloEs: { type: Type.STRING },
          subtituloEs: { type: Type.STRING },
          resumoEs: { type: Type.STRING },
          transcricaoEs: { type: Type.STRING },
          pontosChaveEs: { type: Type.ARRAY, items: { type: Type.STRING } },
          referenciaLegalEs: { type: Type.STRING },
          ctaTextoEs: { type: Type.STRING },
          chapters: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                heading: { type: Type.STRING },
                narration: { type: Type.STRING },
                bullets: { type: Type.ARRAY, items: { type: Type.STRING } },
                highlightMetric: { type: Type.STRING },
              },
              required: ['label', 'heading', 'narration', 'bullets'],
            },
          },
        },
        required: [
          'tituloPt',
          'subtituloPt',
          'resumoPt',
          'transcricaoPt',
          'pontosChavePt',
          'referenciaLegalPt',
          'ctaTextoPt',
          'tituloEs',
          'subtituloEs',
          'resumoEs',
          'transcricaoEs',
          'pontosChaveEs',
          'referenciaLegalEs',
          'ctaTextoEs',
          'chapters',
        ],
      },
    },
  });

  const rawText = (response.text || '').trim();
  if (!rawText) {
    throw new Error('O modelo Gemini não retornou o roteiro estruturado.');
  }
  const parsed = JSON.parse(rawText) as DraftedEpisodeScript;
  if (!parsed.tituloPt || !parsed.transcricaoPt) {
    throw new Error('Roteiro retornado incompleto. Tente novamente com um tema mais específico.');
  }
  return parsed;
}

/**
 * Renders the faithful 5.5-second animated D&M Integra Chile intro vinheta MP4
 * (Andes night sky -> tricolor airplane -> family arriving at Chilean home ->
 * circular emblem -> official D&M Integra Chile Relocation & Assessoria logo + chime).
 */
export async function ensureOfficialVinhetaVideo(params: {
  rootDir: string;
  outputPath?: string;
  forceRegenerate?: boolean;
}): Promise<string> {
  const targetPath =
    params.outputPath || path.resolve(params.rootDir, DEFAULT_VINHETA_REL);
  if (!params.forceRegenerate && fs.existsSync(targetPath) && fs.statSync(targetPath).size > 40_000) {
    return targetPath;
  }

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-vinheta-'));
  try {
    const logoDarkPath = path.resolve(params.rootDir, DEFAULT_DARK_LOGO_REL);
    const emblemDarkPath = path.resolve(params.rootDir, DEFAULT_EMBLEM_DARK_REL);

    const logoDataUri = fs.existsSync(logoDarkPath)
      ? `data:image/png;base64,${fs.readFileSync(logoDarkPath).toString('base64')}`
      : '';
    const emblemDataUri = fs.existsSync(emblemDarkPath)
      ? `data:image/png;base64,${fs.readFileSync(emblemDarkPath).toString('base64')}`
      : '';

    const totalFrames = Math.round(5.5 * VIDEO_FPS); // 132 frames @ 24fps

    // Deterministic star field
    const stars = Array.from({ length: 46 }, (_, i) => {
      const x = ((i * 197 + 43) % 1240) + 20;
      const y = ((i * 89 + 19) % 410) + 18;
      const r = (i % 3 === 0 ? 1.8 : 1.1).toFixed(1);
      const o = (0.25 + ((i * 37) % 60) / 100).toFixed(2);
      return `<circle cx="${x}" cy="${y}" r="${r}" fill="#F6E5B0" opacity="${o}"/>`;
    }).join('');

    for (let frame = 0; frame < totalFrames; frame++) {
      const t = frame / VIDEO_FPS; // 0 .. 5.5s
      const easeOut = (v: number) => 1 - Math.pow(1 - Math.max(0, Math.min(1, v)), 3);

      // Scene timings matching the user's uploaded vinheta:
      // 0.0 - 2.3s: Andes + perspective tricolor runway + airplane streaking left-to-right + family arriving
      // 2.3 - 3.3s: Circular emblem morph + mountain icon
      // 3.3 - 5.5s: Official D&M Integra Chile logo reveal + fade to dark at 5.0-5.5s
      const scene1Opacity =
        t < 2.2 ? 1 : t < 2.75 ? Math.max(0, 1 - (t - 2.2) / 0.55) : 0;
      const planeProgress = Math.max(0, Math.min(1, t / 1.75));
      const planeX = 120 + planeProgress * 1020;
      const planeY = 230 + planeProgress * 185;
      const familyOpacity = t < 1.05 ? 0 : t < 1.6 ? easeOut((t - 1.05) / 0.55) : scene1Opacity;
      const familyScale = 0.85 + 0.15 * easeOut(Math.max(0, (t - 1.05) / 0.9));

      const ringProgress = t < 2.1 ? 0 : Math.min(1, (t - 2.1) / 0.95);
      const ringOpacity =
        t < 2.1
          ? 0
          : t < 3.3
            ? easeOut(ringProgress)
            : t < 3.65
              ? Math.max(0, 1 - (t - 3.3) / 0.35)
              : 0;

      const logoProgress = t < 3.1 ? 0 : Math.min(1, (t - 3.1) / 0.75);
      const logoOpacity =
        t < 3.1
          ? 0
          : t < 4.95
            ? easeOut(logoProgress)
            : Math.max(0, 1 - (t - 4.95) / 0.55);
      const logoShiftX = (1 - easeOut(logoProgress)) * 24;
      const lineScale = t < 3.55 ? 0 : easeOut((t - 3.55) / 0.6);

      const globalFade =
        t < 0.25 ? t / 0.25 : t > 5.05 ? Math.max(0, 1 - (t - 5.05) / 0.45) : 1;

      const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${VIDEO_WIDTH}" height="${VIDEO_HEIGHT}" viewBox="0 0 ${VIDEO_WIDTH} ${VIDEO_HEIGHT}">
  <defs>
    <radialGradient id="skyGlow" cx="50%" cy="46%" r="55%">
      <stop offset="0%" stop-color="#3A3828" stop-opacity="0.72"/>
      <stop offset="48%" stop-color="#0E1C36" stop-opacity="0.96"/>
      <stop offset="100%" stop-color="#050A14" stop-opacity="1"/>
    </radialGradient>
    <linearGradient id="goldPath" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#F2DF9F"/>
      <stop offset="100%" stop-color="#B9913F"/>
    </linearGradient>
    <linearGradient id="leftLane" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#0F4D2A"/>
      <stop offset="100%" stop-color="#072816"/>
    </linearGradient>
    <linearGradient id="rightLane" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#8A1C24"/>
      <stop offset="100%" stop-color="#450B11"/>
    </linearGradient>
    <linearGradient id="tricolorTrail" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#1E8C45" stop-opacity="0"/>
      <stop offset="55%" stop-color="#E5C77B" stop-opacity="0.88"/>
      <stop offset="100%" stop-color="#D93B3B" stop-opacity="0.95"/>
    </linearGradient>
  </defs>

  <rect width="${VIDEO_WIDTH}" height="${VIDEO_HEIGHT}" fill="#050A14"/>
  <g opacity="${globalFade.toFixed(3)}">
    <rect width="${VIDEO_WIDTH}" height="${VIDEO_HEIGHT}" fill="url(#skyGlow)"/>
    ${stars}

    <!-- Scene 1: Andes Peaks, Perspective Runway, Airplane Trail & Family -->
    <g opacity="${scene1Opacity.toFixed(3)}">
      <!-- Left mountain -->
      <polygon points="90,520 275,355 460,520" fill="#183A6E"/>
      <polygon points="275,355 215,408 248,402 275,416 306,401 335,408" fill="#F4F7FB"/>
      <!-- Right mountain -->
      <polygon points="820,520 1005,355 1190,520" fill="#183A6E"/>
      <polygon points="1005,355 945,408 978,402 1005,416 1036,401 1065,408" fill="#F4F7FB"/>
      <!-- Center Andes peak -->
      <polygon points="365,520 640,268 915,520" fill="#1E4682"/>
      <polygon points="640,268 552,349 595,338 640,360 688,337 728,349" fill="#FFFFFF"/>

      <!-- Horizon base -->
      <rect x="0" y="518" width="1280" height="202" fill="#081326"/>
      <!-- Green left lane -->
      <polygon points="565,520 0,680 0,720 455,720" fill="url(#leftLane)" opacity="0.85"/>
      <!-- Red right lane -->
      <polygon points="715,520 1280,680 1280,720 825,720" fill="url(#rightLane)" opacity="0.85"/>
      <!-- Golden center path -->
      <polygon points="595,520 685,520 825,720 455,720" fill="url(#goldPath)"/>

      <!-- Glowing house & tiny Chilean flag at path destination -->
      <g opacity="${Math.min(1, t / 0.8).toFixed(3)}">
        <circle cx="640" cy="496" r="46" fill="#F5DF9B" opacity="0.18"/>
        <polygon points="615,492 640,470 665,492" fill="#FFFFFF"/>
        <rect x="621" y="492" width="38" height="26" fill="#FFFFFF"/>
        <rect x="634" y="502" width="12" height="16" fill="#0B1628"/>
        <line x1="673" y1="478" x2="673" y2="518" stroke="#E5C77B" stroke-width="2"/>
        <rect x="674" y="479" width="16" height="6" fill="#FFFFFF"/>
        <rect x="674" y="479" width="6" height="6" fill="#0F3D91"/>
        <rect x="674" y="485" width="16" height="6" fill="#D52B1E"/>
      </g>

      <!-- Airplane & tricolor contrail -->
      ${
        t < 1.95
          ? `<g opacity="${(t < 1.6 ? 1 : Math.max(0, 1 - (t - 1.6) / 0.35)).toFixed(3)}">
              <line x1="${Math.max(40, planeX - 360).toFixed(1)}" y1="${Math.max(120, planeY - 65).toFixed(1)}" x2="${planeX.toFixed(1)}" y2="${planeY.toFixed(1)}" stroke="url(#tricolorTrail)" stroke-width="5" stroke-linecap="round"/>
              <g transform="translate(${planeX.toFixed(1)}, ${planeY.toFixed(1)}) rotate(11)">
                <path d="M-24,0 L16,-2 L26,2 L14,6 L-22,4 Z" fill="#FFFFFF"/>
                <path d="M-4,1 L-16,-14 L-6,-14 L7,1 Z" fill="#E5E7EB"/>
                <path d="M-20,0 L-28,-10 L-22,-10 L-13,0 Z" fill="#1E8C45"/>
              </g>
            </g>`
          : ''
      }

      <!-- Family silhouette with luggage walking along golden path -->
      <g opacity="${familyOpacity.toFixed(3)}" transform="translate(640, 622) scale(${familyScale.toFixed(3)}) translate(-640, -622)">
        <!-- Parent left -->
        <circle cx="606" cy="548" r="10" fill="#0B1628"/>
        <rect x="595" y="560" width="22" height="36" rx="6" fill="#1E8C45"/>
        <rect x="598" y="596" width="7" height="24" rx="3" fill="#0B1628"/>
        <rect x="608" y="596" width="7" height="24" rx="3" fill="#0B1628"/>
        <!-- Suitcase left -->
        <rect x="572" y="586" width="18" height="28" rx="3" fill="#0F3D91" stroke="#E5C77B" stroke-width="1.5"/>
        <!-- Child center -->
        <circle cx="640" cy="566" r="8" fill="#0B1628"/>
        <rect x="632" y="576" width="16" height="24" rx="5" fill="#0F3D91"/>
        <rect x="634" y="600" width="5" height="19" rx="2" fill="#0B1628"/>
        <rect x="641" y="600" width="5" height="19" rx="2" fill="#0B1628"/>
        <!-- Parent right -->
        <circle cx="674" cy="552" r="9.5" fill="#0B1628"/>
        <rect x="664" y="564" width="20" height="34" rx="6" fill="#0B1628"/>
        <rect x="666" y="598" width="6.5" height="22" rx="3" fill="#0B1628"/>
        <rect x="675" y="598" width="6.5" height="22" rx="3" fill="#0B1628"/>
        <!-- Suitcase right -->
        <rect x="690" y="588" width="18" height="26" rx="3" fill="#8A1C24" stroke="#E5C77B" stroke-width="1.5"/>
      </g>
    </g>

    <!-- Scene 2: Circular Emblem Morph -->
    <g opacity="${ringOpacity.toFixed(3)}" transform="translate(640, 360) scale(${(0.78 + 0.22 * easeOut(ringProgress)).toFixed(3)})">
      <circle r="158" fill="#071225" stroke="#E5C77B" stroke-width="3.5"/>
      <path d="M -115 -108 A 158 158 0 0 1 -18 -157" fill="none" stroke="#1E8C45" stroke-width="7" stroke-linecap="round"/>
      <path d="M 18 -157 A 158 158 0 0 1 115 -108" fill="none" stroke="#D52B1E" stroke-width="7" stroke-linecap="round"/>
      ${
        emblemDataUri
          ? `<image href="${emblemDataUri}" x="-136" y="-136" width="272" height="272" preserveAspectRatio="xMidYMid meet"/>`
          : `<polygon points="-90,56 0,-74 90,56" fill="#1E8C45"/><polygon points="0,-74 -34,-24 0,-32 34,-24" fill="#FFFFFF"/>`
      }
    </g>

    <!-- Scene 3: Official D&M Integra Chile Full Brand Reveal -->
    <g opacity="${logoOpacity.toFixed(3)}" transform="translate(${logoShiftX.toFixed(1)}, 0)">
      ${
        logoDataUri
          ? `<image href="${logoDataUri}" x="190" y="162" width="900" height="360" preserveAspectRatio="xMidYMid meet"/>`
          : `<text x="640" y="340" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="68" font-weight="800" fill="#FFFFFF">D&amp;M <tspan fill="#E5C77B">INTEGRA CHILE</tspan></text>
             <text x="640" y="395" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="22" font-weight="600" letter-spacing="6" fill="#CBD5E1">RELOCATION &amp; ASSESSORIA</text>`
      }
      <!-- Tricolor accent bar beneath logo -->
      <g transform="translate(460, 526)">
        <rect x="0" y="0" width="${(115 * lineScale).toFixed(1)}" height="4" rx="2" fill="#1E8C45"/>
        <rect x="122" y="0" width="${(115 * lineScale).toFixed(1)}" height="4" rx="2" fill="#E5C77B"/>
        <rect x="244" y="0" width="${(115 * lineScale).toFixed(1)}" height="4" rx="2" fill="#D52B1E"/>
      </g>
      <text x="640" y="564" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="14" letter-spacing="3.5" fill="#94A3B8">
        SÉRIE OFICIAL · IMIGRAÇÃO BRASIL–CHILE
      </text>
    </g>
  </g>
</svg>`;

      const framePath = path.join(workDir, `v_${String(frame).padStart(4, '0')}.png`);
      await sharp(Buffer.from(svg)).png({ compressionLevel: 4 }).toFile(framePath);
    }

    // Generate clean modern corporate intro chime (5.5s stereo 48kHz WAV)
    const chimePath = path.join(workDir, 'chime.wav');
    writeHarmonicChimeWav(chimePath, 5.5, [
      { freq: 261.63, startSec: 0.05, decay: 0.52, amp: 0.28 }, // C4 warm pad
      { freq: 392.0, startSec: 0.25, decay: 0.6, amp: 0.24 }, // G4
      { freq: 523.25, startSec: 0.7, decay: 0.72, amp: 0.25 }, // C5
      { freq: 659.25, startSec: 1.25, decay: 0.82, amp: 0.22 }, // E5
      { freq: 783.99, startSec: 3.15, decay: 1.05, amp: 0.26 }, // G5 logo reveal
      { freq: 1046.5, startSec: 3.45, decay: 1.15, amp: 0.24 }, // C6 sparkle
    ]);

    await runFfmpeg([
      '-framerate',
      String(VIDEO_FPS),
      '-i',
      path.join(workDir, 'v_%04d.png'),
      '-i',
      chimePath,
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-movflags',
      '+faststart',
      '-shortest',
      targetPath,
    ]);

    return targetPath;
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

/**
 * Creates a crisp 1280x720 lower-third transparent PNG overlay for Episode 01's original presenter clip.
 */
async function renderLowerThirdOverlayPng(params: {
  episodeOrder: number;
  categoryLabel: string;
  speakerName: string;
  speakerRole: string;
  outputPath: string;
}): Promise<void> {
  const epNum = String(params.episodeOrder).padStart(2, '0');
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${VIDEO_WIDTH}" height="${VIDEO_HEIGHT}" viewBox="0 0 ${VIDEO_WIDTH} ${VIDEO_HEIGHT}">
  <!-- Subtle top-left series tag -->
  <rect x="44" y="34" width="290" height="36" rx="8" fill="#070E1C" fill-opacity="0.80" stroke="#E5C77B" stroke-opacity="0.45" stroke-width="1"/>
  <text x="60" y="57" font-family="JetBrains Mono, monospace" font-size="14" font-weight="700" fill="#E5C77B">
    EP. ${epNum} · ${escapeXml(params.categoryLabel.toUpperCase())}
  </text>

  <!-- Broadcast Lower-Third Nameplate -->
  <rect x="44" y="592" width="540" height="82" rx="10" fill="#070E1C" fill-opacity="0.88" stroke="#E5C77B" stroke-opacity="0.4" stroke-width="1.2"/>
  <rect x="44" y="592" width="6" height="82" rx="3" fill="#E5C77B"/>
  <text x="68" y="627" font-family="Noto Sans, sans-serif" font-size="23" font-weight="700" fill="#FFFFFF">
    ${escapeXml(params.speakerName)}
  </text>
  <text x="68" y="655" font-family="Noto Sans, sans-serif" font-size="15" font-weight="500" fill="#CBD5E1">
    ${escapeXml(params.speakerRole)}
  </text>
</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(params.outputPath);
}

/**
 * Renders the 1280x720 broadcast frame overlay for each chapter (transparent presenter window on the left
 * so Deivison's live studio footage shines through cleanly + editorial slide panel on the right + bottom subtitle).
 */
async function renderChapterBroadcastOverlayPng(params: {
  episodeOrder: number;
  categoryLabel: string;
  episodeTitle: string;
  speakerName: string;
  speakerRole: string;
  legalReference: string;
  chapterIndex: number;
  totalChapters: number;
  chapter: StudioVideoChapter;
  subtitleLine: string;
  outputPath: string;
}): Promise<void> {
  const epNum = String(params.episodeOrder).padStart(2, '0');
  const titleLines = wrapSvgText(params.chapter.heading, 34, 2);
  // Bottom Broadcast Subtitle Bar (3 clean lines max, no awkward mid-sentence truncation)
  const subtitleLines = wrapSvgText(params.subtitleLine, 84, 3);
  const subFontSize = subtitleLines.length >= 3 ? 18.5 : 20.5;
  const subLineStep = subtitleLines.length >= 3 ? 25 : 29;
  const subStartY = subtitleLines.length === 1 ? 637 : subtitleLines.length === 2 ? 620 : 607;

  // Presenter window geometry: x=48, y=96, w=456, h=456 (transparent cutout in PNG!)
  const winX = 48;
  const winY = 96;
  const winW = 456;
  const winH = 456;

  // Progress bar across top
  const progressRatio = (params.chapterIndex + 1) / Math.max(1, params.totalChapters);

  // Build bullet cards cleanly inside right editorial panel (x=540..1232, y=96..552)
  let bulletY = titleLines.length > 1 ? 256 : 224;
  const bulletSvg = params.chapter.bullets
    .slice(0, 3)
    .map((bullet, idx) => {
      const lines = wrapSvgText(bullet, 52, 2);
      const cardH = lines.length > 1 ? 72 : 52;
      const y = bulletY;
      bulletY += cardH + 12;
      return `
        <rect x="564" y="${y}" width="644" height="${cardH}" rx="10" fill="#0F1C33" stroke="#1E345A" stroke-width="1.2"/>
        <rect x="580" y="${y + 15}" width="26" height="26" rx="6" fill="#0F3D91"/>
        <text x="593" y="${y + 33}" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="13" font-weight="700" fill="#E5C77B">${idx + 1}</text>
        ${lines
          .map(
            (line, lineIdx) =>
              `<text x="620" y="${y + 29 + lineIdx * 22}" font-family="Noto Sans, sans-serif" font-size="17.5" font-weight="500" fill="#F1F5F9">${escapeXml(line)}</text>`,
          )
          .join('')}
      `;
    })
    .join('');

  // Background path with an evenodd hole for the live presenter window!
  const maskPath = `M 0 0 H ${VIDEO_WIDTH} V ${VIDEO_HEIGHT} H 0 Z M ${winX} ${winY} H ${winX + winW} V ${winY + winH} H ${winX} Z`;
  const compactRole =
    params.speakerRole.length > 46
      ? 'Especialista Brasil–Chile · D&M Integra Chile'
      : params.speakerRole;

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${VIDEO_WIDTH}" height="${VIDEO_HEIGHT}" viewBox="0 0 ${VIDEO_WIDTH} ${VIDEO_HEIGHT}">
  <defs>
    <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#070E1C"/>
      <stop offset="100%" stop-color="#0D192E"/>
    </linearGradient>
    <linearGradient id="accentGold" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#C9A86A"/>
      <stop offset="100%" stop-color="#F0D692"/>
    </linearGradient>
  </defs>

  <!-- Studio background with transparent cutout for presenter video -->
  <path d="${maskPath}" fill="url(#bgGrad)" fill-rule="evenodd"/>

  <!-- Top Header Strip -->
  <rect x="0" y="0" width="${VIDEO_WIDTH}" height="68" fill="#050A14"/>
  <rect x="0" y="66" width="${VIDEO_WIDTH}" height="2" fill="#1E293B"/>
  <rect x="0" y="66" width="${Math.round(VIDEO_WIDTH * progressRatio)}" height="2.5" fill="url(#accentGold)"/>

  <text x="48" y="42" font-family="JetBrains Mono, monospace" font-size="15" font-weight="700" fill="#E5C77B">
    D&amp;M INTEGRA CHILE
  </text>
  <text x="242" y="42" font-family="Noto Sans, sans-serif" font-size="15" font-weight="500" fill="#94A3B8">
    ·  EP. ${epNum}  ·  ${escapeXml(params.categoryLabel)}
  </text>
  <text x="1232" y="42" text-anchor="end" font-family="JetBrains Mono, monospace" font-size="14" font-weight="600" fill="#CBD5E1">
    CAPÍTULO ${params.chapterIndex + 1} / ${params.totalChapters}
  </text>

  <!-- Presenter Window Frame + Bottom Nameplate -->
  <rect x="${winX}" y="${winY}" width="${winW}" height="${winH}" rx="12" fill="none" stroke="#E5C77B" stroke-opacity="0.55" stroke-width="2"/>
  <rect x="${winX}" y="${winY + winH - 76}" width="${winW}" height="76" fill="#050A14" fill-opacity="0.86"/>
  <rect x="${winX}" y="${winY + winH - 76}" width="5" height="76" fill="#E5C77B"/>
  <text x="${winX + 20}" y="${winY + winH - 44}" font-family="Noto Sans, sans-serif" font-size="20" font-weight="700" fill="#FFFFFF">
    ${escapeXml(params.speakerName)}
  </text>
  <text x="${winX + 20}" y="${winY + winH - 20}" font-family="Noto Sans, sans-serif" font-size="13.5" font-weight="500" fill="#CBD5E1">
    ${escapeXml(compactRole)}
  </text>

  <!-- Right Editorial Slide Panel -->
  <rect x="536" y="96" width="696" height="456" rx="14" fill="#0A1426" stroke="#1E304F" stroke-width="1.5"/>
  <text x="564" y="134" font-family="JetBrains Mono, monospace" font-size="13.5" font-weight="700" letter-spacing="1.2" fill="#E5C77B">
    ${escapeXml(params.chapter.label.toUpperCase())}
  </text>

  ${titleLines
    .map(
      (line, idx) =>
        `<text x="564" y="${174 + idx * 35}" font-family="Noto Sans, sans-serif" font-size="27" font-weight="700" fill="#FFFFFF">${escapeXml(line)}</text>`,
    )
    .join('')}

  ${bulletSvg}

  <!-- Legal Citation Footer inside right panel -->
  <line x1="564" y1="508" x2="1208" y2="508" stroke="#1E304F" stroke-width="1"/>
  <text x="564" y="534" font-family="JetBrains Mono, monospace" font-size="13" font-weight="600" fill="#93C5FD">
    BASE LEGAL: ${escapeXml(params.legalReference.slice(0, 68))}
  </text>

  <!-- Bottom Broadcast Subtitle Bar -->
  <rect x="48" y="576" width="1184" height="108" rx="12" fill="#050A14" stroke="#1E293B" stroke-width="1.2"/>
  <rect x="48" y="576" width="6" height="108" rx="3" fill="#0F3D91"/>
  ${subtitleLines
    .map(
      (line, idx) =>
        `<text x="74" y="${subStartY + idx * subLineStep}" font-family="Noto Sans, sans-serif" font-size="${subFontSize}" font-weight="500" fill="#F8FAFC">${escapeXml(line)}</text>`,
    )
    .join('')}
</svg>`;

  await sharp(Buffer.from(svg)).png().toFile(params.outputPath);
}

/**
 * Renders the branded D&M Integra Chile outro card (1280x720 PNG).
 */
async function renderOutroCardPng(params: {
  rootDir: string;
  ctaText: string;
  legalReference: string;
  outputPath: string;
}): Promise<void> {
  const logoDarkPath = path.resolve(params.rootDir, DEFAULT_DARK_LOGO_REL);
  const logoDataUri = fs.existsSync(logoDarkPath)
    ? `data:image/png;base64,${fs.readFileSync(logoDarkPath).toString('base64')}`
    : '';

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${VIDEO_WIDTH}" height="${VIDEO_HEIGHT}" viewBox="0 0 ${VIDEO_WIDTH} ${VIDEO_HEIGHT}">
  <defs>
    <radialGradient id="outroBg" cx="50%" cy="42%" r="60%">
      <stop offset="0%" stop-color="#13264A"/>
      <stop offset="100%" stop-color="#050A14"/>
    </radialGradient>
  </defs>
  <rect width="${VIDEO_WIDTH}" height="${VIDEO_HEIGHT}" fill="url(#outroBg)"/>
  ${
    logoDataUri
      ? `<image href="${logoDataUri}" x="315" y="108" width="650" height="250" preserveAspectRatio="xMidYMid meet"/>`
      : `<text x="640" y="240" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="56" font-weight="800" fill="#FFFFFF">D&amp;M <tspan fill="#E5C77B">INTEGRA CHILE</tspan></text>`
  }

  <rect x="290" y="394" width="700" height="128" rx="14" fill="#0A1426" stroke="#E5C77B" stroke-opacity="0.55" stroke-width="1.5"/>
  <text x="640" y="438" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="14" font-weight="700" letter-spacing="2" fill="#E5C77B">
    PRÓXIMO PASSO SEGURO
  </text>
  <text x="640" y="478" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="25" font-weight="700" fill="#FFFFFF">
    ${escapeXml(params.ctaText)}
  </text>
  <text x="640" y="506" text-anchor="middle" font-family="Noto Sans, sans-serif" font-size="15" font-weight="500" fill="#CBD5E1">
    Assessoria Migratória Brasil–Chile · Diagnóstico Gratuito Online
  </text>

  <text x="640" y="644" text-anchor="middle" font-family="JetBrains Mono, monospace" font-size="13" fill="#94A3B8">
    ${escapeXml(params.legalReference)}
  </text>
</svg>`;

  await sharp(Buffer.from(svg)).png().toFile(params.outputPath);
}

/**
 * Generates an episode-specific 1280x720 studio poster JPG combining Deivison's reference portrait
 * with the episode number, category, and bold headline.
 */
async function renderEpisodePosterJpg(params: {
  referenceFramePath: string;
  episodeOrder: number;
  categoryLabel: string;
  title: string;
  speakerName: string;
  outputPosterPath: string;
}): Promise<void> {
  const epNum = String(params.episodeOrder).padStart(2, '0');
  const titleLines = wrapSvgText(params.title, 25, 4);

  // Position Deivison cleanly on the right side (720px portrait shifted right) so left headline never covers his face
  const presenterPortraitBuffer = await sharp(params.referenceFramePath)
    .extract({ left: 260, top: 0, width: 760, height: 720 })
    .resize(760, 720, { fit: 'cover' })
    .toBuffer();

  const overlaySvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${VIDEO_WIDTH}" height="${VIDEO_HEIGHT}" viewBox="0 0 ${VIDEO_WIDTH} ${VIDEO_HEIGHT}">
  <defs>
    <linearGradient id="posterScrim" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#050B16" stop-opacity="1"/>
      <stop offset="44%" stop-color="#070E1C" stop-opacity="0.96"/>
      <stop offset="64%" stop-color="#070E1C" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="#070E1C" stop-opacity="0.06"/>
    </linearGradient>
    <linearGradient id="bottomScrim" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#050B16" stop-opacity="0"/>
      <stop offset="100%" stop-color="#050B16" stop-opacity="0.72"/>
    </linearGradient>
  </defs>
  <rect width="${VIDEO_WIDTH}" height="${VIDEO_HEIGHT}" fill="url(#posterScrim)"/>
  <rect y="510" width="${VIDEO_WIDTH}" height="210" fill="url(#bottomScrim)"/>

  <text x="64" y="138" font-family="JetBrains Mono, monospace" font-size="15" font-weight="700" letter-spacing="1.4" fill="#E5C77B">
    EP. ${epNum} · ${escapeXml(params.categoryLabel.toUpperCase())}
  </text>

  ${titleLines
    .map(
      (line, idx) =>
        `<text x="64" y="${198 + idx * 48}" font-family="Noto Sans, sans-serif" font-size="37" font-weight="800" fill="#FFFFFF">${escapeXml(line)}</text>`,
    )
    .join('')}

  <rect x="64" y="${224 + titleLines.length * 48}" width="104" height="4.5" rx="2" fill="#E5C77B"/>
  <text x="64" y="${262 + titleLines.length * 48}" font-family="Noto Sans, sans-serif" font-size="16" font-weight="500" fill="#CBD5E1">
    ${escapeXml(params.speakerName)} · D&amp;M Integra Chile
  </text>
</svg>`;

  fs.mkdirSync(path.dirname(params.outputPosterPath), { recursive: true });
  await sharp({
    create: {
      width: VIDEO_WIDTH,
      height: VIDEO_HEIGHT,
      channels: 4,
      background: { r: 5, g: 11, b: 22, alpha: 1 },
    },
  })
    .composite([
      { input: presenterPortraitBuffer, top: 0, left: 520 },
      { input: Buffer.from(overlaySvg), top: 0, left: 0 },
    ])
    .jpeg({ quality: 87, mozjpeg: true })
    .toFile(params.outputPosterPath);
}

/**
 * Full server-side Explainer Video Studio pipeline:
 * Vinheta D&M + Presenter Footage (Deivison) + Gemini TTS Narration + Broadcast Chapter Slides + Outro.
 */
export async function composeExplainerVideo(
  input: StudioVideoRenderInput,
): Promise<StudioVideoRenderResult> {
  const report = (stage: string, progress: number) => {
    input.onProgress?.(stage, progress);
  };

  if (!fs.existsSync(input.referenceVideoPath)) {
    throw new Error('Vídeo de referência do apresentador não encontrado no servidor.');
  }

  const workDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dm-studio-render-'));
  try {
    const rootDir = process.cwd();
    report('Preparando vinheta oficial e cena do apresentador', 8);

    // 1. Ensure vinheta is normalized to 1280x720@24fps yuv420p 48kHz stereo
    const segmentPaths: string[] = [];
    const includeVinheta = input.includeVinheta !== false;

    if (includeVinheta && fs.existsSync(input.vinhetaVideoPath)) {
      const normVinhetaPath = path.join(workDir, 'seg_00_vinheta.mp4');
      await runFfmpeg([
        '-i',
        input.vinhetaVideoPath,
        '-vf',
        `scale=${VIDEO_WIDTH}:${VIDEO_HEIGHT}:force_original_aspect_ratio=decrease,pad=${VIDEO_WIDTH}:${VIDEO_HEIGHT}:(ow-iw)/2:(oh-ih)/2:color=#050A14,fps=${VIDEO_FPS},setsar=1`,
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        '21',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '160k',
        '-ar',
        '48000',
        '-ac',
        '2',
        normVinhetaPath,
      ]);
      segmentPaths.push(normVinhetaPath);
    }

    // 2. Extract a crisp reference frame for the episode poster
    const refFramePath = path.join(workDir, 'presenter_frame.jpg');
    await runFfmpeg([
      '-ss',
      '1.8',
      '-i',
      input.referenceVideoPath,
      '-frames:v',
      '1',
      '-q:v',
      '2',
      refFramePath,
    ]);

    await renderEpisodePosterJpg({
      referenceFramePath: refFramePath,
      episodeOrder: input.episodeOrder,
      categoryLabel: input.categoryLabel,
      title: input.title,
      speakerName: input.speakerName,
      outputPosterPath: input.outputPosterPath,
    });

    // 3. Optional original authentic presenter clip (used on Episode 01 right after vinheta)
    if (input.preserveOriginalIntroClip) {
      report('Integrando vídeo original do apresentador com lower-third', 18);
      const lowerThirdPng = path.join(workDir, 'lower_third.png');
      await renderLowerThirdOverlayPng({
        episodeOrder: input.episodeOrder,
        categoryLabel: input.categoryLabel,
        speakerName: input.speakerName,
        speakerRole: input.speakerRole,
        outputPath: lowerThirdPng,
      });

      const origIntroPath = path.join(workDir, 'seg_01_original_presenter.mp4');
      await runFfmpeg([
        '-i',
        input.referenceVideoPath,
        '-i',
        lowerThirdPng,
        '-filter_complex',
        `[0:v]scale=${VIDEO_WIDTH}:${VIDEO_HEIGHT}:force_original_aspect_ratio=increase,crop=${VIDEO_WIDTH}:${VIDEO_HEIGHT},fps=${VIDEO_FPS},setsar=1[bg];[bg][1:v]overlay=0:0[v]`,
        '-map',
        '[v]',
        '-map',
        '0:a:0',
        '-af',
        'aresample=48000,pan=stereo|c0=c0|c1=c0,loudnorm=I=-16:TP=-1.5:LRA=11',
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        '21',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '160k',
        '-ar',
        '48000',
        '-ac',
        '2',
        origIntroPath,
      ]);
      segmentPaths.push(origIntroPath);
    }

    // 4. Prepare seamless boomerang presenter loop (456x456 studio window of Deivison)
    report('Preparando câmera de estúdio do apresentador', 26);
    const presenterLoopPath = path.join(workDir, 'presenter_boomerang.mp4');
    // Crop centered around presenter (720x720 square from 1280x720 -> scale to 456x456), slow gently to 0.85x, forward + reverse for seamless zero-jump loop
    await runFfmpeg([
      '-i',
      input.referenceVideoPath,
      '-an',
      '-filter_complex',
      `[0:v]crop=720:720:280:0,scale=456:456,setpts=1.12*PTS,fps=${VIDEO_FPS},split[fwd][revsrc];[revsrc]reverse[rev];[fwd][rev]concat=n=2:v=1:a=0[out]`,
      '-map',
      '[out]',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      presenterLoopPath,
    ]);

    // 5. Synthesize ALL chapters in ONE single Gemini TTS call (3x better quota efficiency + seamless voice prosody!)
    const chapters = input.chapters.slice(0, 5);
    if (chapters.length > 0) {
      report('Sintetizando narração completa em estúdio (Gemini TTS)', 36);
      const combinedNarration = chapters
        .map((c) => c.narration.replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join('\n\n');

      const fullWavBuffer = await synthesizeExplainerNarrationWav({
        text: combinedNarration,
        voiceName: input.voiceName || 'Charon',
      });
      const rawFullWavPath = path.join(workDir, 'episode_narration_raw.wav');
      fs.writeFileSync(rawFullWavPath, fullWavBuffer);

      // Normalize entire voiceover track once at 48kHz stereo (-16 LUFS broadcast loudness)
      const normFullAudioPath = path.join(workDir, 'episode_narration_norm.wav');
      await runFfmpeg([
        '-i',
        rawFullWavPath,
        '-af',
        'adelay=280|280,apad=pad_dur=0.55,aresample=48000,pan=stereo|c0=c0|c1=c0,loudnorm=I=-16:TP=-1.5:LRA=11',
        normFullAudioPath,
      ]);

      const totalNarrationDur = Math.max(8, await probeMediaDurationSeconds(normFullAudioPath));

      // Compute proportional chapter + timed subtitle beats across the continuous audio track
      interface TimedOverlayBeat {
        startSec: number;
        endSec: number;
        pngPath: string;
      }
      const beats: TimedOverlayBeat[] = [];

      const chapterWeights = chapters.map((c) => Math.max(20, c.narration.trim().length));
      const totalChars = chapterWeights.reduce((acc, n) => acc + n, 0);
      let cursorSec = 0;

      for (let idx = 0; idx < chapters.length; idx++) {
        const ch = chapters[idx];
        const chStart = cursorSec;
        const chDur =
          idx === chapters.length - 1
            ? Math.max(3, totalNarrationDur - chStart)
            : (chapterWeights[idx] / Math.max(1, totalChars)) * totalNarrationDur;
        const chEnd = Math.min(totalNarrationDur, chStart + chDur);
        cursorSec = chEnd;

        report(`Preparando gráficos e legendas do capítulo ${idx + 1}/${chapters.length}`, 48 + Math.round(((idx + 1) / chapters.length) * 20));

        const chapterSentences = ch.narration
          .replace(/\s+/g, ' ')
          .trim()
          .split(/(?<=[.!?])\s+/)
          .filter(Boolean);

        let subParts: string[] = [ch.narration];
        if (ch.narration.length > 165 && chapterSentences.length >= 2) {
          const mid = Math.ceil(chapterSentences.length / 2);
          subParts = [
            chapterSentences.slice(0, mid).join(' '),
            chapterSentences.slice(mid).join(' '),
          ];
        }

        const subTotalChars = subParts.reduce((a, s) => a + Math.max(10, s.length), 0);
        let beatCursor = chStart;
        for (let sIdx = 0; sIdx < subParts.length; sIdx++) {
          const bStart = beatCursor;
          const bDur =
            sIdx === subParts.length - 1
              ? Math.max(0.8, chEnd - bStart)
              : (Math.max(10, subParts[sIdx].length) / Math.max(1, subTotalChars)) * (chEnd - chStart);
          const bEnd = Math.min(chEnd, bStart + bDur);
          beatCursor = bEnd;

          const pngPath = path.join(workDir, `beat_${idx}_${sIdx}.png`);
          await renderChapterBroadcastOverlayPng({
            episodeOrder: input.episodeOrder,
            categoryLabel: input.categoryLabel,
            episodeTitle: input.title,
            speakerName: input.speakerName,
            speakerRole: input.speakerRole,
            legalReference: input.legalReference,
            chapterIndex: idx,
            totalChapters: chapters.length,
            chapter: ch,
            subtitleLine: subParts[sIdx],
            outputPath: pngPath,
          });
          beats.push({ startSec: bStart, endSec: bEnd, pngPath });
        }
      }

      report('Compondo estúdio com apresentador e capítulos sincronizados', 74);
      const mainBodySegPath = path.join(workDir, 'seg_02_body.mp4');

      // Build ffmpeg input + timed overlay chain for all beats in one fast encode pass!
      const ffArgs: string[] = [
        '-stream_loop',
        '-1',
        '-i',
        presenterLoopPath,
      ];
      for (const beat of beats) {
        ffArgs.push('-loop', '1', '-i', beat.pngPath);
      }
      ffArgs.push('-i', normFullAudioPath);
      const audioInputIdx = 1 + beats.length;

      const filterSteps: string[] = [
        `color=c=#070E1C:s=${VIDEO_WIDTH}x${VIDEO_HEIGHT}:r=${VIDEO_FPS}:d=${totalNarrationDur.toFixed(3)}[base]`,
        `[base][0:v]overlay=48:96:shortest=1[v0]`,
      ];

      let prevLabel = 'v0';
      for (let bIdx = 0; bIdx < beats.length; bIdx++) {
        const b = beats[bIdx];
        const nextLabel = bIdx === beats.length - 1 ? 'vpre' : `vb${bIdx + 1}`;
        const cond =
          bIdx === beats.length - 1
            ? `gte(t,${b.startSec.toFixed(2)})`
            : `between(t,${b.startSec.toFixed(2)},${b.endSec.toFixed(2)})`;
        filterSteps.push(
          `[${prevLabel}][${bIdx + 1}:v]overlay=0:0:enable='${cond}'[${nextLabel}]`,
        );
        prevLabel = nextLabel;
      }

      filterSteps.push(
        `[${prevLabel}]fade=t=in:st=0:d=0.3,fade=t=out:st=${Math.max(0.3, totalNarrationDur - 0.35).toFixed(3)}:d=0.35[vout]`,
      );

      ffArgs.push(
        '-t',
        totalNarrationDur.toFixed(3),
        '-filter_complex',
        filterSteps.join(';'),
        '-map',
        '[vout]',
        '-map',
        `${audioInputIdx}:a:0`,
        '-c:v',
        'libx264',
        '-preset',
        'medium',
        '-crf',
        '21',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-b:a',
        '160k',
        '-ar',
        '48000',
        '-ac',
        '2',
        '-shortest',
        mainBodySegPath,
      );

      await runFfmpeg(ffArgs);
      segmentPaths.push(mainBodySegPath);
    }

    // 6. Branded D&M Outro Card (3.8s with soft closing chime)
    report('Finalizando encerramento D&M Integra Chile', 86);
    const outroPngPath = path.join(workDir, 'outro.png');
    await renderOutroCardPng({
      rootDir,
      ctaText: input.ctaText,
      legalReference: input.legalReference,
      outputPath: outroPngPath,
    });

    const outroAudioPath = path.join(workDir, 'outro.wav');
    writeHarmonicChimeWav(outroAudioPath, 3.8, [
      { freq: 392.0, startSec: 0.05, decay: 0.85, amp: 0.22 },
      { freq: 523.25, startSec: 0.22, decay: 0.9, amp: 0.24 },
      { freq: 659.25, startSec: 0.48, decay: 0.95, amp: 0.2 },
    ]);

    const outroSegPath = path.join(workDir, 'seg_99_outro.mp4');
    await runFfmpeg([
      '-loop',
      '1',
      '-i',
      outroPngPath,
      '-i',
      outroAudioPath,
      '-t',
      '3.8',
      '-vf',
      `fps=${VIDEO_FPS},fade=t=in:st=0:d=0.3,fade=t=out:st=3.2:d=0.6`,
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '21',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-shortest',
      outroSegPath,
    ]);
    segmentPaths.push(outroSegPath);

    // 7. Concatenate all uniform segments into final web-ready MP4 (+faststart)
    report('Exportando vídeo MP4 final em alta definição', 93);
    const concatListPath = path.join(workDir, 'concat.txt');
    fs.writeFileSync(
      concatListPath,
      segmentPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'),
      'utf8',
    );

    fs.mkdirSync(path.dirname(input.outputVideoPath), { recursive: true });
    await runFfmpeg([
      '-f',
      'concat',
      '-safe',
      '0',
      '-i',
      concatListPath,
      '-c:v',
      'libx264',
      '-preset',
      'medium',
      '-crf',
      '22',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-movflags',
      '+faststart',
      input.outputVideoPath,
    ]);

    const durationSeconds = Math.round(await probeMediaDurationSeconds(input.outputVideoPath));
    const sizeBytes = fs.statSync(input.outputVideoPath).size;
    report('Vídeo pronto para publicação', 100);

    return {
      outputVideoPath: input.outputVideoPath,
      outputPosterPath: input.outputPosterPath,
      durationSeconds,
      sizeBytes,
      chapterCount: chapters.length,
    };
  } finally {
    fs.rmSync(workDir, { recursive: true, force: true });
  }
}

/**
 * Resolves the active vinheta file on disk: prefers an admin-uploaded custom vinheta
 * inside `<uploadDir>/explainers/vinheta_custom.mp4`, falling back to the built-in official D&M vinheta.
 */
export function resolveActiveVinhetaAsset(params: {
  rootDir: string;
  uploadDir: string;
}): { filePath: string; publicUrl: string; isCustom: boolean } {
  const explainersDir = assertPathInsideBaseDir(
    path.join(params.uploadDir, 'explainers'),
    params.uploadDir,
  );
  const customPath = assertPathInsideBaseDir(
    path.join(explainersDir, 'vinheta_custom.mp4'),
    explainersDir,
  );
  if (fs.existsSync(customPath) && fs.statSync(customPath).size > 20_000) {
    return {
      filePath: customPath,
      publicUrl: '/uploads/explainers/vinheta_custom.mp4',
      isCustom: true,
    };
  }
  const builtInPath = path.resolve(params.rootDir, DEFAULT_VINHETA_REL);
  return {
    filePath: builtInPath,
    publicUrl: '/assets/aistudio/videos/vinheta-dm-integra-chile.mp4',
    isCustom: false,
  };
}

/**
 * In-memory studio render job registry for non-blocking server-side video generation with live polling.
 */
export interface StudioVideoJob {
  jobId: string;
  episodeId: string;
  status: 'queued' | 'processing' | 'completed' | 'failed';
  stage: string;
  progress: number;
  videoUrl?: string;
  posterUrl?: string;
  durationSeconds?: number;
  sizeBytes?: number;
  error?: string;
  createdAt: string;
  updatedAt: string;
}

const studioJobs = new Map<string, StudioVideoJob>();
const MAX_STORED_JOBS = 40;

export function createStudioVideoJob(episodeId: string): StudioVideoJob {
  // Evict oldest completed jobs if registry grows
  if (studioJobs.size >= MAX_STORED_JOBS) {
    const oldestKey = studioJobs.keys().next().value;
    if (oldestKey) studioJobs.delete(oldestKey);
  }
  const now = new Date().toISOString();
  const job: StudioVideoJob = {
    jobId: `vid_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`,
    episodeId,
    status: 'queued',
    stage: 'Na fila de produção de estúdio',
    progress: 2,
    createdAt: now,
    updatedAt: now,
  };
  studioJobs.set(job.jobId, job);
  return job;
}

export function updateStudioVideoJob(
  jobId: string,
  patch: Partial<StudioVideoJob>,
): StudioVideoJob | null {
  const existing = studioJobs.get(jobId);
  if (!existing) return null;
  const updated: StudioVideoJob = {
    ...existing,
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  studioJobs.set(jobId, updated);
  return updated;
}

export function getStudioVideoJob(jobId: string): StudioVideoJob | null {
  return studioJobs.get(jobId) || null;
}
