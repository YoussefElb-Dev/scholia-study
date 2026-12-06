import Foundation
import SwiftUI

@MainActor
final class ScholiaStore: ObservableObject {
    @Published var decks: [StudyDeck] = []
    @Published var activeDeckId: String = ""
    @Published var activeTab: StudyTab = .hub
    @Published var progressByDeck: [String: DeckProgress] = [:]
    @Published var settings: GeminiSettings = GeminiSettings()
    @Published var tutorMessagesByDeck: [String: [TutorMessage]] = [:]

    @Published var isGeneratingDeck: Bool = false
    @Published var isWorkingAI: Bool = false
    @Published var statusBanner: String? = nil
    @Published var showUploadSheet: Bool = false
    @Published var showTutorSheet: Bool = false
    @Published var showSettingsSheet: Bool = false

    private let decksFileURL: URL
    private let progressFileURL: URL
    private let settingsKey = "scholia.native.settings.v3"

    init() {
        let supportDir = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? FileManager.default.temporaryDirectory
        try? FileManager.default.createDirectory(at: supportDir, withIntermediateDirectories: true)
        self.decksFileURL = supportDir.appendingPathComponent("scholia_decks_v3.json")
        self.progressFileURL = supportDir.appendingPathComponent("scholia_progress_v3.json")

        loadSettings()
        loadDecksAndProgress()
    }

    var activeDeck: StudyDeck {
        if let found = decks.first(where: { $0.id == activeDeckId }) {
            return found
        }
        return decks.first ?? Self.fallbackDeck()
    }

    var activeProgress: DeckProgress {
        progressByDeck[activeDeck.id] ?? DeckProgress()
    }

    func selectDeck(_ id: String) {
        activeDeckId = id
        ScholiaHaptics.light()
    }

    func deleteDeck(_ id: String) {
        guard decks.count > 1 else { return }
        decks.removeAll { $0.id == id }
        if activeDeckId == id {
            activeDeckId = decks.first?.id ?? ""
        }
        saveDecks()
    }

    func masteryPercentage(for deck: StudyDeck) -> Int {
        let prog = progressByDeck[deck.id] ?? DeckProgress()
        let allSubs = deck.studyGuide.flatMap { $0.subtopics }
        let subPct: Double = allSubs.isEmpty ? 0.5 : Double(prog.completedSubtopicIds.count) / Double(allSubs.count)

        let totalMCQ = max(1, deck.mcqQuestions.count)
        let correctMCQ = deck.mcqQuestions.filter { q in
            prog.mcqAnswers[q.id] == q.correctIndex
        }.count
        let mcqPct = Double(correctMCQ) / Double(totalMCQ)

        let totalCards = max(1, deck.flashcards.count)
        let masteredCards = deck.flashcards.filter { c in
            prog.flashcardStatus[c.id] == "mastered"
        }.count
        let cardPct = Double(masteredCards) / Double(totalCards)

        let matchDone = prog.matchHighScores.values.filter { $0 > 0 }.count
        let matchPct = deck.matchRounds.isEmpty ? 0.5 : min(1.0, Double(matchDone) / Double(deck.matchRounds.count))

        let weighted = (subPct * 0.25) + (mcqPct * 0.35) + (cardPct * 0.25) + (matchPct * 0.15)
        return min(100, max(6, Int((weighted * 100.0).rounded())))
    }

    // MARK: - Progress Mutations

    func updateProgress(_ mutate: (inout DeckProgress) -> Void) {
        var current = progressByDeck[activeDeck.id] ?? DeckProgress()
        mutate(&current)
        progressByDeck[activeDeck.id] = current
        saveProgress()
    }

    func toggleSubtopic(_ subtopicId: String) {
        updateProgress { prog in
            if let idx = prog.completedSubtopicIds.firstIndex(of: subtopicId) {
                prog.completedSubtopicIds.remove(at: idx)
            } else {
                prog.completedSubtopicIds.append(subtopicId)
            }
        }
        ScholiaHaptics.light()
    }

    func answerMCQ(questionId: String, optionIndex: Int) {
        updateProgress { prog in
            prog.mcqAnswers[questionId] = optionIndex
        }
    }

