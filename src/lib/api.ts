import type {
  AiConfig,
  AttachedSourceMeta,
  CategorySortChallenge,
  DocumentAnalysis,
  DocumentTextStats,
  ExtractedImagePayload,
  FeynmanFeedback,
  FlashcardItem,
  GuideTerm,
  LineMatchPair,
  LineMatchRound,
  McqQuestion,
  SequenceChallenge,
  StoryTimeline,
  StoryTimelineStyle,
  StudyDeck,
} from '../types/study';
import { extractTermsAndDefinitions } from './parsers';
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

/**
 * Guarantees 1:1 parity between the terms/definitions in a paper and the generated
 * Practice Exam questions, Matching rounds, and Flashcards.
 * For example: if a paper has 30 terms with definitions, the deck is guaranteed to have
 * all 30 terms in Matching, 30 Practice Exam MCQ questions, and 30 Flashcards.
 */
export function ensureOneToOneTermCoverage(
  deck: StudyDeck,
  sourceText: string,
  preExtractedTerms?: GuideTerm[],
  targetQuestionCount?: number
): StudyDeck {
  const parsedFromSource = preExtractedTerms ?? extractTermsAndDefinitions(sourceText);

  // Merge all unique term-definition pairs across the paper and AI output in order
  const seenTerms = new Set<string>();
  const masterTerms: GuideTerm[] = [];

  const pushTerm = (term: string, definition: string) => {
    const cleanTerm = term.trim();
    const cleanDef = definition.trim();
    if (!cleanTerm || !cleanDef) return;
    const key = cleanTerm.toLowerCase();
    if (seenTerms.has(key)) return;
    seenTerms.add(key);
    masterTerms.push({ term: cleanTerm, definition: cleanDef });
  };

  for (const t of parsedFromSource) {
    pushTerm(t.term, t.definition);
  }
  for (const r of deck.lineMatchRounds) {
    for (const p of r.pairs) {
      pushTerm(p.term, p.definition);
    }
  }
  for (const sec of deck.studyGuide) {
    for (const kt of sec.keyTerms) {
      pushTerm(kt.term, kt.definition);
    }
  }
  for (const fc of deck.flashcards) {
    if (fc.front.length <= 70 && !fc.front.endsWith('?')) {
      pushTerm(fc.front, fc.back);
    }
  }

  const totalTerms = masterTerms.length;
  const desiredCount = Math.max(
    targetQuestionCount ?? 0,
    parsedFromSource.length,
    totalTerms,
    deck.mcqs.length
  );

  // 1. Rebuild / expand lineMatchRounds so ALL terms are included with zero limit
  const allPairs: LineMatchPair[] = masterTerms.map((item, idx) => ({
    id: `pair_${idx + 1}`,
    term: item.term,
    definition: item.definition,
  }));

  const updatedRounds: LineMatchRound[] = [];
  if (allPairs.length > 0) {
    const chunkSize = 10;
    const totalChunks = Math.ceil(allPairs.length / chunkSize);
    for (let c = 0; c < totalChunks; c++) {
      const slice = allPairs.slice(c * chunkSize, (c + 1) * chunkSize);
      if (slice.length >= 2) {
        updatedRounds.push({
          id: `match_round_${c + 1}`,
          title:
            totalChunks === 1
              ? `Complete Term Matching (${slice.length} Terms)`
              : `Round ${c + 1} — Terms ${c * chunkSize + 1}–${c * chunkSize + slice.length}`,
          subtitle: `Match each term from your document to its exact definition.`,
          pairs: slice,
        });
      }
    }
  } else {
    updatedRounds.push(...deck.lineMatchRounds);
  }

  // 2. Ensure MCQs cover every term 1:1 (e.g., 30 terms -> 30 questions)
  const updatedMcqs: McqQuestion[] = [...deck.mcqs];
  const fallbackPool = [
    'A secondary equilibrium state independent of the primary mechanism.',
    'An unrelated regulatory feedback loop operating outside this pathway.',
    'A passive baseline condition that occurs without catalytic input.',
  ];

  if (masterTerms.length > 0 && updatedMcqs.length < desiredCount) {
    // Determine which masterTerms aren't yet directly tested in updatedMcqs
    const existingTextLower = updatedMcqs
      .map((q) => `${q.question} ${q.options[q.correctIndex]}`.toLowerCase())
      .join(' || ');

    const untestedTerms = masterTerms.filter(
      (t) => !existingTextLower.includes(t.term.toLowerCase())
    );
    const queue = [...untestedTerms, ...masterTerms];

    let qCursor = 0;
    while (updatedMcqs.length < desiredCount && qCursor < queue.length * 2) {
      const target = queue[qCursor % queue.length];
      const qNum = updatedMcqs.length + 1;
      const templateMode = qCursor % 4;

      const otherTerms = masterTerms.filter(
        (t) => t.term.toLowerCase() !== target.term.toLowerCase()
      );

      let questionStem = '';
      let correctAnswerText = '';
      const distractors: string[] = [];

      if (templateMode === 1 && otherTerms.length >= 3) {
        // Term-from-definition question
        questionStem = `Which term or concept is defined as: “${target.definition}”?`;
        correctAnswerText = target.term;
        for (let d = 0; d < 3; d++) {
          const pick = otherTerms[(qCursor * 3 + d) % otherTerms.length];
          if (pick && !distractors.includes(pick.term)) {
            distractors.push(pick.term);
          }
        }
        while (distractors.length < 3) {
          distractors.push(`Concept Option ${distractors.length + 1}`);
        }
      } else {
        // Definition-from-term question
        if (templateMode === 0) {
          questionStem = `Which of the following best defines “${target.term}”?`;
        } else if (templateMode === 2) {
          questionStem = `In the context of ${deck.title}, what is the exact meaning or role of “${target.term}”?`;
        } else {
          questionStem = `Which statement accurately characterizes “${target.term}” according to the study material?`;
        }
        correctAnswerText = target.definition;
        for (let d = 0; d < otherTerms.length && distractors.length < 3; d++) {
          const pick = otherTerms[(qCursor * 5 + d + 1) % otherTerms.length];
          if (
            pick &&
            pick.definition.toLowerCase() !== target.definition.toLowerCase() &&
            !distractors.includes(pick.definition)
          ) {
            distractors.push(pick.definition);
          }
        }
        let fbIdx = 0;
        while (distractors.length < 3) {
          distractors.push(fallbackPool[fbIdx % fallbackPool.length]);
          fbIdx++;
        }
      }

      const correctIndex = qNum % 4;
      const options: string[] = [];
      let dIdx = 0;
      for (let slot = 0; slot < 4; slot++) {
        if (slot === correctIndex) {
          options.push(correctAnswerText);
        } else {
          options.push(distractors[dIdx++] ?? fallbackPool[slot % fallbackPool.length]);
        }
      }

      const difficulties: Array<'Core' | 'Applied' | 'Synthesis'> = ['Core', 'Applied', 'Synthesis'];
      updatedMcqs.push({
        id: `q_term_${qNum}`,
        question: questionStem,
        options: [options[0], options[1], options[2], options[3]],
        correctIndex,
        explanation: `${target.term}: ${target.definition}`,
        topicTag: deck.studyGuide[qCursor % Math.max(1, deck.studyGuide.length)]?.title ?? deck.subject,
        difficulty: difficulties[qCursor % difficulties.length],
      });

      qCursor++;
    }
  }

  // 3. Ensure Flashcards also cover all extracted terms
  const updatedFlashcards: FlashcardItem[] = [...deck.flashcards];
  const existingFronts = new Set(updatedFlashcards.map((f) => f.front.toLowerCase()));
  for (const item of masterTerms) {
    if (!existingFronts.has(item.term.toLowerCase())) {
      existingFronts.add(item.term.toLowerCase());
      updatedFlashcards.push({
        id: `fc_term_${updatedFlashcards.length + 1}`,
        front: item.term,
        back: item.definition,
        hint: `Recall the exact definition of ${item.term}.`,
        topicTag: deck.subject,
      });
    }
  }

  // 4. Ensure Study Guide also lists all extracted terms if not already included
  const updatedGuide = [...deck.studyGuide];
  if (updatedGuide.length > 0 && parsedFromSource.length > 0) {
    const guideSeen = new Set(
      updatedGuide.flatMap((s) => s.keyTerms.map((k) => k.term.toLowerCase()))
    );
    const missingGuideTerms = parsedFromSource.filter(
      (t) => !guideSeen.has(t.term.toLowerCase())
    );
    if (missingGuideTerms.length > 0) {
      updatedGuide.push({
        id: `sec_glossary_full`,
        title: `Complete Document Glossary (${parsedFromSource.length} Terms)`,
        tag: 'Full Glossary',
        summary: `All ${parsedFromSource.length} terms and definitions extracted directly from your uploaded document.`,
        bullets: missingGuideTerms.slice(0, 6).map((t) => `${t.term}: ${t.definition}`),
        keyTerms: missingGuideTerms,
      });
    }
  }

  return {
    ...deck,
    studyGuide: updatedGuide,
    mcqs: updatedMcqs,
    lineMatchRounds: updatedRounds,
    flashcards: updatedFlashcards,
  };
}

