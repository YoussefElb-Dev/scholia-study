import SwiftUI

enum StudyLabGameType: String, CaseIterable, Identifiable {
    case feynman = "Feynman AI"
    case sequence = "Sequence"
    case category = "Sorter"
    case cloze = "Cloze Fill"
    case trueFalse = "T/F Blitz"
    case memory = "Memory Grid"

    var id: String { rawValue }

    var icon: String {
        switch self {
        case .feynman: return "brain.head.profile"
        case .sequence: return "list.number"
        case .category: return "tray.2.fill"
        case .cloze: return "character.cursor.ibeam"
        case .trueFalse: return "bolt.fill"
        case .memory: return "square.grid.3x3.fill"
        }
    }
}

struct MemoryTile: Identifiable, Hashable {
    let id: String
    let pairId: String
    let label: String
    let kind: String
}

struct StudyLabNativeView: View {
    @EnvironmentObject var store: ScholiaStore
    @State private var activeGame: StudyLabGameType = .feynman

    // Pomodoro Focus Timer State
    @State private var pomodoroSeconds: Int = 1500
    @State private var pomodoroRunning: Bool = false
    @State private var pomodoroPresetLabel: String = "25m Focus"
    private let timer = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    // 1. Feynman AI Studio State
    @State private var selectedFeynmanConceptIndex: Int = 0
    @State private var feynmanDraft: String = ""
    @State private var feynmanEvaluation: FeynmanEvaluation? = nil

    // 2. Sequence Ordering State
    @State private var activeSequenceIdx: Int = 0
    @State private var sequenceWorkingSteps: [String] = []
    @State private var sequenceChecked: Bool = false

    // 3. Category Sorter State
    @State private var activeCategoryIdx: Int = 0
    @State private var categoryItemCursor: Int = 0
    @State private var categoryFeedback: (Bool, String)? = nil
    @State private var categoryScore: Int = 0

    // 4. Cloze State
    @State private var clozeIndex: Int = 0
    @State private var clozePicked: String? = nil

    // 5. True/False Blitz State
    @State private var tfIndex: Int = 0
    @State private var tfPicked: Bool? = nil
    @State private var tfStreak: Int = 0

    // 6. Memory Grid State
    @State private var memoryTiles: [MemoryTile] = []
    @State private var flippedTileIds: [String] = []
    @State private var matchedPairIds: Set<String> = []
    @State private var memoryMoves: Int = 0