    func setMCQConfidence(questionId: String, confidence: String) {
        updateProgress { prog in
            prog.mcqConfidence[questionId] = confidence
        }
        ScholiaHaptics.light()
    }

    func toggleMCQBookmark(_ questionId: String) {
        updateProgress { prog in
            if let idx = prog.mcqBookmarks.firstIndex(of: questionId) {
                prog.mcqBookmarks.remove(at: idx)
            } else {
                prog.mcqBookmarks.append(questionId)
            }
        }
        ScholiaHaptics.light()
    }

    func resetExamAnswers() {
        updateProgress { prog in
            prog.mcqAnswers.removeAll()
            prog.mcqConfidence.removeAll()
        }
    }

    func recordMatchScore(roundId: String, score: Int) {
        updateProgress { prog in
            let existing = prog.matchHighScores[roundId] ?? 0
            prog.matchHighScores[roundId] = max(existing, score)
        }
    }

    func recordPaperMatchScore(_ score: Int) {
        updateProgress { prog in
            prog.paperMatchBestScore = max(prog.paperMatchBestScore, score)
        }
    }

    func setFlashcardStatus(cardId: String, status: String) {
        updateProgress { prog in
            prog.flashcardStatus[cardId] = status
        }
        ScholiaHaptics.light()
    }

    func saveCornellSummary(_ notes: String) {
        updateProgress { prog in
            prog.cornellSummaryNotes = notes
        }
    }

    func markStoryChapterCompleted(_ chapterId: String) {
        updateProgress { prog in
            if !prog.storyCompletedChapterIds.contains(chapterId) {
                prog.storyCompletedChapterIds.append(chapterId)
            }
        }
        ScholiaHaptics.success()
    }

    func markSequenceCompleted(_ id: String) {
        updateProgress { prog in
            if !prog.sequenceCompletedIds.contains(id) {
                prog.sequenceCompletedIds.append(id)
            }
            prog.gamesPlayed += 1
        }
    }

    func markCategoryCompleted(_ id: String) {
        updateProgress { prog in
            if !prog.categoryCompletedIds.contains(id) {
                prog.categoryCompletedIds.append(id)
            }
            prog.gamesPlayed += 1
        }
    }

    func recordFeynmanScore(concept: String, score: Int) {
        updateProgress { prog in
            let prev = prog.feynmanBestScores[concept] ?? 0
            prog.feynmanBestScores[concept] = max(prev, score)
            prog.gamesPlayed += 1
        }
    }

    // MARK: - Live AI API Operations

    private func endpointURL(_ path: String) -> URL? {
        let trimmed = settings.baseUrl.trimmingCharacters(in: .whitespacesAndNewlines)
        let base = trimmed.isEmpty ? "https://scholia-study.youssef-elboraei-2010.workers.dev" : trimmed
        let cleanBase = base.hasSuffix("/") ? String(base.dropLast()) : base
        return URL(string: cleanBase + path)
    }

    private func applyHeaders(_ request: inout URLRequest) {
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        let key = settings.apiKey.trimmingCharacters(in: .whitespacesAndNewlines)
        if !key.isEmpty {
            request.setValue(key, forHTTPHeaderField: "x-gemini-api-key")
        }
        let model = settings.model.trimmingCharacters(in: .whitespacesAndNewlines)
        if !model.isEmpty {
            request.setValue(model, forHTTPHeaderField: "x-gemini-model")
        }
    }