async function directLocalProxyStudySet(
  config: AiConfig,
  payload: {
    title?: string;
    sourceText: string;
    images: ExtractedImagePayload[];
    filesMeta: AttachedSourceMeta[];
    textStats?: DocumentTextStats;
    extractedTerms?: GuideTerm[];
    targetQuestionCount?: number;
    difficulty: 'foundational' | 'standard' | 'rigorous';
    focusPrompt?: string;
  }
): Promise<StudyDeck> {
  const base = config.baseUrl.replace(/\/+$/, '');
  const detectedCount = payload.extractedTerms?.length ?? 0;
  const contentParts: Array<Record<string, unknown>> = [
    {
      type: 'text',
      text: `Create a SCHOLIA JSON study suite (${payload.difficulty} difficulty). ${
        detectedCount > 0
          ? `The document has ${detectedCount} terms with definitions — include all ${detectedCount} terms in lineMatchRounds and generate ${detectedCount} MCQs.`
          : ''
      } ${payload.focusPrompt ? `Focus: ${payload.focusPrompt}` : ''}\nReturn ONLY JSON with keys: title, subject, estimatedMinutes, executiveSummary, keyTakeaways, studyGuide, mcqs, lineMatchRounds, flashcards, clozeItems, trueFalseItems, memoryPairs, sequenceChallenges, sortChallenges, analysis (complexityLevel, bloomFocus, keyThemes, concepts, referenceTable, misconceptions, comparisons, cornellCues, feynmanPrompts).\n\nMATERIAL:\n${payload.sourceText.slice(0, 28000)}`,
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
  const rawDeck: StudyDeck = {
    id: `deck_${Date.now().toString(36)}`,
    title: parsed.title || payload.title || payload.filesMeta[0]?.name || 'Generated Study Set',
    subject: parsed.subject || 'Academic Study',
    createdAt: new Date().toISOString(),
    estimatedMinutes: parsed.estimatedMinutes || 15,
    providerUsed: `Local Proxy (${config.model})`,
    sources: payload.filesMeta,
    sourceTextSnippet: payload.sourceText.slice(0, 28000),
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
  return ensureOneToOneTermCoverage(
    rawDeck,
    payload.sourceText,
    payload.extractedTerms,
    payload.targetQuestionCount
  );
}

export async function generateStudySetApi(
  config: AiConfig,
  payload: {
    title?: string;
    sourceText: string;
    images: ExtractedImagePayload[];
    filesMeta: AttachedSourceMeta[];
    textStats?: DocumentTextStats;
    extractedTerms?: GuideTerm[];
    targetQuestionCount?: number;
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
  const enriched = ensureOneToOneTermCoverage(
    { ...data.deck, textStats: payload.textStats ?? data.deck.textStats },
    payload.sourceText,
    payload.extractedTerms,
    payload.targetQuestionCount
  );
  return enriched;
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
