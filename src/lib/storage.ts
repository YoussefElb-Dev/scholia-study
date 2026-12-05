import type { AiConfig, DeckProgress, StudyDeck } from '../types/study';
import { SAMPLE_DECKS } from '../data/sampleDecks';

const DECKS_KEY = 'scholia_decks_v1';
const PROGRESS_KEY = 'scholia_progress_v1';
const AI_CONFIG_KEY = 'scholia_ai_config_v1';

export const PRODUCTION_API_ORIGIN = 'https://scholia-study.youssef-elboraei-2010.workers.dev';

export function defaultProgress(): DeckProgress {
  return {
    masteredSectionIds: [],
    mcqAnswers: {},
    completedMatchRounds: [],
    flashcardRatings: {},
    bestBlitzScore: 0,
    bestMemoryMoves: null,
    clozeSolvedIds: [],
  };
}

export function loadDecks(): StudyDeck[] {
  try {
    const raw = localStorage.getItem(DECKS_KEY);
    if (!raw) return SAMPLE_DECKS;
    const parsed = JSON.parse(raw) as StudyDeck[];
    if (!Array.isArray(parsed) || parsed.length === 0) return SAMPLE_DECKS;
    return parsed;
  } catch {
    return SAMPLE_DECKS;
  }
}

export function saveDecks(decks: StudyDeck[]): void {
  try {
    localStorage.setItem(DECKS_KEY, JSON.stringify(decks));
  } catch {
    // Ignore quota errors on very large sets
  }
}

export function loadProgressMap(): Record<string, DeckProgress> {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, DeckProgress>;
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

export function computeDeckMastery(deck: StudyDeck, progress: DeckProgress): number {
  const guideTotal = Math.max(1, deck.studyGuide.length);
  const guideDone = Math.min(guideTotal, progress.masteredSectionIds.length);

  const mcqTotal = Math.max(1, deck.mcqs.length);
  const mcqCorrect = deck.mcqs.filter((q) => progress.mcqAnswers[q.id] === q.correctIndex).length;

  const matchTotal = Math.max(1, deck.lineMatchRounds.length);
  const matchDone = Math.min(matchTotal, progress.completedMatchRounds.length);

  const fcTotal = Math.max(1, deck.flashcards.length);
  const fcGood = Object.values(progress.flashcardRatings).filter((r) => r === 'good' || r === 'mastered').length;

  const score =
    (guideDone / guideTotal) * 25 +
    (mcqCorrect / mcqTotal) * 35 +
    (matchDone / matchTotal) * 20 +
    (Math.min(fcTotal, fcGood) / fcTotal) * 20;

  return Math.round(Math.min(100, Math.max(0, score)));
}
