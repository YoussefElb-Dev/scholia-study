import type {
  AiConfig,
  AttachedSourceMeta,
  CategorySortChallenge,
  DocumentAnalysis,
  DocumentTextStats,
  ExtractedImagePayload,
  FeynmanFeedback,
  FlashcardItem,
  LineMatchRound,
  McqQuestion,
  SequenceChallenge,
  StoryTimeline,
  StoryTimelineStyle,
  StudyDeck,
} from '../types/study';
import { PRODUCTION_API_ORIGIN } from './storage';

export function resolveWorkerApiBase(config: AiConfig): string {
  if (config.apiEndpointOverride.trim()) {
    return config.apiEndpointOverride.trim().replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined') {
    const proto = window.location.protocol;
    if (proto === 'file:' || proto === 'capacitor:' || proto === 'scholia:') {
      return PRODUCTION_API_ORIGIN;
    }
  }
  return '';
}

function buildHeaders(config: AiConfig): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (config.apiKey.trim()) {
    headers['X-Gemini-Api-Key'] = config.apiKey.trim();
  }
  if (config.baseUrl.trim()) {
    headers['X-Gemini-Base-Url'] = config.baseUrl.trim();
  }
  if (config.model.trim()) {
    headers['X-Gemini-Model'] = config.model.trim();
  }
  return headers;
}

function isLocalDirectProxy(config: AiConfig): boolean {
  const base = config.baseUrl.trim().toLowerCase();
  return (
    Boolean(config.apiKey.trim()) &&
    (base.startsWith('http://127.0.0.1') || base.startsWith('http://localhost'))
  );
}

async function directLocalProxyStudySet(
  config: AiConfig,
  payload: {
    title?: string;
    sourceText: string;
    images: ExtractedImagePayload[];
    filesMeta: AttachedSourceMeta[];
    textStats?: DocumentTextStats;
    difficulty: 'foundational' | 'standard' | 'rigorous';
    focusPrompt?: string;
  }
): Promise<StudyDeck> {
  const base = config.baseUrl.replace(/\/+$/, '');
  const contentParts: Array<Record<string, unknown>> = [
    {
      type: 'text',
      text: `Create a SCHOLIA JSON study suite (${payload.difficulty} difficulty). ${payload.focusPrompt ? `Focus: ${payload.focusPrompt}` : ''}\nReturn ONLY JSON with keys: title, subject, estimatedMinutes, executiveSummary, keyTakeaways, studyGuide, mcqs, lineMatchRounds, flashcards, clozeItems, trueFalseItems, memoryPairs, sequenceChallenges, sortChallenges, analysis (complexityLevel, bloomFocus, keyThemes, concepts, referenceTable, misconceptions, comparisons, cornellCues, feynmanPrompts).\n\nMATERIAL:\n${payload.sourceText.slice(0, 28000)}`,
    },
  ];
  for (const img of payload.images.slice(0, 4)) {
    contentParts.push({
      type: 'image_url',
      image_url: { url: `data:${img.mimeType};base64,${img.base64}` },
    });
  }
  const resp = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: config.model || 'gemini-2.5-flash',
      temperature: 0.3,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'You are SCHOLIA. Return ONLY valid JSON.' },
        { role: 'user', content: payload.images.length ? contentParts : contentParts[0].text },
      ],
    }),
  });
  if (!resp.ok) {
    const t = await resp.text();
    throw new Error(`Local Gemini Proxy HTTP ${resp.status}: ${t.slice(0, 220)}`);
  }
  const data = (await resp.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const raw = (data.choices?.[0]?.message?.content ?? '')
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  const parsed = JSON.parse(raw) as Partial<StudyDeck>;
  return {
    id: `deck_${Date.now().toString(36)}`,
    title: parsed.title || payload.title || payload.filesMeta[0]?.name || 'Generated Study Set',
    subject: parsed.subject || 'Academic Study',
    createdAt: new Date().toISOString(),
    estimatedMinutes: parsed.estimatedMinutes || 15,
    providerUsed: `Local Proxy (${config.model})`,
    sources: payload.filesMeta,
    sourceTextSnippet: payload.sourceText.slice(0, 14000),
    textStats: payload.textStats,
    executiveSummary: parsed.executiveSummary || 'Synthesized study guide from your uploaded materials.',
    keyTakeaways: parsed.keyTakeaways || [],
    studyGuide: parsed.studyGuide || [],
    mcqs: parsed.mcqs || [],
    lineMatchRounds: parsed.lineMatchRounds || [],
    flashcards: parsed.flashcards || [],
    clozeItems: parsed.clozeItems || [],
    trueFalseItems: parsed.trueFalseItems || [],
    memoryPairs: parsed.memoryPairs || [],
    sequenceChallenges: parsed.sequenceChallenges || [],
    sortChallenges: parsed.sortChallenges || [],
    analysis: parsed.analysis,
  };
}

