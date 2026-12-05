export type StudyTab = 'home' | 'guide' | 'exam' | 'match' | 'flashcards' | 'games';

export type GameKind = 'match' | 'cloze' | 'truefalse' | 'memory';

export interface AttachedSourceMeta {
  id: string;
  name: string;
  kind: 'pdf' | 'docx' | 'pptx' | 'image' | 'text';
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

export interface StudyDeck {
  id: string;
  title: string;
  subject: string;
  createdAt: string;
  estimatedMinutes: number;
  providerUsed?: string;
  sources: AttachedSourceMeta[];
  sourceTextSnippet: string;
  executiveSummary: string;
  keyTakeaways: string[];
  studyGuide: GuideSection[];
  mcqs: McqQuestion[];
  lineMatchRounds: LineMatchRound[];
  flashcards: FlashcardItem[];
  clozeItems: ClozeItem[];
  trueFalseItems: TrueFalseItem[];
  memoryPairs: MemoryPair[];
}

export interface DeckProgress {
  masteredSectionIds: string[];
  mcqAnswers: Record<string, number>;
  completedMatchRounds: string[];
  flashcardRatings: Record<string, 'again' | 'good' | 'mastered'>;
  bestBlitzScore: number;
  bestMemoryMoves: number | null;
  clozeSolvedIds: string[];
}

export interface AiConfig {
  apiKey: string;
  baseUrl: string;
  model: string;
  apiEndpointOverride: string;
}