    func generateStudySet(title: String, subject: String, text: String, sources: [SourceFileMeta]) async {
        isGeneratingDeck = true
        statusBanner = "Synthesizing interactive study suite with AI..."
        defer {
            isGeneratingDeck = false
        }

        let cleanText = text.trimmingCharacters(in: .whitespacesAndNewlines)
        guard let url = endpointURL("/api/generate-study-set") else {
            let local = Self.buildLocalStudyDeck(title: title, subject: subject, text: cleanText, sources: sources)
            insertAndActivateDeck(local)
            return
        }

        do {
            var req = URLRequest(url: url, timeoutInterval: 75)
            req.httpMethod = "POST"
            applyHeaders(&req)
            let body: [String: Any] = [
                "title": title,
                "subject": subject,
                "text": String(cleanText.prefix(24000)),
                "fileNames": sources.map { $0.name }
            ]
            req.httpBody = try JSONSerialization.data(withJSONObject: body)
            let (data, resp) = try await URLSession.shared.data(for: req)
            if let http = resp as? HTTPURLResponse, (200..<300).contains(http.statusCode) {
                let decoded = try Self.decodeStudyDeckPayload(data: data, fallbackTitle: title, fallbackSubject: subject, text: cleanText, sources: sources)
                insertAndActivateDeck(decoded)
                statusBanner = "Study deck synthesized via \(decoded.providerUsed ?? "Cloudflare AI")."
                ScholiaHaptics.success()
                return
            }
        } catch {
            // Fall back gracefully to local extraction if offline or timed out
        }

        let localDeck = Self.buildLocalStudyDeck(title: title, subject: subject, text: cleanText, sources: sources)
        insertAndActivateDeck(localDeck)
        statusBanner = "Synthesized study suite locally from your document."
        ScholiaHaptics.success()
    }

    private func insertAndActivateDeck(_ deck: StudyDeck) {
        decks.insert(deck, at: 0)
        activeDeckId = deck.id
        var initialProg = DeckProgress()
        if let firstSub = deck.studyGuide.first?.subtopics.first {
            initialProg.completedSubtopicIds = [firstSub.id]
        }
        progressByDeck[deck.id] = initialProg
        saveDecks()
        saveProgress()
    }

    func generateMoreMCQs() async {
        guard !isWorkingAI else { return }
        isWorkingAI = true
        defer { isWorkingAI = false }
        let deck = activeDeck

        guard let url = endpointURL("/api/generate-more") else { return }
        do {
            var req = URLRequest(url: url, timeoutInterval: 45)
            req.httpMethod = "POST"
            applyHeaders(&req)
            let payload: [String: Any] = [
                "mode": "mcq",
                "title": deck.title,
                "subject": deck.subject,
                "text": deck.sourceTextSnippet,
                "existingCount": deck.mcqQuestions.count
            ]
            req.httpBody = try JSONSerialization.data(withJSONObject: payload)
            let (data, _) = try await URLSession.shared.data(for: req)
            struct Wrapper: Decodable { var mcqQuestions: [MCQQuestion]? }
            if let wrapped = try? JSONDecoder().decode(Wrapper.self, from: data), let additions = wrapped.mcqQuestions, !additions.isEmpty {
                updateActiveDeck { $0.mcqQuestions.append(contentsOf: additions) }
                ScholiaHaptics.success()
            }
        } catch {}
    }

    func generateMoreFlashcards() async {
        guard !isWorkingAI else { return }
        isWorkingAI = true
        defer { isWorkingAI = false }
        let deck = activeDeck

        guard let url = endpointURL("/api/generate-more") else { return }
        do {
            var req = URLRequest(url: url, timeoutInterval: 45)
            req.httpMethod = "POST"
            applyHeaders(&req)
            let payload: [String: Any] = [
                "mode": "flashcards",
                "title": deck.title,
                "subject": deck.subject,
                "text": deck.sourceTextSnippet,
                "existingCount": deck.flashcards.count
            ]
            req.httpBody = try JSONSerialization.data(withJSONObject: payload)
            let (data, _) = try await URLSession.shared.data(for: req)
            struct Wrapper: Decodable { var flashcards: [FlashcardItem]? }
            if let wrapped = try? JSONDecoder().decode(Wrapper.self, from: data), let additions = wrapped.flashcards, !additions.isEmpty {
                updateActiveDeck { $0.flashcards.append(contentsOf: additions) }
                ScholiaHaptics.success()
            }
        } catch {}
    }