export async function generateStudySetApi(
  config: AiConfig,
  payload: {
    title?: string;
    sourceText: string;
    images: ExtractedImagePayload[];
    filesMeta: AttachedSourceMeta[];
    textStats?: DocumentTextStats;
    difficulty: 'foundational' | 'standard' | 'rigorous';
    focusPrompt?: string;
  }
): Promise<StudyDeck> {
  if (isLocalDirectProxy(config)) {
    return directLocalProxyStudySet(config, payload);
  }

  const base = resolveWorkerApiBase(config);
  const resp = await fetch(`${base}/api/generate-study-set`, {
    method: 'POST',
    headers: buildHeaders(config),
    body: JSON.stringify(payload),
  });

  const data = (await resp.json().catch(() => ({}))) as { ok?: boolean; deck?: StudyDeck; error?: string };
  if (!resp.ok || !data.deck) {
    throw new Error(data.error || `Generation failed (HTTP ${resp.status}).`);
  }
  return { ...data.deck, textStats: payload.textStats ?? data.deck.textStats };
}

export async function generateMoreApi(
  config: AiConfig,
  payload: {
    deckTitle: string;
    sourceText: string;
    kind: 'mcqs' | 'lineMatch' | 'flashcards';
    existingQuestions: string[];
  }
): Promise<{ mcqs?: McqQuestion[]; round?: LineMatchRound; flashcards?: FlashcardItem[] }> {
  const base = resolveWorkerApiBase(config);
  const resp = await fetch(`${base}/api/generate-more`, {
    method: 'POST',
    headers: buildHeaders(config),
    body: JSON.stringify(payload),
  });
  const json = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    data?: { mcqs?: McqQuestion[]; round?: LineMatchRound; flashcards?: FlashcardItem[] };
    error?: string;
  };
  if (!resp.ok || !json.data) {
    throw new Error(json.error || `Could not expand deck (HTTP ${resp.status}).`);
  }
  return json.data;
}

export async function analyzeDocumentApi(
  config: AiConfig,
  payload: {
    deckTitle: string;
    sourceText: string;
  }
): Promise<{
  analysis: DocumentAnalysis;
  sequenceChallenges: SequenceChallenge[];
  sortChallenges: CategorySortChallenge[];
  providerUsed?: string;
}> {
  const base = resolveWorkerApiBase(config);
  const resp = await fetch(`${base}/api/analyze-document`, {
    method: 'POST',
    headers: buildHeaders(config),
    body: JSON.stringify(payload),
  });
  const json = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    analysis?: DocumentAnalysis;
    sequenceChallenges?: SequenceChallenge[];
    sortChallenges?: CategorySortChallenge[];
    providerUsed?: string;
    error?: string;
  };
  if (!resp.ok || !json.analysis) {
    throw new Error(json.error || `Document analysis failed (HTTP ${resp.status}).`);
  }
  return {
    analysis: json.analysis,
    sequenceChallenges: json.sequenceChallenges ?? [],
    sortChallenges: json.sortChallenges ?? [],
    providerUsed: json.providerUsed,
  };
}

export async function gradeFeynmanApi(
  config: AiConfig,
  payload: {
    deckTitle: string;
    conceptPrompt: string;
    studentExplanation: string;
    sourceText: string;
  }
): Promise<FeynmanFeedback> {
  const base = resolveWorkerApiBase(config);
  const resp = await fetch(`${base}/api/grade-feynman`, {
    method: 'POST',
    headers: buildHeaders(config),
    body: JSON.stringify(payload),
  });
  const json = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    feedback?: FeynmanFeedback;
    error?: string;
  };
  if (!resp.ok || !json.feedback) {
    throw new Error(json.error || `Feynman grading failed (HTTP ${resp.status}).`);
  }
  return json.feedback;
}

export async function generateStoryTimelineApi(
  config: AiConfig,
  payload: {
    deckTitle: string;
    sourceText: string;
    vocabTerms: string[];
    style: StoryTimelineStyle;
    customTheme?: string;
  }
): Promise<{ timeline: StoryTimeline; providerUsed?: string }> {
  const base = resolveWorkerApiBase(config);
  const resp = await fetch(`${base}/api/generate-story-timeline`, {
    method: 'POST',
    headers: buildHeaders(config),
    body: JSON.stringify(payload),
  });
  const json = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    timeline?: StoryTimeline;
    providerUsed?: string;
    error?: string;
  };
  if (!resp.ok || !json.timeline) {
    throw new Error(json.error || `Story timeline generation failed (HTTP ${resp.status}).`);
  }
  return { timeline: json.timeline, providerUsed: json.providerUsed };
}

export async function askTutorApi(
  config: AiConfig,
  payload: {
    question: string;
    deckTitle: string;
    contextSnippet: string;
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
  }
): Promise<{ answer: string; providerUsed?: string }> {
  const base = resolveWorkerApiBase(config);
  const resp = await fetch(`${base}/api/ask-tutor`, {
    method: 'POST',
    headers: buildHeaders(config),
    body: JSON.stringify(payload),
  });
  const json = (await resp.json().catch(() => ({}))) as {
    ok?: boolean;
    answer?: string;
    providerUsed?: string;
    error?: string;
  };
  if (!resp.ok || !json.answer) {
    throw new Error(json.error || `Tutor error (HTTP ${resp.status}).`);
  }
  return { answer: json.answer, providerUsed: json.providerUsed };
}