    var body: some View {
        let deck = store.activeDeck

        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                pomodoroFocusBar
                gameSelectorStrip

                switch activeGame {
                case .feynman:
                    feynmanAIStudioCard(deck: deck)
                case .sequence:
                    sequenceOrderingCard(deck: deck)
                case .category:
                    categorySorterCard(deck: deck)
                case .cloze:
                    clozeDrillCard(deck: deck)
                case .trueFalse:
                    trueFalseBlitzCard(deck: deck)
                case .memory:
                    memoryGridCard(deck: deck)
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 12)
            .padding(.bottom, 32)
        }
        .background(ScholiaTheme.canvas)
        .onAppear {
            initializeGames()
        }
        .onChange(of: store.activeDeckId) { _ in
            initializeGames()
        }
        .onReceive(timer) { _ in
            if pomodoroRunning && pomodoroSeconds > 0 {
                pomodoroSeconds -= 1
                if pomodoroSeconds == 0 {
                    pomodoroRunning = false
                    ScholiaHaptics.success()
                }
            }
        }
    }

    private func initializeGames() {
        let deck = store.activeDeck
        if let firstSeq = deck.sequenceChallenges?.first {
            sequenceWorkingSteps = firstSeq.steps.shuffled()
        } else {
            sequenceWorkingSteps = deck.studyGuide.map { $0.title }.shuffled()
        }
        sequenceChecked = false
        categoryItemCursor = 0
        categoryFeedback = nil
        categoryScore = 0
        clozeIndex = 0
        clozePicked = nil
        tfIndex = 0
        tfPicked = nil
        tfStreak = 0
        setupMemoryGrid(deck: deck)
    }

    private func setupMemoryGrid(deck: StudyDeck) {
        var tiles: [MemoryTile] = []
        for pair in deck.memoryPairs.prefix(4) {
            tiles.append(MemoryTile(id: "t-\(pair.id)", pairId: pair.id, label: pair.term, kind: "TERM"))
            tiles.append(MemoryTile(id: "m-\(pair.id)", pairId: pair.id, label: pair.matchText, kind: "DEF"))
        }
        memoryTiles = tiles.shuffled()
        flippedTileIds.removeAll()
        matchedPairIds.removeAll()
        memoryMoves = 0
    }

    private var pomodoroFocusBar: some View {
        HStack(spacing: 10) {
            Image(systemName: "timer")
                .foregroundColor(ScholiaTheme.champagne)
            Text(formatClock(pomodoroSeconds))
                .font(ScholiaTheme.monoFont(15, weight: .bold))
                .monospacedDigit()
                .foregroundColor(ScholiaTheme.ivory)

            ForEach([("25m Focus", 1500), ("50m Deep", 3000), ("5m Break", 300)], id: \.0) { label, secs in
                let active = pomodoroPresetLabel == label
                Button {
                    pomodoroPresetLabel = label
                    pomodoroSeconds = secs
                    pomodoroRunning = false
                    ScholiaHaptics.light()
                } label: {
                    Text(label.components(separatedBy: " ").first ?? label)
                        .font(ScholiaTheme.monoFont(10, weight: .semibold))
                        .foregroundColor(active ? ScholiaTheme.canvas : ScholiaTheme.muted)
                        .padding(.horizontal, 7)
                        .padding(.vertical, 4)
                        .background(
                            RoundedRectangle(cornerRadius: 6, style: .continuous)
                                .fill(active ? ScholiaTheme.champagne : ScholiaTheme.surfaceInset)
                        )
                }
                .buttonStyle(.plain)
            }

            Spacer()

            Button {
                pomodoroRunning.toggle()
                ScholiaHaptics.light()
            } label: {
                Text(pomodoroRunning ? "Pause" : "Start")
                    .font(ScholiaTheme.monoFont(11, weight: .bold))
                    .foregroundColor(ScholiaTheme.canvas)
                    .padding(.horizontal, 11)
                    .padding(.vertical, 6)
                    .background(pomodoroRunning ? ScholiaTheme.emerald : ScholiaTheme.champagne, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
            }
            .buttonStyle(.plain)
        }
        .scholiaCard(padding: 12)
    }

    private var gameSelectorStrip: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(StudyLabGameType.allCases) { g in
                    let active = activeGame == g
                    Button {
                        activeGame = g
                        ScholiaHaptics.light()
                    } label: {
                        HStack(spacing: 6) {
                            Image(systemName: g.icon)
                                .font(.system(size: 12, weight: .semibold))
                            Text(g.rawValue)
                                .font(ScholiaTheme.monoFont(11, weight: .semibold))
                        }
                        .foregroundColor(active ? ScholiaTheme.canvas : ScholiaTheme.ivory)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 9)
                        .background(
                            RoundedRectangle(cornerRadius: 9, style: .continuous)
                                .fill(active ? ScholiaTheme.champagne : ScholiaTheme.surface)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: 9, style: .continuous)
                                .stroke(active ? ScholiaTheme.champagne : ScholiaTheme.hairline, lineWidth: 1)
                        )
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    // MARK: - 1. Feynman Explain-It-Back AI Studio

    private func feynmanAIStudioCard(deck: StudyDeck) -> some View {
        let concepts = deck.studyGuide.flatMap { $0.keyTerms }
        let safeIdx = min(max(0, selectedFeynmanConceptIndex), max(0, concepts.count - 1))
        let activeConcept = concepts.isEmpty
            ? StudyKeyTerm(term: deck.title, definition: deck.executiveSummary ?? deck.sourceTextSnippet)
            : concepts[safeIdx]

        return VStack(alignment: .leading, spacing: 14) {
            SectionEyebrowHeader(
                eyebrow: "Feynman Technique AI Grader",
                title: "Explain It From First Principles",
                subtitle: "Select a target concept and explain how it works in plain language. AI evaluates your conceptual accuracy and blind spots."
            )

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(Array(concepts.enumerated()), id: \.offset) { idx, kt in
                        let active = idx == safeIdx
                        Button {
                            selectedFeynmanConceptIndex = idx
                            feynmanEvaluation = nil
                            ScholiaHaptics.light()
                        } label: {
                            Text(kt.term)
                                .font(ScholiaTheme.monoFont(11, weight: .semibold))
                                .foregroundColor(active ? ScholiaTheme.canvas : ScholiaTheme.champagne)
                                .padding(.horizontal, 10)
                                .padding(.vertical, 7)
                                .background(
                                    RoundedRectangle(cornerRadius: 8, style: .continuous)
                                        .fill(active ? ScholiaTheme.champagne : ScholiaTheme.champagne.opacity(0.12))
                                )
                        }
                        .buttonStyle(.plain)
                    }
                }
            }

            VStack(alignment: .leading, spacing: 6) {
                Text("TARGET CONCEPT")
                    .font(ScholiaTheme.monoFont(10, weight: .semibold))
                    .foregroundColor(ScholiaTheme.champagne)
                Text(activeConcept.term)
                    .font(ScholiaTheme.editorialTitle(20))
                    .foregroundColor(ScholiaTheme.ivory)
            }

            TextEditor(text: $feynmanDraft)
                .font(ScholiaTheme.bodyFont(14))
                .foregroundColor(ScholiaTheme.ivory)
                .scrollContentBackground(.hidden)
                .frame(minHeight: 110)
                .padding(10)
                .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .stroke(ScholiaTheme.hairline, lineWidth: 1)
                )

            Button {
                Task {
                    let eval = await store.evaluateFeynman(
                        concept: activeConcept.term,
                        targetDefinition: activeConcept.definition,
                        userExplanation: feynmanDraft
                    )
                    feynmanEvaluation = eval
                }
            } label: {
                HStack {
                    Spacer()
                    if store.isWorkingAI {
                        ProgressView().tint(ScholiaTheme.canvas)
                    }
                    Text(store.isWorkingAI ? "Evaluating Explanation..." : "Grade Explanation with AI")
                        .font(ScholiaTheme.bodyFont(14, weight: .semibold))
                        .foregroundColor(ScholiaTheme.canvas)
                    Spacer()
                }
                .padding(.vertical, 13)
                .background(ScholiaTheme.champagne, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
            }
            .disabled(feynmanDraft.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty || store.isWorkingAI)

            if let eval = feynmanEvaluation {
                VStack(alignment: .leading, spacing: 12) {
                    HStack {
                        VStack(alignment: .leading, spacing: 3) {
                            ScholiaPill(text: "AI FEYNMAN RUBRIC", tint: ScholiaTheme.emerald, filled: true)
                            Text(eval.verdict)
                                .font(ScholiaTheme.editorialHeading(17))
                                .foregroundColor(ScholiaTheme.ivory)
                        }
                        Spacer()
                        MasteryRingView(percentage: eval.score, size: 50)
                    }

                    ForEach(eval.whatYouGotRight, id: \.self) { right in
                        HStack(alignment: .top, spacing: 6) {
                            Image(systemName: "checkmark.circle.fill")
                                .foregroundColor(ScholiaTheme.emerald)
                            Text(right)
                                .font(ScholiaTheme.bodyFont(12))
                                .foregroundColor(ScholiaTheme.ivory)
                        }
                    }

                    ForEach(eval.missingConcepts, id: \.self) { miss in
                        HStack(alignment: .top, spacing: 6) {
                            Image(systemName: "exclamationmark.circle.fill")
                                .foregroundColor(ScholiaTheme.champagne)
                            Text(miss)
                                .font(ScholiaTheme.bodyFont(12))
                                .foregroundColor(ScholiaTheme.secondary)
                        }
                    }

                    VStack(alignment: .leading, spacing: 4) {
                        Text("REFINED FIRST-PRINCIPLES SYNTHESIS")
                            .font(ScholiaTheme.monoFont(9, weight: .semibold))
                            .foregroundColor(ScholiaTheme.champagne)
                        Text(eval.refinedExplanation)
                            .font(ScholiaTheme.bodyFont(12))
                            .foregroundColor(ScholiaTheme.ivory)
                    }
                    .padding(10)
                    .background(ScholiaTheme.canvas, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                }
                .padding(12)
                .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
            }
        }
        .scholiaCard()
    }

    // MARK: - 2. Sequence Ordering

    private func sequenceOrderingCard(deck: StudyDeck) -> some View {
        let challenges = deck.sequenceChallenges ?? []
        let safeIdx = min(max(0, activeSequenceIdx), max(0, challenges.count - 1))
        let challenge = challenges.isEmpty
            ? SequenceChallenge(id: "fallback-seq", title: deck.title, prompt: "Order the core sections in logical progression:", steps: deck.studyGuide.map { $0.title }, explanation: "Follows the unit progression.")
            : challenges[safeIdx]

        return VStack(alignment: .leading, spacing: 14) {
            SectionEyebrowHeader(
                eyebrow: "Causal & Chronological Ordering",
                title: challenge.title,
                subtitle: challenge.prompt
            )

            ForEach(Array(sequenceWorkingSteps.enumerated()), id: \.offset) { idx, step in
                let isRightPos = idx < challenge.steps.count && step == challenge.steps[idx]
                HStack(spacing: 10) {
                    Text("\(idx + 1)")
                        .font(ScholiaTheme.monoFont(12, weight: .bold))
                        .foregroundColor(ScholiaTheme.champagne)
                        .frame(width: 24)

                    Text(step)
                        .font(ScholiaTheme.bodyFont(13))
                        .foregroundColor(ScholiaTheme.ivory)

                    Spacer()

                    if sequenceChecked {
                        Image(systemName: isRightPos ? "checkmark.circle.fill" : "xmark.circle.fill")
                            .foregroundColor(isRightPos ? ScholiaTheme.emerald : ScholiaTheme.coral)
                    }

                    VStack(spacing: 4) {
                        Button {
                            guard idx > 0 else { return }
                            sequenceWorkingSteps.swapAt(idx, idx - 1)
                            sequenceChecked = false
                            ScholiaHaptics.light()
                        } label: {
                            Image(systemName: "chevron.up")
                                .font(.system(size: 11, weight: .bold))
                                .foregroundColor(ScholiaTheme.champagne)
                        }
                        Button {
                            guard idx + 1 < sequenceWorkingSteps.count else { return }
                            sequenceWorkingSteps.swapAt(idx, idx + 1)
                            sequenceChecked = false
                            ScholiaHaptics.light()
                        } label: {
                            Image(systemName: "chevron.down")
                                .font(.system(size: 11, weight: .bold))
                                .foregroundColor(ScholiaTheme.champagne)
                        }
                    }
                }
                .padding(11)
                .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .stroke(
                            sequenceChecked ? (isRightPos ? ScholiaTheme.emerald : ScholiaTheme.coral) : ScholiaTheme.hairline,
                            lineWidth: 1
                        )
                )
            }

            HStack(spacing: 10) {
                Button {
                    sequenceChecked = true
                    if sequenceWorkingSteps == challenge.steps {
                        store.markSequenceCompleted(challenge.id)
                        ScholiaHaptics.success()
                    } else {
                        ScholiaHaptics.error()
                    }
                } label: {
                    Text("Verify Sequence")
                        .font(ScholiaTheme.bodyFont(14, weight: .semibold))
                        .foregroundColor(ScholiaTheme.canvas)
                        .padding(.horizontal, 16)
                        .padding(.vertical, 11)
                        .background(ScholiaTheme.champagne, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                }

                Button("Show Solution") {
                    sequenceWorkingSteps = challenge.steps
                    sequenceChecked = true
                    store.markSequenceCompleted(challenge.id)
                    ScholiaHaptics.light()
                }
                .font(ScholiaTheme.monoFont(12, weight: .semibold))
                .foregroundColor(ScholiaTheme.emerald)
            }
        }
        .scholiaCard()
    }

    // MARK: - 3. Category Sorter

    private func categorySorterCard(deck: StudyDeck) -> some View {
        let challenges = deck.categoryChallenges ?? []
        let challenge = challenges.first ?? CategorySortChallenge(
            id: "cat-fallback",
            title: "Concept Classification",
            categories: ["Core Mechanism", "System Regulation"],
            items: deck.studyGuide.flatMap { $0.keyTerms }.enumerated().map { idx, kt in
                CategoryBucketItem(label: kt.term, category: idx % 2 == 0 ? "Core Mechanism" : "System Regulation", reason: kt.definition)
            }
        )
        let safeCursor = min(max(0, categoryItemCursor), max(0, challenge.items.count - 1))
        let currentItem = challenge.items.isEmpty ? nil : challenge.items[safeCursor]

        return VStack(alignment: .leading, spacing: 14) {
            HStack {
                SectionEyebrowHeader(
                    eyebrow: "Category Sorter",
                    title: challenge.title,
                    subtitle: "Item \(safeCursor + 1) of \(challenge.items.count) · Score: \(categoryScore)"
                )
                Spacer()
            }

            if let item = currentItem {
                VStack(spacing: 8) {
                    Text("CLASSIFY THIS ITEM")
                        .font(ScholiaTheme.monoFont(10, weight: .semibold))
                        .foregroundColor(ScholiaTheme.champagne)
                    Text(item.label)
                        .font(ScholiaTheme.editorialTitle(21))
                        .foregroundColor(ScholiaTheme.ivory)
                        .multilineTextAlignment(.center)
                }
                .frame(maxWidth: .infinity)
                .padding(18)
                .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 12, style: .continuous))

                LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
                    ForEach(challenge.categories, id: \.self) { cat in
                        Button {
                            let correct = (cat == item.category)
                            if correct {
                                categoryScore += 1
                                ScholiaHaptics.success()
                            } else {
                                ScholiaHaptics.error()
                            }
                            categoryFeedback = (correct, "\(item.category): \(item.reason)")
                            if categoryItemCursor + 1 >= challenge.items.count {
                                store.markCategoryCompleted(challenge.id)
                            }
                        } label: {
                            Text(cat)
                                .font(ScholiaTheme.bodyFont(13, weight: .semibold))
                                .foregroundColor(ScholiaTheme.ivory)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 14)
                                .background(ScholiaTheme.surfaceElevated, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                                .overlay(
                                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                                        .stroke(ScholiaTheme.champagne.opacity(0.45), lineWidth: 1)
                                )
                        }
                        .buttonStyle(.plain)
                    }
                }

                if let (ok, msg) = categoryFeedback {
                    HStack(alignment: .top, spacing: 8) {
                        Image(systemName: ok ? "checkmark.circle.fill" : "xmark.circle.fill")
                            .foregroundColor(ok ? ScholiaTheme.emerald : ScholiaTheme.coral)
                        Text(msg)
                            .font(ScholiaTheme.bodyFont(12))
                            .foregroundColor(ScholiaTheme.ivory)
                        Spacer()
                        Button("Next →") {
                            categoryFeedback = nil
                            categoryItemCursor = (categoryItemCursor + 1) % max(1, challenge.items.count)
                        }
                        .font(ScholiaTheme.monoFont(11, weight: .bold))
                        .foregroundColor(ScholiaTheme.champagne)
                    }
                    .padding(11)
                    .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
                }
            }
        }
        .scholiaCard()
    }

    // MARK: - 4. Cloze Fill-in-the-Blank

    private func clozeDrillCard(deck: StudyDeck) -> some View {
        let items = deck.clozeItems
        let safeIdx = min(max(0, clozeIndex), max(0, items.count - 1))
        let item = items.isEmpty ? nil : items[safeIdx]

        return VStack(alignment: .leading, spacing: 14) {
            SectionEyebrowHeader(
                eyebrow: "Contextual Cloze Recall",
                title: "Fill in the Missing Term",
                subtitle: "Prompt \(safeIdx + 1) of \(max(1, items.count))"
            )

            if let item {
                let options = ([item.answer] + item.distractors).sorted()
                Text("\(item.sentenceBefore) [  \(clozePicked ?? "••••••")  ] \(item.sentenceAfter)")
                    .font(ScholiaTheme.editorialHeading(17))
                    .foregroundColor(ScholiaTheme.ivory)
                    .lineSpacing(4)
                    .padding(14)
                    .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 11, style: .continuous))

                ForEach(options, id: \.self) { opt in
                    let isSelected = clozePicked == opt
                    let isCorrect = opt == item.answer
                    Button {
                        clozePicked = opt
                        if isCorrect { ScholiaHaptics.success() } else { ScholiaHaptics.error() }
                    } label: {
                        HStack {
                            Text(opt)
                                .font(ScholiaTheme.bodyFont(14, weight: .semibold))
                                .foregroundColor(ScholiaTheme.ivory)
                            Spacer()
                            if clozePicked != nil && isCorrect {
                                Image(systemName: "checkmark.circle.fill").foregroundColor(ScholiaTheme.emerald)
                            } else if isSelected && !isCorrect {
                                Image(systemName: "xmark.circle.fill").foregroundColor(ScholiaTheme.coral)
                            }
                        }
                        .padding(12)
                        .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                        .overlay(
                            RoundedRectangle(cornerRadius: 10, style: .continuous)
                                .stroke(
                                    clozePicked == nil ? ScholiaTheme.hairline : (isCorrect ? ScholiaTheme.emerald : (isSelected ? ScholiaTheme.coral : ScholiaTheme.hairline)),
                                    lineWidth: 1.2
                                )
                        )
                    }
                    .buttonStyle(.plain)
                }

                Button("Next Prompt →") {
                    clozePicked = nil
                    clozeIndex = (clozeIndex + 1) % max(1, items.count)
                }
                .font(ScholiaTheme.monoFont(12, weight: .semibold))
                .foregroundColor(ScholiaTheme.champagne)
            }
        }
        .scholiaCard()
    }

    // MARK: - 5. True / False Blitz

    private func trueFalseBlitzCard(deck: StudyDeck) -> some View {
        let items = deck.trueFalseItems
        let safeIdx = min(max(0, tfIndex), max(0, items.count - 1))
        let item = items.isEmpty ? nil : items[safeIdx]

        return VStack(alignment: .leading, spacing: 14) {
            HStack {
                SectionEyebrowHeader(
                    eyebrow: "Rapid Verification",
                    title: "True / False Blitz",
                    subtitle: "Statement \(safeIdx + 1) of \(max(1, items.count))"
                )
                Spacer()
                ScholiaPill(text: "STREAK \(tfStreak)x", tint: ScholiaTheme.emerald, filled: true)
            }

            if let item {
                Text(item.statement)
                    .font(ScholiaTheme.editorialHeading(17))
                    .foregroundColor(ScholiaTheme.ivory)
                    .padding(16)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 12, style: .continuous))

                HStack(spacing: 12) {
                    ForEach([(true, "TRUE", ScholiaTheme.emerald), (false, "FALSE", ScholiaTheme.coral)], id: \.1) { val, label, tint in
                        Button {
                            tfPicked = val
                            if val == item.isTrue {
                                tfStreak += 1
                                ScholiaHaptics.success()
                            } else {
                                tfStreak = 0
                                ScholiaHaptics.error()
                            }
                        } label: {
                            Text(label)
                                .font(ScholiaTheme.monoFont(13, weight: .bold))
                                .foregroundColor(tfPicked == val ? ScholiaTheme.canvas : tint)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 14)
                                .background(
                                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                                        .fill(tfPicked == val ? tint : tint.opacity(0.14))
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                                        .stroke(tint, lineWidth: 1.2)
                                )
                        }
                        .buttonStyle(.plain)
                    }
                }

                if let picked = tfPicked {
                    VStack(alignment: .leading, spacing: 6) {
                        ScholiaPill(
                            text: picked == item.isTrue ? "CORRECT" : "INCORRECT",
                            tint: picked == item.isTrue ? ScholiaTheme.emerald : ScholiaTheme.coral,
                            filled: true
                        )
                        Text(item.correction)
                            .font(ScholiaTheme.bodyFont(13))
                            .foregroundColor(ScholiaTheme.secondary)
                        Button("Next Statement →") {
                            tfPicked = nil
                            tfIndex = (tfIndex + 1) % max(1, items.count)
                        }
                        .font(ScholiaTheme.monoFont(12, weight: .bold))
                        .foregroundColor(ScholiaTheme.champagne)
                    }
                    .padding(12)
                    .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                }
            }
        }
        .scholiaCard()
    }

    // MARK: - 6. Concept Memory Grid

    private func memoryGridCard(deck: StudyDeck) -> some View {
        let cols = [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)]

        return VStack(alignment: .leading, spacing: 14) {
            HStack {
                SectionEyebrowHeader(
                    eyebrow: "Spatial Recall Matrix",
                    title: "Concept Memory Grid",
                    subtitle: "Pair each concept with its matching definition · Moves: \(memoryMoves)"
                )
                Spacer()
                Button("Shuffle") {
                    setupMemoryGrid(deck: deck)
                    ScholiaHaptics.light()
                }
                .font(ScholiaTheme.monoFont(11, weight: .semibold))
                .foregroundColor(ScholiaTheme.champagne)
            }

            LazyVGrid(columns: cols, spacing: 10) {
                ForEach(memoryTiles) { tile in
                    let isMatched = matchedPairIds.contains(tile.pairId)
                    let isFlipped = flippedTileIds.contains(tile.id) || isMatched

                    Button {
                        handleMemoryTileTap(tile)
                    } label: {
                        VStack(alignment: .leading, spacing: 6) {
                            HStack {
                                ScholiaPill(
                                    text: isFlipped ? tile.kind : "SCHOLIA",
                                    tint: isMatched ? ScholiaTheme.emerald : ScholiaTheme.champagne
                                )
                                Spacer()
                            }
                            Text(isFlipped ? tile.label : "Tap to Reveal")
                                .font(ScholiaTheme.bodyFont(12, weight: isFlipped ? .medium : .regular))
                                .foregroundColor(isFlipped ? ScholiaTheme.ivory : ScholiaTheme.muted)
                                .lineLimit(4)
                                .multilineTextAlignment(.leading)
                            Spacer(minLength: 0)
                        }
                        .padding(11)
                        .frame(height: 108)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(
                            RoundedRectangle(cornerRadius: 11, style: .continuous)
                                .fill(isFlipped ? ScholiaTheme.surfaceElevated : ScholiaTheme.surfaceInset)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: 11, style: .continuous)
                                .stroke(
                                    isMatched ? ScholiaTheme.emerald : (isFlipped ? ScholiaTheme.champagne : ScholiaTheme.hairline),
                                    lineWidth: (isMatched || isFlipped) ? 1.4 : 1
                                )
                        )
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .scholiaCard()
    }

    private func handleMemoryTileTap(_ tile: MemoryTile) {
        guard !matchedPairIds.contains(tile.pairId), !flippedTileIds.contains(tile.id), flippedTileIds.count < 2 else { return }
        flippedTileIds.append(tile.id)
        ScholiaHaptics.light()

        if flippedTileIds.count == 2 {
            memoryMoves += 1
            let firstId = flippedTileIds[0]
            let secondId = flippedTileIds[1]
            if let first = memoryTiles.first(where: { $0.id == firstId }),
               let second = memoryTiles.first(where: { $0.id == secondId }) {
                if first.pairId == second.pairId {
                    matchedPairIds.insert(first.pairId)
                    flippedTileIds.removeAll()
                    ScholiaHaptics.success()
                } else {
                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.75) {
                        flippedTileIds.removeAll()
                    }
                }
            }
        }
    }

    private func formatClock(_ totalSeconds: Int) -> String {
        let mins = totalSeconds / 60
        let secs = totalSeconds % 60
        return String(format: "%02d:%02d", mins, secs)
    }
}
