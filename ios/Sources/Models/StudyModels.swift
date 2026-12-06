import Foundation

enum StudyTab: String, CaseIterable, Identifiable {
    case hub = "Hub"
    case guide = "Guide"
    case story = "Story"
    case analysis = "Analysis"
    case exam = "Exam"
    case match = "Match"
    case flashcards = "Cards"
    case games = "Lab"

    var id: String { rawValue }

    var iconName: String {
        switch self {
        case .hub: return "square.grid.2x2"
        case .guide: return "book.closed"
        case .story: return "sparkles.rectangle.stack"
        case .analysis: return "chart.bar.doc.horizontal"
        case .exam: return "checkmark.seal"
        case .match: return "point.topleft.down.curvedto.point.bottomright.up"
        case .flashcards: return "rectangle.on.rectangle.angled"
        case .games: return "cpu"
        }
    }
}

struct SourceFileMeta: Codable, Identifiable, Hashable {
    var id: String
    var name: String
    var kind: String
    var sizeBytes: Int
    var detail: String?
}

struct KeywordCount: Codable, Hashable, Identifiable {
    var id: String { word }
    var word: String
    var count: Int
}

struct TextAnalytics: Codable, Hashable {
    var wordCount: Int
    var sentenceCount: Int
    var estimatedReadMinutes: Int
    var lexicalDiversityPct: Int
    var topKeywords: [KeywordCount]
}

struct StudyKeyTerm: Codable, Hashable, Identifiable {
    var id: String { term }
    var term: String
    var definition: String
}

struct StudySubtopic: Codable, Identifiable, Hashable {
    var id: String
    var title: String
    var tag: String
    var detail: String
}

struct StudySection: Codable, Identifiable, Hashable {
    var id: String
    var title: String
    var tag: String
    var summary: String
    var bullets: [String]
    var keyTerms: [StudyKeyTerm]
    var subtopics: [StudySubtopic]
}

struct MCQQuestion: Codable, Identifiable, Hashable {
    var id: String
    var topic: String
    var difficulty: String
    var stem: String
    var options: [String]
    var correctIndex: Int
    var explanation: String
}

struct MatchPair: Codable, Identifiable, Hashable {
    var id: String
    var term: String
    var definition: String
}

struct MatchRound: Codable, Identifiable, Hashable {
    var id: String
    var title: String
    var subtitle: String
    var pairs: [MatchPair]
}

struct FlashcardItem: Codable, Identifiable, Hashable {
    var id: String
    var topic: String
    var front: String
    var back: String
    var hint: String?
}

struct ClozeItem: Codable, Identifiable, Hashable {
    var id: String
    var topic: String
    var sentenceBefore: String
    var answer: String
    var sentenceAfter: String
    var distractors: [String]
}

struct TrueFalseItem: Codable, Identifiable, Hashable {
    var id: String
    var topic: String
    var statement: String
    var isTrue: Bool
    var correction: String
}

struct MemoryPair: Codable, Identifiable, Hashable {
    var id: String
    var term: String
    var matchText: String
}

struct SequenceChallenge: Codable, Identifiable, Hashable {
    var id: String
    var title: String
    var prompt: String
    var steps: [String]
    var explanation: String
}

struct CategoryBucketItem: Codable, Hashable, Identifiable {
    var id: String { label + "-" + category }
    var label: String
    var category: String
    var reason: String
}

struct CategorySortChallenge: Codable, Identifiable, Hashable {
    var id: String
    var title: String
    var categories: [String]
    var items: [CategoryBucketItem]
}

struct ConceptSalienceItem: Codable, Hashable, Identifiable {
    var id: String { concept }
    var concept: String
    var category: String
    var importanceScore: Int
    var frequency: Int
    var examLikelihood: String
    var roleInDocument: String
    var keyQuoteOrAnchor: String
}

struct KeyReferenceItem: Codable, Identifiable, Hashable {
    var id: String
    var kind: String
    var title: String
    var expressionOrFact: String
    var whyItMatters: String
}