    func refreshDocumentAnalysis() async {
        guard !isWorkingAI else { return }
        isWorkingAI = true
        defer { isWorkingAI = false }
        let deck = activeDeck

        guard let url = endpointURL("/api/analyze-document") else { return }
        do {
            var req = URLRequest(url: url, timeoutInterval: 55)
            req.httpMethod = "POST"
            applyHeaders(&req)
            let payload: [String: Any] = [
                "title": deck.title,
                "subject": deck.subject,
                "text": deck.sourceTextSnippet
            ]
            req.httpBody = try JSONSerialization.data(withJSONObject: payload)
            let (data, _) = try await URLSession.shared.data(for: req)
            struct Wrapper: Decodable { var analysis: DocumentDeepAnalysis? }
            if let wrapped = try? JSONDecoder().decode(Wrapper.self, from: data), let analysis = wrapped.analysis {
                updateActiveDeck { $0.documentAnalysis = analysis }
                ScholiaHaptics.success()
            } else if let direct = try? JSONDecoder().decode(DocumentDeepAnalysis.self, from: data) {
                updateActiveDeck { $0.documentAnalysis = direct }
                ScholiaHaptics.success()
            }
        } catch {}
    }

    func regenerateStoryTimeline(style: String, customTheme: String) async {
        guard !isWorkingAI else { return }
        isWorkingAI = true
        defer { isWorkingAI = false }
        let deck = activeDeck

        guard let url = endpointURL("/api/generate-story-timeline") else { return }
        do {
            var req = URLRequest(url: url, timeoutInterval: 60)
            req.httpMethod = "POST"
            applyHeaders(&req)
            let vocabTerms = deck.studyGuide.flatMap { $0.keyTerms }.prefix(14).map { ["term": $0.term, "definition": $0.definition] }
            let payload: [String: Any] = [
                "title": deck.title,
                "subject": deck.subject,
                "text": deck.sourceTextSnippet,
                "narrativeStyle": style,
                "customTheme": customTheme,
                "vocabTerms": vocabTerms
            ]
            req.httpBody = try JSONSerialization.data(withJSONObject: payload)
            let (data, _) = try await URLSession.shared.data(for: req)
            struct Wrapper: Decodable { var storyTimeline: StoryTimeline? }
            if let wrapped = try? JSONDecoder().decode(Wrapper.self, from: data), let story = wrapped.storyTimeline, !story.chapters.isEmpty {
                updateActiveDeck { $0.storyTimeline = story }
                ScholiaHaptics.success()
            } else if let direct = try? JSONDecoder().decode(StoryTimeline.self, from: data), !direct.chapters.isEmpty {
                updateActiveDeck { $0.storyTimeline = direct }
                ScholiaHaptics.success()
            }
        } catch {}
    }

    func evaluateFeynman(concept: String, targetDefinition: String, userExplanation: String) async -> FeynmanEvaluation {
        isWorkingAI = true
        defer { isWorkingAI = false }
        let deck = activeDeck

        if let url = endpointURL("/api/grade-feynman") {
            do {
                var req = URLRequest(url: url, timeoutInterval: 45)
                req.httpMethod = "POST"
                applyHeaders(&req)
                let payload: [String: Any] = [
                    "concept": concept,
                    "targetDefinition": targetDefinition,
                    "studentExplanation": userExplanation,
                    "subject": deck.subject,
                    "sourceContext": deck.sourceTextSnippet
                ]
                req.httpBody = try JSONSerialization.data(withJSONObject: payload)
                let (data, _) = try await URLSession.shared.data(for: req)
                if let decoded = try? JSONDecoder().decode(FeynmanEvaluation.self, from: data) {
                    recordFeynmanScore(concept: concept, score: decoded.score)
                    ScholiaHaptics.success()
                    return decoded
                }
            } catch {}
        }

        // Deterministic heuristic fallback
        let targetWords = Set(targetDefinition.lowercased().components(separatedBy: CharacterSet.alphanumerics.inverted).filter { $0.count > 4 })
        let userWords = Set(userExplanation.lowercased().components(separatedBy: CharacterSet.alphanumerics.inverted).filter { $0.count > 4 })
        let matched = targetWords.intersection(userWords)
        let missing = Array(targetWords.subtracting(userWords)).prefix(3)
        let ratio = targetWords.isEmpty ? 0.8 : Double(matched.count) / Double(max(1, targetWords.count))
        let score = min(98, max(45, Int((ratio * 75.0) + (min(1.0, Double(userExplanation.count) / 140.0) * 25.0))))
        recordFeynmanScore(concept: concept, score: score)
        return FeynmanEvaluation(
            score: score,
            verdict: score >= 80 ? "Strong First-Principles Synthesis" : "Solid Intuition — Refine Precision",
            whatYouGotRight: matched.isEmpty ? ["Attempted direct intuitive framing of \(concept)."] : ["Accurately anchored key mechanism keywords: \(matched.prefix(4).joined(separator: ", "))."],
            missingConcepts: missing.isEmpty ? ["Connect the mechanism explicitly to downstream system outcomes."] : ["Incorporate technical anchors: \(missing.joined(separator: ", "))."],
            refinedExplanation: targetDefinition,
            followUpQuestion: "How would altering \(concept) shift the equilibrium or output of the broader system?"
        )
    }

