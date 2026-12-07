export type StudyTab = 'home' | 'guide' | 'timeline' | 'analysis' | 'exam' | 'match' | 'flashcards' | 'games';

export type GameKind =
  | 'match'
  | 'paper'
  | 'timeline'
  | 'cloze'
  | 'truefalse'
  | 'memory'
  | 'sequence'
  | 'sorter'
  | 'feynman';

export type StoryTimelineStyle = 'analogy' | 'journey' | 'narrative' | 'historical';

export interface AttachedSourceMeta {
  id: string;
  name: string;
  kind: 'pdf' | 'docx' | 'pptx' | 'xlsx' | 'image' | 'text';
  sizeBytes: number;
  detail: string;
}

export interface ExtractedImagePayload {
  name: string;
  mimeType: string;
  base64: string;
}

export interface GuideTerm {
  term: string;
  definition: string;
}

export interface DocumentTextStats {
  wordCount: number;
  sentenceCount: number;
  estimatedReadMinutes: number;
  lexicalDiversityPct: number;
  topKeywords: Array<{ word: string; count: number }>;
  extractedTermsCount?: number;
}

export interface GuideSection {
  id: string;
  title: string;
  tag: string;
  summary: string;
  bullets: string[];
  keyTerms: GuideTerm[];
  subtopics?: Array<{
    id: string;
    title: string;
    tag: string;
    detail: string;
  }>;
}

export interface McqQuestion {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  topicTag: string;
  difficulty: 'Core' | 'Applied' | 'Synthesis';
}

export interface LineMatchPair {
  id: string;
  term: string;
  definition: string;
}

export interface LineMatchRound {
  id: string;
  title: string;
  subtitle: string;
  pairs: LineMatchPair[];
}

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
  hint: string;
  topicTag: string;
}

export interface ClozeItem {
  id: string;
  before: string;
  answer: string;
  after: string;
  choices: [string, string, string, string];
  hint: string;
}

export interface TrueFalseItem {
  id: string;
  statement: string;
  isTrue: boolean;
  explanation: string;
}

export interface MemoryPair {
  id: string;
  term: string;
  clue: string;
}

export interface SequenceChallenge {
  id: string;
  title: string;
  prompt: string;
  steps: string[];
}

export interface CategorySortItem {
  id: string;
  text: string;
  category: string;
}

export interface CategorySortChallenge {
  id: string;
  title: string;
  prompt: string;
  categories: string[];
  items: CategorySortItem[];
}

export interface DocumentConceptItem {
  name: string;
  importance: number;
  category: string;
  summary: string;
}

export interface ReferenceFactRow {
  label: string;
  kind: 'Formula' | 'Process' | 'Fact' | 'Figure' | 'Rule';
  value: string;
  examTip: string;
}

export interface MisconceptionItem {
  myth: string;
  reality: string;
  topicTag: string;
}

export interface ComparisonMatrix {
  id: string;
  title: string;
  leftLabel: string;
  rightLabel: string;
  rows: Array<{
    criterion: string;
    left: string;
    right: string;
  }>;
}

export interface CornellCueItem {
  cue: string;
  notes: string;
}

export interface DocumentAnalysis {
  complexityLevel: 'Introductory' | 'Intermediate' | 'Advanced';
  bloomFocus: string;
  keyThemes: string[];
  concepts: DocumentConceptItem[];
  referenceTable: ReferenceFactRow[];
  misconceptions: MisconceptionItem[];
  comparisons: ComparisonMatrix[];
  cornellCues: CornellCueItem[];
  feynmanPrompts: string[];
}

export interface StoryTimelineVocabSpotlight {
  term: string;
  definition: string;
  storyRole: string;
}

export interface StoryTimelineCheckpoint {
  question: string;
  options: [string, string, string];
  correctIndex: number;
  feedback: string;
}

export interface StoryTimelineBeat {
  id: string;
  stepNumber: number;
  timeLabel: string;
  title: string;
  setting: string;
  narrative: string;
  vocabSpotlights: StoryTimelineVocabSpotlight[];
  takeaway: string;
  checkpoint?: StoryTimelineCheckpoint;
}

export interface StoryTimeline {
  title: string;
  premise: string;
  style: StoryTimelineStyle;
  customTheme?: string;
  beats: StoryTimelineBeat[];
}

export interface FeynmanFeedback {
  score: number;
  verdict: string;
  strengths: string[];
  gaps: string[];
  idealSummary: string;
  providerUsed?: string;
}

export interface TestReportQuestionItem {
  questionNumber: number;
  questionId: string;
  question: string;
  options: string[];
  selectedIndex?: number;
  correctIndex: number;
  selectedLabel?: string;
  correctLabel: string;
  isCorrect: boolean;
  status: 'correct' | 'wrong' | 'unanswered';
  topicTag: string;
  difficulty: string;
  confidence?: 'guess' | 'unsure' | 'confident';
  explanation: string;
}

export interface TestAttemptReport {
  id: string;
  attemptNumber: number;
  deckId: string;
  deckTitle: string;
  subject: string;
  takenAt: string;
  mode: 'practice' | 'timed' | 'matching-paper';
  totalQuestions: number;
  answeredCount: number;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  scorePct: number;
  durationSeconds?: number;
  items: TestReportQuestionItem[];
}

export interface StudyDeck {
  id: string;
  title: string;
  subject: string;
  createdAt: string;
  estimatedMinutes: number;
  providerUsed?: string;
  sources: AttachedSourceMeta[];
  sourceTextSnippet: string;
  textStats?: DocumentTextStats;
  executiveSummary: string;
  keyTakeaways: string[];
  studyGuide: GuideSection[];
  mcqs: McqQuestion[];
  lineMatchRounds: LineMatchRound[];
  flashcards: FlashcardItem[];
  clozeItems: ClozeItem[];
  trueFalseItems: TrueFalseItem[];
  memoryPairs: MemoryPair[];
  sequenceChallenges?: SequenceChallenge[];
  sortChallenges?: CategorySortChallenge[];
  analysis?: DocumentAnalysis;
  storyTimeline?: StoryTimeline;
}

export interface DeckProgress {
  masteredSectionIds: string[];
  mcqAnswers: Record<string, number>;
  mcqBookmarks?: string[];
  mcqConfidence?: Record<string, 'guess' | 'unsure' | 'confident'>;
  completedMatchRounds: string[];
  completedPaperRounds?: string[];
  completedTimelineBeats?: string[];
  flashcardRatings: Record<string, 'again' | 'good' | 'mastered'>;
  bestBlitzScore: number;
  bestMemoryMoves: number | null;
  clozeSolvedIds: string[];
  sequenceSolvedIds?: string[];
  sorterSolvedIds?: string[];
  feynmanScores?: Record<string, number>;
  feynmanBestScore?: number;
  cornellNotesBySection?: Record<string, string>;
  cornellSummary?: string;
  cornellSummaryDraft?: string;
  testReports?: TestAttemptReport[];
}

export interface AiConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  apiEndpointOverride: string;
}