struct CommonMisconceptionItem: Codable, Identifiable, Hashable {
    var id: String
    var topic: String
    var trap: String
    var reality: String
}

struct ComparisonRow: Codable, Hashable, Identifiable {
    var id: String { dimension }
    var dimension: String
    var subjectAValue: String
    var subjectBValue: String
}

struct ComparisonMatrix: Codable, Identifiable, Hashable {
    var id: String
    var title: String
    var subjectA: String
    var subjectB: String
    var rows: [ComparisonRow]
}

struct DocumentDeepAnalysis: Codable, Hashable {
    var cognitiveLoad: String
    var bloomEmphasis: String
    var structuralPattern: String
    var synthesisThesis: String
    var examStrategyTip: String
    var conceptHierarchy: [ConceptSalienceItem]
    var referenceMatrix: [KeyReferenceItem]
    var misconceptions: [CommonMisconceptionItem]
    var comparisons: [ComparisonMatrix]
}

struct StoryVocabItem: Codable, Hashable, Identifiable {
    var id: String { term }
    var term: String
    var storyContext: String
    var academicDefinition: String
    var significance: String
}

struct StoryCheckpoint: Codable, Hashable {
    var question: String
    var options: [String]
    var correctIndex: Int
    var takeaway: String
}

struct StoryChapter: Codable, Identifiable, Hashable {
    var id: String
    var chapterNumber: Int
    var title: String
    var eraOrPhase: String
    var setting: String
    var narrative: String
    var academicConnection: String
    var visualMotif: String
    var keyVocab: [StoryVocabItem]
    var checkpoint: StoryCheckpoint
}

struct StoryTimeline: Codable, Hashable {
    var storyTitle: String
    var logline: String
    var narrativeStyle: String
    var settingWorld: String
    var chapters: [StoryChapter]
    var synthesisMoral: String
}

struct StudyDeck: Codable, Identifiable, Hashable {
    var id: String
    var title: String
    var subject: String
    var createdAt: String
    var estimatedMinutes: Int
    var sources: [SourceFileMeta]
    var sourceTextSnippet: String
    var textStats: TextAnalytics?
    var executiveSummary: String?
    var keyTakeaways: [String]?
    var studyGuide: [StudySection]
    var mcqQuestions: [MCQQuestion]
    var matchRounds: [MatchRound]
    var flashcards: [FlashcardItem]
    var clozeItems: [ClozeItem]
    var trueFalseItems: [TrueFalseItem]
    var memoryPairs: [MemoryPair]
    var sequenceChallenges: [SequenceChallenge]?
    var categoryChallenges: [CategorySortChallenge]?
    var documentAnalysis: DocumentDeepAnalysis?
    var storyTimeline: StoryTimeline?
    var providerUsed: String?
}

struct FeynmanEvaluation: Codable, Hashable {
    var score: Int
    var verdict: String
    var whatYouGotRight: [String]
    var missingConcepts: [String]
    var refinedExplanation: String
    var followUpQuestion: String
}

struct DeckProgress: Codable, Hashable {
    var completedSubtopicIds: [String] = []
    var mcqAnswers: [String: Int] = [:]
    var mcqConfidence: [String: String] = [:]
    var mcqBookmarks: [String] = []
    var matchHighScores: [String: Int] = [:]
    var paperMatchBestScore: Int = 0
    var flashcardStatus: [String: String] = [:]
    var sequenceCompletedIds: [String] = []
    var categoryCompletedIds: [String] = []
    var cornellSummaryNotes: String = ""
    var storyCompletedChapterIds: [String] = []
    var feynmanBestScores: [String: Int] = [:]
    var gamesPlayed: Int = 0
}

struct TutorMessage: Codable, Identifiable, Hashable {
    var id: String = UUID().uuidString
    var role: String
    var text: String
    var timestamp: Date = Date()
}

struct GeminiSettings: Codable, Hashable {
    var apiKey: String = ""
    var baseUrl: String = "https://scholia-study.youssef-elboraei-2010.workers.dev"
    var model: String = "gemini-2.5-flash"
}
