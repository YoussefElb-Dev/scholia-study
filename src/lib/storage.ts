import type { AiConfig, DeckProgress, StudyDeck } from '../types/study';
import { SAMPLE_DECKS } from '../data/sampleDecks';

const DECKS_KEY = 'scholia_decks_v3';
const LEGACY_DECKS_KEYS = ['scholia_decks_v2', 'scholia_decks_v1'];
const PROGRESS_KEY = 'scholia_progress_v1';
const AI_CONFIG_KEY = 'scholia_ai_config_v1';

export const PRODUCTION_API_ORIGIN = 'https://scholia-study.youssef-elboraei-2010.workers.dev';

export function defaultProgress(): DeckProgress {
  return {
    masteredSectionIds: [],
    mcqAnswers: {},
    mcqBookmarks: [],
    mcqConfidence: {},
    completedMatchRounds: [],
    completedPaperRounds: [],
    completedTimelineBeats: [],
    flashcardRatings: {},
    bestBlitzScore: 0,
    bestMemoryMoves: null,
    clozeSolvedIds: [],
    sequenceSolvedIds: [],
    sorterSolvedIds: [],
    feynmanScores: {},
    cornellSummaryDraft: '',
    testReports: [],
  };
}

export function hydrateProgress(raw?: Partial<DeckProgress>): DeckProgress {
  const base = defaultProgress();
  if (!raw) return base;
  return {
    ...base,
    ...raw,
    masteredSectionIds: raw.masteredSectionIds ?? [],
    mcqAnswers: raw.mcqAnswers ?? {},
    mcqBookmarks: raw.mcqBookmarks ?? [],
    mcqConfidence: raw.mcqConfidence ?? {},
    completedMatchRounds: raw.completedMatchRounds ?? [],
    completedPaperRounds: raw.completedPaperRounds ?? [],
    completedTimelineBeats: raw.completedTimelineBeats ?? [],
    flashcardRatings: raw.flashcardRatings ?? {},
    clozeSolvedIds: raw.clozeSolvedIds ?? [],
    sequenceSolvedIds: raw.sequenceSolvedIds ?? [],
    sorterSolvedIds: raw.sorterSolvedIds ?? [],
    feynmanScores: raw.feynmanScores ?? {},
    cornellSummaryDraft: raw.cornellSummaryDraft ?? '',
    testReports: raw.testReports ?? [],
  };
}

export function loadDecks(): StudyDeck[] {
  try {
    const raw = localStorage.getItem(DECKS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StudyDeck[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
    for (const legacyKey of LEGACY_DECKS_KEYS) {
      const legacyRaw = localStorage.getItem(legacyKey);
      if (legacyRaw) {
        const legacy = JSON.parse(legacyRaw) as StudyDeck[];
        if (Array.isArray(legacy) && legacy.length > 0) {
          const customOnly = legacy.filter(
            (d) => !SAMPLE_DECKS.some((s) => s.id === d.id)
          );
          return [...customOnly, ...SAMPLE_DECKS];
        }
      }
    }
    return SAMPLE_DECKS;
  } catch {
    return SAMPLE_DECKS;
  }
}

export function saveDecks(decks: StudyDeck[]): void {
  try {
    localStorage.setItem(DECKS_KEY, JSON.stringify(decks));
  } catch {
    // Ignore storage quota issues
  }
}

export function loadProgressMap(): Record<string, DeckProgress> {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<DeckProgress>>;
    const out: Record<string, DeckProgress> = {};
    for (const [k, v] of Object.entries(parsed)) {
      out[k] = hydrateProgress(v);
    }
    return out;
  } catch {
    return {};
  }
}

export function saveProgressMap(map: Record<string, DeckProgress>): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(map));
  } catch {
    // Ignore quota errors
  }
}

export function loadAiConfig(): AiConfig {
  try {
    const raw = localStorage.getItem(AI_CONFIG_KEY);
    if (!raw) {
      return {
        apiKey: '',
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
        model: 'gemini-2.5-flash',
        apiEndpointOverride: '',
      };
    }
    const parsed = JSON.parse(raw) as Partial<AiConfig>;
    return {
      apiKey: parsed.apiKey ?? '',
      baseUrl: parsed.baseUrl || 'https://generativelanguage.googleapis.com/v1beta',
      model: parsed.model || 'gemini-2.5-flash',
      apiEndpointOverride: parsed.apiEndpointOverride ?? '',
    };
  } catch {
    return {
      apiKey: '',
      baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
      model: 'gemini-2.5-flash',
      apiEndpointOverride: '',
    };
  }
}

export function saveAiConfig(cfg: AiConfig): void {
  try {
    localStorage.setItem(AI_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage error
  }
}

export function computeDeckMastery(deck: StudyDeck, progressInput: DeckProgress): number {
  const progress = hydrateProgress(progressInput);
  const guideTotal = Math.max(1, deck.studyGuide.length);
  const guideDone = Math.min(guideTotal, progress.masteredSectionIds.length);

  const mcqTotal = Math.max(1, deck.mcqs.length);
  const mcqCorrect = deck.mcqs.filter((q) => progress.mcqAnswers[q.id] === q.correctIndex).length;

  const matchTotal = Math.max(1, deck.lineMatchRounds.length);
  const uniqueMatchDone = new Set([
    ...progress.completedMatchRounds,
    ...(progress.completedPaperRounds ?? []),
  ]).size;

  const fcTotal = Math.max(1, deck.flashcards.length);
  const fcGood = Object.values(progress.flashcardRatings).filter(
    (r) => r === 'good' || r === 'mastered'
  ).length;

  const score =
    (guideDone / guideTotal) * 25 +
    (mcqCorrect / mcqTotal) * 35 +
    (Math.min(matchTotal, uniqueMatchDone) / matchTotal) * 20 +
    (Math.min(fcTotal, fcGood) / fcTotal) * 20;

  return Math.round(Math.min(100, Math.max(0, score)));
}
