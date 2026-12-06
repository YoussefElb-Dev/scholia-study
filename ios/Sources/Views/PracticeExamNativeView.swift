import SwiftUI

enum ExamFilterMode: String, CaseIterable, Identifiable {
    case all = "All"
    case bookmarked = "Flagged"
    case missed = "Missed"
    case unanswered = "Unanswered"

    var id: String { rawValue }
}

struct PracticeExamNativeView: View {
    @EnvironmentObject var store: ScholiaStore
    @State private var currentQuestionIndex: Int = 0
    @State private var filterMode: ExamFilterMode = .all
    @State private var isTimedExamMode: Bool = false
    @State private var examSubmitted: Bool = false
    @State private var secondsRemaining: Int = 720
    @State private var showMasteryOutline: Bool = true

    private let timer = Timer.publish(every: 1, on: .main, in: .common).autoconnect()

    var body: some View {
        let deck = store.activeDeck
        let progress = store.activeProgress
        let filteredQuestions = resolveFilteredQuestions(deck: deck, progress: progress)
        let safeIndex = min(max(0, currentQuestionIndex), max(0, filteredQuestions.count - 1))
        let activeQuestion = filteredQuestions.isEmpty ? nil : filteredQuestions[safeIndex]

        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                examTopHeader(deck: deck, progress: progress)
                filterAndModeStrip(deck: deck, progress: progress)

                if isTimedExamMode && examSubmitted {
                    examReportCard(deck: deck, progress: progress)
                }

                if let q = activeQuestion {
                    questionNavigatorRail(questions: filteredQuestions, activeIndex: safeIndex, progress: progress)
                    questionStemAndOptionsCard(question: q, index: safeIndex, total: filteredQuestions.count, progress: progress)
                } else {
                    emptyFilterCard
                }

                structuredMasteryOutlineCard(deck: deck, progress: progress)
            }
            .padding(.horizontal, 16)
            .padding(.top, 12)
            .padding(.bottom, 32)
        }
        .background(ScholiaTheme.canvas)
        .onReceive(timer) { _ in
            if isTimedExamMode && !examSubmitted && secondsRemaining > 0 {
                secondsRemaining -= 1
                if secondsRemaining == 0 {
                    examSubmitted = true
                    ScholiaHaptics.success()
                }
            }
        }
        .onChange(of: store.activeDeckId) { _ in
            currentQuestionIndex = 0
            examSubmitted = false
        }
    }

    private func resolveFilteredQuestions(deck: StudyDeck, progress: DeckProgress) -> [MCQQuestion] {
        switch filterMode {
        case .all:
            return deck.mcqQuestions
        case .bookmarked:
            return deck.mcqQuestions.filter { progress.mcqBookmarks.contains($0.id) }
        case .missed:
            return deck.mcqQuestions.filter {
                if let ans = progress.mcqAnswers[$0.id] { return ans != $0.correctIndex }
                return false
            }
        case .unanswered:
            return deck.mcqQuestions.filter { progress.mcqAnswers[$0.id] == nil }
        }
    }

    private func examTopHeader(deck: StudyDeck, progress: DeckProgress) -> some View {
        let total = max(1, deck.mcqQuestions.count)
        let answered = deck.mcqQuestions.filter { progress.mcqAnswers[$0.id] != nil }.count
        let correct = deck.mcqQuestions.filter { progress.mcqAnswers[$0.id] == $0.correctIndex }.count

        return HStack(alignment: .top) {
            SectionEyebrowHeader(
                eyebrow: "02 / MCQ Practice Test",
                title: deck.title,
                subtitle: "\(correct)/\(answered) correct · \(deck.mcqQuestions.count) total questions"
            )
            Spacer()
            Button {
                Task { await store.generateMoreMCQs() }
            } label: {
                HStack(spacing: 5) {
                    if store.isWorkingAI {
                        ProgressView().tint(ScholiaTheme.champagne)
                    } else {
                        Image(systemName: "plus.circle.fill")
                    }
                    Text("+5 AI Qs")
                }
                .font(ScholiaTheme.monoFont(11, weight: .semibold))
                .foregroundColor(ScholiaTheme.champagne)
                .padding(.horizontal, 11)
                .padding(.vertical, 8)
                .background(ScholiaTheme.surface, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 9, style: .continuous)
                        .stroke(ScholiaTheme.champagne.opacity(0.45), lineWidth: 1)
                )
            }
            .disabled(store.isWorkingAI)
        }
    }

    private func filterAndModeStrip(deck: StudyDeck, progress: DeckProgress) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 8) {
                Button {
                    isTimedExamMode = false
                    examSubmitted = false
                    ScholiaHaptics.light()
                } label: {
                    Text("Practice Mode")
                        .font(ScholiaTheme.monoFont(11, weight: .semibold))
                        .foregroundColor(!isTimedExamMode ? ScholiaTheme.canvas : ScholiaTheme.secondary)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 8)
                        .background(
                            RoundedRectangle(cornerRadius: 8, style: .continuous)
                                .fill(!isTimedExamMode ? ScholiaTheme.champagne : ScholiaTheme.surface)
                        )
                }
                .buttonStyle(.plain)

                Button {
                    isTimedExamMode = true
                    examSubmitted = false
                    secondsRemaining = max(300, deck.mcqQuestions.count * 60)
                    ScholiaHaptics.light()
                } label: {
                    HStack(spacing: 5) {
                        Image(systemName: "timer")
                        Text(isTimedExamMode ? formatClock(secondsRemaining) : "Timed Exam")
                    }
                    .font(ScholiaTheme.monoFont(11, weight: .semibold))
                    .monospacedDigit()
                    .foregroundColor(isTimedExamMode ? ScholiaTheme.canvas : ScholiaTheme.secondary)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 8)
                    .background(
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .fill(isTimedExamMode ? ScholiaTheme.champagne : ScholiaTheme.surface)
                    )
                }
                .buttonStyle(.plain)

                Spacer()

                if isTimedExamMode && !examSubmitted {
                    Button("Submit Exam") {
                        examSubmitted = true
                        ScholiaHaptics.success()
                    }
                    .font(ScholiaTheme.monoFont(11, weight: .bold))
                    .foregroundColor(ScholiaTheme.canvas)
                    .padding(.horizontal, 11)
                    .padding(.vertical, 8)
                    .background(ScholiaTheme.emerald, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                } else {
                    Button("Reset") {
                        store.resetExamAnswers()
                        examSubmitted = false
                        ScholiaHaptics.light()
                    }
                    .font(ScholiaTheme.monoFont(11))
                    .foregroundColor(ScholiaTheme.muted)
                }
            }

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(ExamFilterMode.allCases) { mode in
                        let active = filterMode == mode
                        Button {
                            filterMode = mode
                            currentQuestionIndex = 0
                            ScholiaHaptics.light()
                        } label: {
                            Text(mode.rawValue.uppercased())
                                .font(ScholiaTheme.monoFont(10, weight: .semibold))
                                .foregroundColor(active ? ScholiaTheme.champagne : ScholiaTheme.muted)
                                .padding(.horizontal, 10)
                                .padding(.vertical, 6)
                                .background(ScholiaTheme.surface, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
                                .overlay(
                                    RoundedRectangle(cornerRadius: 7, style: .continuous)
                                        .stroke(active ? ScholiaTheme.champagne : ScholiaTheme.hairline, lineWidth: 1)
                                )
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }

    private func questionNavigatorRail(questions: [MCQQuestion], activeIndex: Int, progress: DeckProgress) -> some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 6) {
                ForEach(Array(questions.enumerated()), id: \.element.id) { idx, q in
                    let ans = progress.mcqAnswers[q.id]
                    let isCurrent = idx == activeIndex
                    let revealResult = !isTimedExamMode || examSubmitted

                    let pillColor: Color = {
                        if isCurrent { return ScholiaTheme.champagne }
                        guard let ans else { return ScholiaTheme.surface }
                        if !revealResult { return ScholiaTheme.champagne.opacity(0.3) }
                        return ans == q.correctIndex ? ScholiaTheme.emerald.opacity(0.25) : ScholiaTheme.coral.opacity(0.25)
                    }()

                    Button {
                        currentQuestionIndex = idx
                        ScholiaHaptics.light()
                    } label: {
                        Text("\(idx + 1)")
                            .font(ScholiaTheme.monoFont(11, weight: .bold))
                            .monospacedDigit()
                            .foregroundColor(isCurrent ? ScholiaTheme.canvas : ScholiaTheme.ivory)
                            .frame(width: 30, height: 30)
                            .background(pillColor, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 7, style: .continuous)
                                    .stroke(isCurrent ? ScholiaTheme.champagne : ScholiaTheme.hairline, lineWidth: 1)
                            )
                    }
                    .buttonStyle(.plain)
                }
            }
        }
    }

    private func questionStemAndOptionsCard(question: MCQQuestion, index: Int, total: Int, progress: DeckProgress) -> some View {
        let selectedOption = progress.mcqAnswers[question.id]
        let isBookmarked = progress.mcqBookmarks.contains(question.id)
        let confidence = progress.mcqConfidence[question.id]
        let revealFeedback = (!isTimedExamMode && selectedOption != nil) || (isTimedExamMode && examSubmitted)

        return VStack(alignment: .leading, spacing: 14) {
            HStack {
                Text("MCQ Practice Test")
                    .font(ScholiaTheme.monoFont(11, weight: .medium))
                    .foregroundColor(ScholiaTheme.muted)
                Spacer()
                ScholiaPill(text: question.topic, tint: ScholiaTheme.champagne)
                ScholiaPill(text: question.difficulty, tint: ScholiaTheme.secondary)
                Button {
                    store.toggleMCQBookmark(question.id)
                } label: {
                    Image(systemName: isBookmarked ? "bookmark.fill" : "bookmark")
                        .foregroundColor(isBookmarked ? ScholiaTheme.champagne : ScholiaTheme.muted)
                }
            }

            Text("Question \(index + 1) of \(total)")
                .font(ScholiaTheme.editorialDisplay(26))
                .foregroundColor(ScholiaTheme.ivory)

            Text(question.stem)
                .font(ScholiaTheme.bodyFont(15))
                .foregroundColor(ScholiaTheme.ivory)
                .lineSpacing(4)

            // Confidence Tagging Strip
            HStack(spacing: 8) {
                Text("CONFIDENCE:")
                    .font(ScholiaTheme.monoFont(10, weight: .semibold))
                    .foregroundColor(ScholiaTheme.muted)
                ForEach([("guess", "Guess"), ("unsure", "Unsure"), ("confident", "Confident")], id: \.0) { key, label in
                    let active = confidence == key
                    Button {
                        store.setMCQConfidence(questionId: question.id, confidence: key)
                    } label: {
                        Text(label)
                            .font(ScholiaTheme.monoFont(10, weight: .semibold))
                            .foregroundColor(active ? ScholiaTheme.canvas : ScholiaTheme.secondary)
                            .padding(.horizontal, 9)
                            .padding(.vertical, 5)
                            .background(
                                RoundedRectangle(cornerRadius: 6, style: .continuous)
                                    .fill(active ? ScholiaTheme.champagne : ScholiaTheme.surfaceInset)
                            )
                    }
                    .buttonStyle(.plain)
                }
            }

            // A / B / C / D Option Cards matching Design B
            VStack(spacing: 10) {
                ForEach(Array(question.options.enumerated()), id: \.offset) { optIdx, optText in
                    let letter = ["A", "B", "C", "D"][optIdx % 4]
                    let isSelected = selectedOption == optIdx
                    let isCorrectOption = optIdx == question.correctIndex

                    let strokeColor: Color = {
                        if !revealFeedback {
                            return isSelected ? ScholiaTheme.champagne : ScholiaTheme.hairline
                        }
                        if isCorrectOption { return ScholiaTheme.emerald }
                        if isSelected { return ScholiaTheme.coral }
                        return ScholiaTheme.hairline
                    }()

                    let badgeFill: Color = {
                        if !revealFeedback {
                            return isSelected ? ScholiaTheme.champagne : ScholiaTheme.surfaceInset
                        }
                        if isCorrectOption { return ScholiaTheme.emerald }
                        if isSelected { return ScholiaTheme.coral }
                        return ScholiaTheme.surfaceInset
                    }()

                    Button {
                        guard !(isTimedExamMode && examSubmitted) else { return }
                        store.answerMCQ(questionId: question.id, optionIndex: optIdx)
                        if !isTimedExamMode {
                            if optIdx == question.correctIndex {
                                ScholiaHaptics.success()
                            } else {
                                ScholiaHaptics.error()
                            }
                        } else {
                            ScholiaHaptics.light()
                        }
                    } label: {
                        HStack(spacing: 12) {
                            Text(letter)
                                .font(ScholiaTheme.monoFont(12, weight: .bold))
                                .foregroundColor((isSelected || (revealFeedback && isCorrectOption)) ? ScholiaTheme.canvas : ScholiaTheme.secondary)
                                .frame(width: 28, height: 28)
                                .background(Circle().fill(badgeFill))

                            Text(optText)
                                .font(ScholiaTheme.bodyFont(14, weight: isSelected ? .medium : .regular))
                                .foregroundColor(ScholiaTheme.ivory)
                                .multilineTextAlignment(.leading)

                            Spacer()

                            if revealFeedback && isCorrectOption {
                                Image(systemName: "checkmark")
                                    .font(.system(size: 13, weight: .bold))
                                    .foregroundColor(ScholiaTheme.emerald)
                            } else if revealFeedback && isSelected && !isCorrectOption {
                                Image(systemName: "xmark")
                                    .font(.system(size: 13, weight: .bold))
                                    .foregroundColor(ScholiaTheme.coral)
                            } else if !revealFeedback && isSelected {
                                Image(systemName: "checkmark")
                                    .font(.system(size: 13, weight: .bold))
                                    .foregroundColor(ScholiaTheme.champagne)
                            }
                        }
                        .padding(13)
                        .background(
                            RoundedRectangle(cornerRadius: 11, style: .continuous)
                                .fill(isSelected ? ScholiaTheme.surfaceElevated : ScholiaTheme.surfaceInset)
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: 11, style: .continuous)
                                .stroke(strokeColor, lineWidth: (isSelected || (revealFeedback && isCorrectOption)) ? 1.5 : 1)
                        )
                    }
                    .buttonStyle(.plain)
                }
            }

            // AI Explanation Box from Design B
            if revealFeedback {
                VStack(alignment: .leading, spacing: 8) {
                    HStack {
                        Text("AI Explanation")
                            .font(ScholiaTheme.editorialHeading(15))
                            .foregroundColor(ScholiaTheme.ivory)
                        Spacer()
                        Image(systemName: "sparkles")
                            .foregroundColor(ScholiaTheme.champagne)
                    }
                    Text(question.explanation)
                        .font(ScholiaTheme.bodyFont(13))
                        .foregroundColor(ScholiaTheme.secondary)
                        .lineSpacing(3)
                }
                .padding(14)
                .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 11, style: .continuous)
                        .stroke(ScholiaTheme.hairlineStrong, lineWidth: 1)
                )
            }

            // Prev / Next Controls
            HStack {
                Button {
                    if index > 0 {
                        currentQuestionIndex = index - 1
                        ScholiaHaptics.light()
                    }
                } label: {
                    HStack(spacing: 5) {
                        Image(systemName: "arrow.left")
                        Text("Previous")
                    }
                    .font(ScholiaTheme.monoFont(12, weight: .semibold))
                    .foregroundColor(index > 0 ? ScholiaTheme.ivory : ScholiaTheme.faint)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 10)
                    .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
                }
                .disabled(index == 0)

                Spacer()

                Button {
                    if index + 1 < total {
                        currentQuestionIndex = index + 1
                        ScholiaHaptics.light()
                    }
                } label: {
                    HStack(spacing: 5) {
                        Text("Next")
                        Image(systemName: "arrow.right")
                    }
                    .font(ScholiaTheme.monoFont(12, weight: .semibold))
                    .foregroundColor(index + 1 < total ? ScholiaTheme.canvas : ScholiaTheme.faint)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 10)
                    .background(
                        RoundedRectangle(cornerRadius: 9, style: .continuous)
                            .fill(index + 1 < total ? ScholiaTheme.champagne : ScholiaTheme.surfaceInset)
                    )
                }
                .disabled(index + 1 >= total)
            }
        }
        .scholiaCard()
    }

    private func examReportCard(deck: StudyDeck, progress: DeckProgress) -> some View {
        let total = max(1, deck.mcqQuestions.count)
        let correct = deck.mcqQuestions.filter { progress.mcqAnswers[$0.id] == $0.correctIndex }.count
        let scorePct = Int((Double(correct) / Double(total) * 100.0).rounded())
        let overconfidentMisses = deck.mcqQuestions.filter {
            guard let ans = progress.mcqAnswers[$0.id] else { return false }
            return ans != $0.correctIndex && progress.mcqConfidence[$0.id] == "confident"
        }

        return VStack(alignment: .leading, spacing: 12) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    ScholiaPill(text: "EXAM SIMULATION REPORT CARD", tint: ScholiaTheme.emerald, filled: true)
                    Text("Score: \(scorePct)% (\(correct)/\(total))")
                        .font(ScholiaTheme.editorialTitle(22))
                        .foregroundColor(ScholiaTheme.ivory)
                }
                Spacer()
                MasteryRingView(percentage: scorePct, size: 52)
            }

            if !overconfidentMisses.isEmpty {
                VStack(alignment: .leading, spacing: 6) {
                    Text("OVERCONFIDENCE CALIBRATION ALERT (\(overconfidentMisses.count))")
                        .font(ScholiaTheme.monoFont(10, weight: .bold))
                        .foregroundColor(ScholiaTheme.coral)
                    ForEach(overconfidentMisses) { q in
                        Text("• \(q.topic): \(q.stem)")
                            .font(ScholiaTheme.bodyFont(12))
                            .foregroundColor(ScholiaTheme.ivory)
                            .lineLimit(2)
                    }
                }
                .padding(10)
                .background(ScholiaTheme.coral.opacity(0.1), in: RoundedRectangle(cornerRadius: 9, style: .continuous))
            }
        }
        .scholiaCard(border: ScholiaTheme.emerald)
    }

    private func structuredMasteryOutlineCard(deck: StudyDeck, progress: DeckProgress) -> some View {
        let mastery = store.masteryPercentage(for: deck)

        return VStack(alignment: .leading, spacing: 12) {
            Button {
                showMasteryOutline.toggle()
                ScholiaHaptics.light()
            } label: {
                HStack {
                    Text("Structured Study Guide & Mastery Outline")
                        .font(ScholiaTheme.editorialHeading(16))
                        .foregroundColor(ScholiaTheme.ivory)
                    Spacer()
                    Text("\(mastery)% Progress")
                        .font(ScholiaTheme.monoFont(11, weight: .semibold))
                        .foregroundColor(ScholiaTheme.champagne)
                    Image(systemName: showMasteryOutline ? "chevron.up" : "chevron.down")
                        .font(.system(size: 12))
                        .foregroundColor(ScholiaTheme.muted)
                }
            }
            .buttonStyle(.plain)

            if showMasteryOutline {
                ForEach(deck.studyGuide) { sec in
                    let doneSubs = sec.subtopics.filter { progress.completedSubtopicIds.contains($0.id) }.count
                    let totalSubs = max(1, sec.subtopics.count)
                    let secPct = Int((Double(doneSubs) / Double(totalSubs) * 100.0).rounded())

                    VStack(alignment: .leading, spacing: 8) {
                        HStack {
                            Image(systemName: "chevron.down")
                                .font(.system(size: 10))
                                .foregroundColor(ScholiaTheme.champagne)
                            Text(sec.title)
                                .font(ScholiaTheme.bodyFont(13, weight: .semibold))
                                .foregroundColor(ScholiaTheme.ivory)
                            Spacer()
                            Text("\(secPct)%")
                                .font(ScholiaTheme.monoFont(10))
                                .foregroundColor(ScholiaTheme.muted)
                        }

                        ForEach(sec.subtopics) { sub in
                            let isDone = progress.completedSubtopicIds.contains(sub.id)
                            Button {
                                store.toggleSubtopic(sub.id)
                            } label: {
                                HStack(spacing: 8) {
                                    Image(systemName: isDone ? "checkmark.square.fill" : "square")
                                        .foregroundColor(isDone ? ScholiaTheme.emerald : ScholiaTheme.muted)
                                    Text(sub.title)
                                        .font(ScholiaTheme.bodyFont(12))
                                        .foregroundColor(ScholiaTheme.secondary)
                                    Spacer()
                                    ScholiaPill(text: sub.tag, tint: isDone ? ScholiaTheme.emerald : ScholiaTheme.champagne)
                                }
                                .padding(.leading, 16)
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .padding(10)
                    .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
                }
            }
        }
        .scholiaCard()
    }

    private var emptyFilterCard: some View {
        VStack(spacing: 10) {
            Image(systemName: "checkmark.seal.fill")
                .font(.system(size: 28))
                .foregroundColor(ScholiaTheme.champagne)
            Text("No questions match '\(filterMode.rawValue)'")
                .font(ScholiaTheme.editorialHeading(17))
                .foregroundColor(ScholiaTheme.ivory)
            Button("Show All Questions") {
                filterMode = .all
            }
            .font(ScholiaTheme.monoFont(12, weight: .semibold))
            .foregroundColor(ScholiaTheme.champagne)
        }
        .frame(maxWidth: .infinity)
        .scholiaCard()
    }

    private func formatClock(_ totalSeconds: Int) -> String {
        let mins = totalSeconds / 60
        let secs = totalSeconds % 60
        return String(format: "%02d:%02d", mins, secs)
    }
}