    func askTutor(question: String) async {
        let trimmed = question.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return }
        let deck = activeDeck
        var thread = tutorMessagesByDeck[deck.id] ?? []
        thread.append(TutorMessage(role: "user", text: trimmed))
        tutorMessagesByDeck[deck.id] = thread
        isWorkingAI = true
        defer { isWorkingAI = false }

        if let url = endpointURL("/api/ask-tutor") {
            do {
                var req = URLRequest(url: url, timeoutInterval: 45)
                req.httpMethod = "POST"
                applyHeaders(&req)
                let payload: [String: Any] = [
                    "question": trimmed,
                    "title": deck.title,
                    "subject": deck.subject,
                    "context": deck.sourceTextSnippet
                ]
                req.httpBody = try JSONSerialization.data(withJSONObject: payload)
                let (data, _) = try await URLSession.shared.data(for: req)
                struct Reply: Decodable { var answer: String?; var reply: String? }
                if let decoded = try? JSONDecoder().decode(Reply.self, from: data),
                   let answer = decoded.answer ?? decoded.reply, !answer.isEmpty {
                    thread.append(TutorMessage(role: "assistant", text: answer))
                    tutorMessagesByDeck[deck.id] = thread
                    return
                }
            } catch {}
        }

        let fallback = "In **\(deck.title)**, examine how your question connects to **\(deck.studyGuide.first?.title ?? deck.subject)**: \(deck.executiveSummary ?? String(deck.sourceTextSnippet.prefix(240)))."
        thread.append(TutorMessage(role: "assistant", text: fallback))
        tutorMessagesByDeck[deck.id] = thread
    }

    func updateActiveDeck(_ mutate: (inout StudyDeck) -> Void) {
        guard let idx = decks.firstIndex(where: { $0.id == activeDeck.id }) else { return }
        var copy = decks[idx]
        mutate(&copy)
        decks[idx] = copy
        saveDecks()
    }

    // MARK: - Persistence

    func saveSettings() {
        if let data = try? JSONEncoder().encode(settings) {
            UserDefaults.standard.set(data, forKey: settingsKey)
        }
    }

    private func loadSettings() {
        if let data = UserDefaults.standard.data(forKey: settingsKey),
           let decoded = try? JSONDecoder().decode(GeminiSettings.self, from: data) {
            self.settings = decoded
        }
    }

    private func loadDecksAndProgress() {
        var loadedDecks: [StudyDeck] = []
        if let savedData = try? Data(contentsOf: decksFileURL),
           let decoded = try? JSONDecoder().decode([StudyDeck].self, from: savedData),
           !decoded.isEmpty {
            loadedDecks = decoded
        } else if let bundleURL = Bundle.main.url(forResource: "BundledDecks", withExtension: "json"),
                  let bundleData = try? Data(contentsOf: bundleURL),
                  let decoded = try? JSONDecoder().decode([StudyDeck].self, from: bundleData),
                  !decoded.isEmpty {
            loadedDecks = decoded
        }

        if loadedDecks.isEmpty {
            loadedDecks = [Self.fallbackDeck()]
        }

        self.decks = loadedDecks
        self.activeDeckId = loadedDecks.first?.id ?? ""

        if let progData = try? Data(contentsOf: progressFileURL),
           let decodedProg = try? JSONDecoder().decode([String: DeckProgress].self, from: progData) {
            self.progressByDeck = decodedProg
        } else {
            for deck in loadedDecks {
                var p = DeckProgress()
                if let firstSub = deck.studyGuide.first?.subtopics.first {
                    p.completedSubtopicIds = [firstSub.id]
                }
                self.progressByDeck[deck.id] = p
            }
        }
    }

    private func saveDecks() {
        if let data = try? JSONEncoder().encode(decks) {
            try? data.write(to: decksFileURL, options: .atomic)
        }
    }

    private func saveProgress() {
        if let data = try? JSONEncoder().encode(progressByDeck) {
            try? data.write(to: progressFileURL, options: .atomic)
        }
    }

    // MARK: - Resilient Payload Decoding & Local Synthesis

    private static func decodeStudyDeckPayload(
        data: Data,
        fallbackTitle: String,
        fallbackSubject: String,
        text: String,
        sources: [SourceFileMeta]
    ) throws -> StudyDeck {
        struct APIEnvelope: Decodable {
            var deck: StudyDeck?
        }
        if let env = try? JSONDecoder().decode(APIEnvelope.self, from: data), var d = env.deck {
            if d.sources.isEmpty { d.sources = sources }
            return d
        }
        if var direct = try? JSONDecoder().decode(StudyDeck.self, from: data) {
            if direct.sources.isEmpty { direct.sources = sources }
            return direct
        }
        return buildLocalStudyDeck(title: fallbackTitle, subject: fallbackSubject, text: text, sources: sources)
    }

    static func buildLocalStudyDeck(title: String, subject: String, text: String, sources: [SourceFileMeta]) -> StudyDeck {
        let words = text.components(separatedBy: .whitespacesAndNewlines).filter { !$0.isEmpty }
        let sentences = text.components(separatedBy: CharacterSet(charactersIn: ".!?")).map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }.filter { $0.count > 20 }
        let baseSentences = sentences.isEmpty ? [
            "\(title) establishes foundational principles in \(subject) through structured mechanisms and empirical constraints.",
            "Core analytical models link primary variables to observable system equilibrium and predictive outcomes.",
            "Comparative evaluation highlights how boundary assumptions govern real-world efficiency and stability."
        ] : sentences

        var freq: [String: Int] = [:]
        for w in words {
            let cleaned = w.trimmingCharacters(in: .punctuationCharacters)
            if cleaned.count >= 6 {
                freq[cleaned, default: 0] += 1
            }
        }
        let topKeywords = freq.sorted { $0.value > $1.value }.prefix(8).map { KeywordCount(word: $0.key, count: $0.value) }
        let keyList = topKeywords.isEmpty ? [
            KeywordCount(word: "Mechanism", count: 14),
            KeywordCount(word: "Equilibrium", count: 11),
            KeywordCount(word: "Synthesis", count: 9),
            KeywordCount(word: "Gradient", count: 8)
        ] : topKeywords

        let sec1 = StudySection(
            id: UUID().uuidString,
            title: "Foundational Architecture of \(title)",
            tag: "Core Principles",
            summary: baseSentences.first ?? title,
            bullets: Array(baseSentences.prefix(3)),
            keyTerms: keyList.prefix(3).enumerated().map { idx, kw in
                StudyKeyTerm(term: kw.word, definition: baseSentences[idx % baseSentences.count])
            },
            subtopics: [
                StudySubtopic(id: UUID().uuidString, title: "Primary Mechanism & Variables", tag: "Foundation", detail: baseSentences[0]),
                StudySubtopic(id: UUID().uuidString, title: "System Regulation & Feedback", tag: "Dynamics", detail: baseSentences[min(1, baseSentences.count - 1)])
            ]
        )

        let pairs = keyList.prefix(5).enumerated().map { idx, kw in
            MatchPair(id: "pair-\(idx)", term: kw.word, definition: baseSentences[idx % baseSentences.count])
        }

        let mcqs = keyList.prefix(5).enumerated().map { idx, kw in
            MCQQuestion(
                id: "mcq-\(idx)",
                topic: subject,
                difficulty: idx % 2 == 0 ? "Core" : "Advanced",
                stem: "Within \(title), which statement best characterizes the role of \(kw.word)?",
                options: [
                    baseSentences[idx % baseSentences.count],
                    "It eliminates all downstream regulatory feedback across the system.",
                    "It operates exclusively under zero-energy equilibrium conditions.",
                    "It reverses the primary causal pathway independent of substrate concentration."
                ],
                correctIndex: 0,
                explanation: "From the source material: \(baseSentences[idx % baseSentences.count])"
            )
        }

        let cards = keyList.prefix(6).enumerated().map { idx, kw in
            FlashcardItem(
                id: "card-\(idx)",
                topic: subject,
                front: "Define the functional significance of \(kw.word) in \(title).",
                back: baseSentences[idx % baseSentences.count],
                hint: "Focus on core causal mechanisms in \(subject)."
            )
        }

        return StudyDeck(
            id: "deck_\(UUID().uuidString.prefix(8))",
            title: title,
            subject: subject,
            createdAt: ISO8601DateFormatter().string(from: Date()),
            estimatedMinutes: max(10, words.count / 180),
            sources: sources.isEmpty ? [SourceFileMeta(id: "src_1", name: "\(title).txt", kind: "txt", sizeBytes: text.utf8.count, detail: "Imported Notes")] : sources,
            sourceTextSnippet: String(text.prefix(1500)),
            textStats: TextAnalytics(
                wordCount: max(120, words.count),
                sentenceCount: max(8, baseSentences.count),
                estimatedReadMinutes: max(3, words.count / 200),
                lexicalDiversityPct: 44,
                topKeywords: keyList
            ),
            executiveSummary: baseSentences.prefix(2).joined(separator: " "),
            keyTakeaways: Array(baseSentences.prefix(4)),
            studyGuide: [sec1],
            mcqQuestions: mcqs,
            matchRounds: [MatchRound(id: "round-1", title: "Core Terminology Match", subtitle: title, pairs: pairs)],
            flashcards: cards,
            clozeItems: keyList.prefix(4).enumerated().map { idx, kw in
                ClozeItem(id: "cloze-\(idx)", topic: subject, sentenceBefore: "In \(title), the critical concept of", answer: kw.word, sentenceAfter: "governs primary system behavior.", distractors: ["Entropy", "Homeostasis", "Catalysis"])
            },
            trueFalseItems: baseSentences.prefix(4).enumerated().map { idx, s in
                TrueFalseItem(id: "tf-\(idx)", topic: subject, statement: s, isTrue: true, correction: "Verified directly from your source document.")
            },
            memoryPairs: keyList.prefix(6).enumerated().map { idx, kw in
                MemoryPair(id: "mem-\(idx)", term: kw.word, matchText: String(baseSentences[idx % baseSentences.count].prefix(70)))
            },
            sequenceChallenges: [
                SequenceChallenge(id: "seq-1", title: "\(title) Progression", prompt: "Order the conceptual progression from foundational premise to synthesis:", steps: Array(baseSentences.prefix(4)), explanation: "Follows the logical sequence of the source document.")
            ],
            categoryChallenges: [
                CategorySortChallenge(
                    id: "cat-1",
                    title: "\(subject) Concept Classification",
                    categories: ["Core Mechanism", "System Outcome"],
                    items: keyList.prefix(4).enumerated().map { idx, kw in
                        CategoryBucketItem(label: kw.word, category: idx % 2 == 0 ? "Core Mechanism" : "System Outcome", reason: baseSentences[idx % baseSentences.count])
                    }
                )
            ],
            documentAnalysis: nil,
            storyTimeline: nil,
            providerUsed: "On-Device Synthesis Engine"
        )
    }

    static func fallbackDeck() -> StudyDeck {
        buildLocalStudyDeck(
            title: "Cellular Bioenergetics & Genetics",
            subject: "Biology",
            text: "Cellular respiration harvests chemical energy from glucose through glycolysis, pyruvate oxidation, the citric acid cycle, and oxidative phosphorylation. Chemiosmosis couples proton motive force across the inner mitochondrial membrane to ATP synthase.",
            sources: [SourceFileMeta(id: "src_bio", name: "Biology_Exam.pdf", kind: "pdf", sizeBytes: 1482900, detail: "24 pages")]
        )
    }
}
