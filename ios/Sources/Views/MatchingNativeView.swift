import SwiftUI

enum MatchingExperienceMode: String, CaseIterable, Identifiable {
    case bezierDiagram = "Line-Matching Diagram"
    case examWorksheet = "Paper Letter Match"

    var id: String { rawValue }
}

struct MatchingNativeView: View {
    @EnvironmentObject var store: ScholiaStore
    @State private var mode: MatchingExperienceMode = .bezierDiagram
    @State private var activeRoundIndex: Int = 0

    // Visual Bezier Line-Match State
    @State private var shuffledDefinitions: [MatchPair] = []
    @State private var selectedTermId: String? = nil
    @State private var matchedTermToDefId: [String: String] = [:]
    @State private var wrongFlashPair: (String, String)? = nil
    @State private var draggingTermId: String? = nil
    @State private var dragCurrentPoint: CGPoint = .zero
    @State private var streakCount: Int = 0

    // Exam-Paper Letter-Match State
    @State private var paperSelections: [String: Int] = [:]
    @State private var paperActiveTermId: String? = nil
    @State private var paperGraded: Bool = false

    var body: some View {
        let deck = store.activeDeck
        let rounds = deck.matchRounds
        let safeRoundIdx = min(max(0, activeRoundIndex), max(0, rounds.count - 1))
        let activeRound = rounds.isEmpty ? nil : rounds[safeRoundIdx]

        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                headerAndModePicker(rounds: rounds, activeRoundIdx: safeRoundIdx)

                if let round = activeRound {
                    switch mode {
                    case .bezierDiagram:
                        bezierLineMatchingBoard(round: round)
                    case .examWorksheet:
                        paperLetterMatchWorksheet(round: round)
                    }
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 12)
            .padding(.bottom, 32)
        }
        .background(ScholiaTheme.canvas)
        .onAppear {
            setupRound()
        }
        .onChange(of: store.activeDeckId) { _ in
            activeRoundIndex = 0
            setupRound()
        }
        .onChange(of: activeRoundIndex) { _ in
            setupRound()
        }
    }

    private func setupRound() {
        let rounds = store.activeDeck.matchRounds
        let safeIdx = min(max(0, activeRoundIndex), max(0, rounds.count - 1))
        guard !rounds.isEmpty else {
            shuffledDefinitions = []
            return
        }
        let pairs = rounds[safeIdx].pairs
        shuffledDefinitions = pairs.shuffled()
        selectedTermId = nil
        matchedTermToDefId.removeAll()
        wrongFlashPair = nil
        streakCount = 0
        paperSelections.removeAll()
        paperActiveTermId = pairs.first?.id
        paperGraded = false
    }

    private func headerAndModePicker(rounds: [MatchRound], activeRoundIdx: Int) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .top) {
                SectionEyebrowHeader(
                    eyebrow: "03 / Word-to-Definition Matching",
                    title: mode.rawValue,
                    subtitle: mode == .bezierDiagram
                        ? "Drag or tap from a left concept port to its right definition to draw glowing Bezier connections."
                        : "Classic academic exam-paper worksheet: assign Column II letters [A–F] to each numbered Column I term."
                )
                Spacer()
                Button("Reset") {
                    setupRound()
                    ScholiaHaptics.light()
                }
                .font(ScholiaTheme.monoFont(11, weight: .semibold))
                .foregroundColor(ScholiaTheme.champagne)
                .padding(.horizontal, 10)
                .padding(.vertical, 7)
                .background(ScholiaTheme.surface, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 8, style: .continuous)
                        .stroke(ScholiaTheme.hairline, lineWidth: 1)
                )
            }

            // Mode Switcher
            HStack(spacing: 8) {
                ForEach(MatchingExperienceMode.allCases) { m in
                    let active = mode == m
                    Button {
                        mode = m
                        ScholiaHaptics.light()
                    } label: {
                        Text(m.rawValue)
                            .font(ScholiaTheme.monoFont(11, weight: .semibold))
                            .foregroundColor(active ? ScholiaTheme.canvas : ScholiaTheme.secondary)
                            .padding(.horizontal, 12)
                            .padding(.vertical, 8)
                            .background(
                                RoundedRectangle(cornerRadius: 8, style: .continuous)
                                    .fill(active ? ScholiaTheme.champagne : ScholiaTheme.surface)
                            )
                            .overlay(
                                RoundedRectangle(cornerRadius: 8, style: .continuous)
                                    .stroke(active ? ScholiaTheme.champagne : ScholiaTheme.hairline, lineWidth: 1)
                            )
                    }
                    .buttonStyle(.plain)
                }
            }

            // Round Selector
            if rounds.count > 1 {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(Array(rounds.enumerated()), id: \.element.id) { idx, r in
                            let active = idx == activeRoundIdx
                            Button {
                                activeRoundIndex = idx
                                ScholiaHaptics.light()
                            } label: {
                                Text("Round \(idx + 1): \(r.title)")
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
    }

    // MARK: - Mode 1: Interactive Bezier Line-Matching Diagram

    private func bezierLineMatchingBoard(round: MatchRound) -> some View {
        let terms = round.pairs
        let defs = shuffledDefinitions.isEmpty ? round.pairs : shuffledDefinitions
        let rowHeight: CGFloat = 86
        let rowSpacing: CGFloat = 12
        let totalRows = max(terms.count, defs.count)
        let boardHeight = CGFloat(totalRows) * rowHeight + CGFloat(max(0, totalRows - 1)) * rowSpacing

        return VStack(alignment: .leading, spacing: 14) {
            HStack {
                ScholiaPill(
                    text: "MATCHED: \(matchedTermToDefId.count)/\(terms.count)",
                    tint: matchedTermToDefId.count == terms.count ? ScholiaTheme.emerald : ScholiaTheme.champagne,
                    filled: matchedTermToDefId.count == terms.count
                )
                Spacer()
                Text("STREAK: \(streakCount)x")
                    .font(ScholiaTheme.monoFont(11, weight: .bold))
                    .monospacedDigit()
                    .foregroundColor(ScholiaTheme.emerald)
            }

            GeometryReader { geo in
                let totalW = geo.size.width
                let leftColW = totalW * 0.37
                let rightColW = totalW * 0.45
                let leftPortX = leftColW
                let rightPortX = totalW - rightColW

                ZStack(alignment: .topLeading) {
                    // Bezier Curve Canvas
                    Canvas { context, _ in
                        // Draw locked matched Bezier lines
                        for (termId, defId) in matchedTermToDefId {
                            if let tIdx = terms.firstIndex(where: { $0.id == termId }),
                               let dIdx = defs.firstIndex(where: { $0.id == defId }) {
                                let startY = rowCenterY(index: tIdx, rowHeight: rowHeight, spacing: rowSpacing)
                                let endY = rowCenterY(index: dIdx, rowHeight: rowHeight, spacing: rowSpacing)
                                let startPt = CGPoint(x: leftPortX, y: startY)
                                let endPt = CGPoint(x: rightPortX, y: endY)
                                let path = cubicBezierPath(from: startPt, to: endPt)

                                context.stroke(
                                    path,
                                    with: .color(ScholiaTheme.emerald.opacity(0.28)),
                                    style: StrokeStyle(lineWidth: 6, lineCap: .round)
                                )
                                context.stroke(
                                    path,
                                    with: .color(ScholiaTheme.emerald),
                                    style: StrokeStyle(lineWidth: 2.4, lineCap: .round)
                                )
                            }
                        }

                        // Draw wrong flash Bezier curve if active
                        if let (wTermId, wDefId) = wrongFlashPair,
                           let tIdx = terms.firstIndex(where: { $0.id == wTermId }),
                           let dIdx = defs.firstIndex(where: { $0.id == wDefId }) {
                            let startY = rowCenterY(index: tIdx, rowHeight: rowHeight, spacing: rowSpacing)
                            let endY = rowCenterY(index: dIdx, rowHeight: rowHeight, spacing: rowSpacing)
                            let path = cubicBezierPath(
                                from: CGPoint(x: leftPortX, y: startY),
                                to: CGPoint(x: rightPortX, y: endY)
                            )
                            context.stroke(
                                path,
                                with: .color(ScholiaTheme.coral),
                                style: StrokeStyle(lineWidth: 2.6, lineCap: .round, dash: [5, 4])
                            )
                        }

                        // Draw active live drag Bezier line
                        if let dragId = draggingTermId,
                           let tIdx = terms.firstIndex(where: { $0.id == dragId }) {
                            let startY = rowCenterY(index: tIdx, rowHeight: rowHeight, spacing: rowSpacing)
                            let path = cubicBezierPath(
                                from: CGPoint(x: leftPortX, y: startY),
                                to: dragCurrentPoint
                            )
                            context.stroke(
                                path,
                                with: .color(ScholiaTheme.champagne.opacity(0.35)),
                                style: StrokeStyle(lineWidth: 6, lineCap: .round)
                            )
                            context.stroke(
                                path,
                                with: .color(ScholiaTheme.champagne),
                                style: StrokeStyle(lineWidth: 2.4, lineCap: .round)
                            )
                        }
                    }

                    // Left Column (Terms) & Right Column (Definitions)
                    HStack(alignment: .top, spacing: 0) {
                        // Left Column: Terms
                        VStack(spacing: rowSpacing) {
                            ForEach(Array(terms.enumerated()), id: \.element.id) { tIdx, pair in
                                let isMatched = matchedTermToDefId[pair.id] != nil
                                let isSelected = selectedTermId == pair.id || draggingTermId == pair.id
                                let isWrong = wrongFlashPair?.0 == pair.id

                                HStack(spacing: 6) {
                                    Text(pair.term)
                                        .font(ScholiaTheme.bodyFont(12, weight: .semibold))
                                        .foregroundColor(ScholiaTheme.ivory)
                                        .lineLimit(3)
                                        .multilineTextAlignment(.leading)
                                    Spacer(minLength: 2)
                                    Circle()
                                        .fill(isMatched ? ScholiaTheme.emerald : (isWrong ? ScholiaTheme.coral : (isSelected ? ScholiaTheme.champagne : ScholiaTheme.muted)))
                                        .frame(width: 9, height: 9)
                                }
                                .padding(.horizontal, 10)
                                .frame(width: leftColW, height: rowHeight)
                                .background(
                                    RoundedRectangle(cornerRadius: 11, style: .continuous)
                                        .fill(isSelected ? ScholiaTheme.surfaceElevated : ScholiaTheme.surfaceInset)
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: 11, style: .continuous)
                                        .stroke(
                                            isMatched ? ScholiaTheme.emerald : (isWrong ? ScholiaTheme.coral : (isSelected ? ScholiaTheme.champagne : ScholiaTheme.hairline)),
                                            lineWidth: (isMatched || isSelected || isWrong) ? 1.5 : 1
                                        )
                                )
                                .onTapGesture {
                                    guard !isMatched else { return }
                                    selectedTermId = (selectedTermId == pair.id) ? nil : pair.id
                                    ScholiaHaptics.light()
                                }
                                .gesture(
                                    DragGesture(minimumDistance: 4)
                                        .onChanged { val in
                                            guard !isMatched else { return }
                                            draggingTermId = pair.id
                                            selectedTermId = pair.id
                                            let originY = rowCenterY(index: tIdx, rowHeight: rowHeight, spacing: rowSpacing) - (rowHeight / 2.0)
                                            dragCurrentPoint = CGPoint(
                                                x: val.location.x,
                                                y: originY + val.location.y
                                            )
                                        }
                                        .onEnded { val in
                                            guard !isMatched else { return }
                                            let originY = rowCenterY(index: tIdx, rowHeight: rowHeight, spacing: rowSpacing) - (rowHeight / 2.0)
                                            let dropPt = CGPoint(x: val.location.x, y: originY + val.location.y)
                                            draggingTermId = nil
                                            if dropPt.x >= rightPortX - 24 {
                                                let targetIdx = Int((dropPt.y / (rowHeight + rowSpacing)).rounded(.down))
                                                if targetIdx >= 0 && targetIdx < defs.count {
                                                    attemptPair(termId: pair.id, defId: defs[targetIdx].id, round: round)
                                                }
                                            }
                                        }
                                )
                            }
                        }

                        Spacer(minLength: totalW - leftColW - rightColW)

                        // Right Column: Definitions
                        VStack(spacing: rowSpacing) {
                            ForEach(defs) { defPair in
                                let isMatched = matchedTermToDefId.values.contains(defPair.id)
                                let isWrong = wrongFlashPair?.1 == defPair.id

                                HStack(spacing: 6) {
                                    Circle()
                                        .fill(isMatched ? ScholiaTheme.emerald : (isWrong ? ScholiaTheme.coral : ScholiaTheme.champagne))
                                        .frame(width: 9, height: 9)
                                    Text(defPair.definition)
                                        .font(ScholiaTheme.bodyFont(11))
                                        .foregroundColor(ScholiaTheme.ivory)
                                        .lineLimit(4)
                                        .multilineTextAlignment(.leading)
                                    Spacer(minLength: 0)
                                }
                                .padding(.horizontal, 10)
                                .frame(width: rightColW, height: rowHeight)
                                .background(
                                    RoundedRectangle(cornerRadius: 11, style: .continuous)
                                        .fill(ScholiaTheme.surfaceInset)
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: 11, style: .continuous)
                                        .stroke(
                                            isMatched ? ScholiaTheme.emerald : (isWrong ? ScholiaTheme.coral : ScholiaTheme.hairline),
                                            lineWidth: (isMatched || isWrong) ? 1.5 : 1
                                        )
                                )
                                .onTapGesture {
                                    guard !isMatched, let termId = selectedTermId else { return }
                                    attemptPair(termId: termId, defId: defPair.id, round: round)
                                }
                            }
                        }
                    }
                }
            }
            .frame(height: boardHeight)
        }
        .scholiaCard()
    }

    private func rowCenterY(index: Int, rowHeight: CGFloat, spacing: CGFloat) -> CGFloat {
        CGFloat(index) * (rowHeight + spacing) + (rowHeight / 2.0)
    }

    private func cubicBezierPath(from start: CGPoint, to end: CGPoint) -> Path {
        var path = Path()
        path.move(to: start)
        let dx = (end.x - start.x) * 0.5
        path.addCurve(
            to: end,
            control1: CGPoint(x: start.x + dx, y: start.y),
            control2: CGPoint(x: end.x - dx, y: end.y)
        )
        return path
    }

    private func attemptPair(termId: String, defId: String, round: MatchRound) {
        if termId == defId {
            matchedTermToDefId[termId] = defId
            selectedTermId = nil
            wrongFlashPair = nil
            streakCount += 1
            ScholiaHaptics.success()
            if matchedTermToDefId.count == round.pairs.count {
                store.recordMatchScore(roundId: round.id, score: 100)
            }
        } else {
            wrongFlashPair = (termId, defId)
            streakCount = 0
            ScholiaHaptics.error()
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) {
                if wrongFlashPair?.0 == termId {
                    wrongFlashPair = nil
                }
            }
        }
    }

    // MARK: - Mode 2: Classic Exam-Paper Letter-Match Worksheet

    private func paperLetterMatchWorksheet(round: MatchRound) -> some View {
        let terms = round.pairs
        let defs = shuffledDefinitions.isEmpty ? round.pairs : shuffledDefinitions
        let letters = ["A", "B", "C", "D", "E", "F", "G", "H"]

        return VStack(alignment: .leading, spacing: 14) {
            HStack {
                ScholiaPill(text: "EXAM WORKSHEET", tint: ScholiaTheme.champagne)
                Spacer()
                Button("Reveal Answer Key") {
                    for t in terms {
                        if let dIdx = defs.firstIndex(where: { $0.id == t.id }) {
                            paperSelections[t.id] = dIdx
                        }
                    }
                    paperGraded = true
                    store.recordPaperMatchScore(100)
                    ScholiaHaptics.success()
                }
                .font(ScholiaTheme.monoFont(11, weight: .semibold))
                .foregroundColor(ScholiaTheme.emerald)
            }

            // Quick Letter Picker Bar for Active Term
            if let activeId = paperActiveTermId,
               let activeTerm = terms.first(where: { $0.id == activeId }) {
                VStack(alignment: .leading, spacing: 8) {
                    Text("ASSIGN LETTER FOR: \(activeTerm.term.uppercased())")
                        .font(ScholiaTheme.monoFont(10, weight: .semibold))
                        .foregroundColor(ScholiaTheme.champagne)

                    HStack(spacing: 8) {
                        ForEach(0..<defs.count, id: \.self) { dIdx in
                            let letter = letters[dIdx % letters.count]
                            let isPicked = paperSelections[activeId] == dIdx
                            Button {
                                paperSelections[activeId] = dIdx
                                paperGraded = false
                                // Advance to next unassigned term
                                if let nextUnassigned = terms.first(where: { paperSelections[$0.id] == nil }) {
                                    paperActiveTermId = nextUnassigned.id
                                }
                                ScholiaHaptics.light()
                            } label: {
                                Text(letter)
                                    .font(ScholiaTheme.monoFont(13, weight: .bold))
                                    .foregroundColor(isPicked ? ScholiaTheme.canvas : ScholiaTheme.ivory)
                                    .frame(width: 36, height: 34)
                                    .background(
                                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                                            .fill(isPicked ? ScholiaTheme.champagne : ScholiaTheme.surfaceInset)
                                    )
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                                            .stroke(ScholiaTheme.champagne.opacity(0.5), lineWidth: 1)
                                    )
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
                .padding(12)
                .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            }

            // Column I: Numbered Terms with Letter Blanks
            Text("COLUMN I — TERMS (TAP ROW TO ASSIGN LETTER)")
                .font(ScholiaTheme.monoFont(10, weight: .semibold))
                .tracking(1.2)
                .foregroundColor(ScholiaTheme.champagne)

            ForEach(Array(terms.enumerated()), id: \.element.id) { idx, termPair in
                let isRowActive = paperActiveTermId == termPair.id
                let assignedDefIdx = paperSelections[termPair.id]
                let assignedLetter = assignedDefIdx != nil ? letters[assignedDefIdx! % letters.count] : "_"
                let isCorrect: Bool = {
                    guard let dIdx = assignedDefIdx, dIdx < defs.count else { return false }
                    return defs[dIdx].id == termPair.id
                }()

                Button {
                    paperActiveTermId = termPair.id
                    ScholiaHaptics.light()
                } label: {
                    HStack(spacing: 10) {
                        Text("\(idx + 1).")
                            .font(ScholiaTheme.monoFont(12, weight: .bold))
                            .foregroundColor(ScholiaTheme.muted)
                            .frame(width: 22, alignment: .leading)

                        Text("[ \(assignedLetter) ]")
                            .font(ScholiaTheme.monoFont(13, weight: .bold))
                            .foregroundColor(
                                paperGraded
                                    ? (isCorrect ? ScholiaTheme.emerald : ScholiaTheme.coral)
                                    : ScholiaTheme.champagne
                            )
                            .padding(.horizontal, 8)
                            .padding(.vertical, 5)
                            .background(ScholiaTheme.canvas, in: RoundedRectangle(cornerRadius: 7, style: .continuous))

                        Text(termPair.term)
                            .font(ScholiaTheme.bodyFont(14, weight: .semibold))
                            .foregroundColor(ScholiaTheme.ivory)

                        Spacer()

                        if paperGraded {
                            Image(systemName: isCorrect ? "checkmark.circle.fill" : "xmark.circle.fill")
                                .foregroundColor(isCorrect ? ScholiaTheme.emerald : ScholiaTheme.coral)
                        }
                    }
                    .padding(11)
                    .background(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .fill(isRowActive ? ScholiaTheme.surfaceElevated : ScholiaTheme.surfaceInset)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .stroke(isRowActive ? ScholiaTheme.champagne : ScholiaTheme.hairline, lineWidth: isRowActive ? 1.5 : 1)
                    )
                }
                .buttonStyle(.plain)
            }

            Divider().background(ScholiaTheme.hairline)

            // Column II: Lettered Definition Bank
            Text("COLUMN II — LETTERED DEFINITION BANK")
                .font(ScholiaTheme.monoFont(10, weight: .semibold))
                .tracking(1.2)
                .foregroundColor(ScholiaTheme.champagne)

            ForEach(Array(defs.enumerated()), id: \.element.id) { dIdx, defPair in
                let letter = letters[dIdx % letters.count]
                Button {
                    if let activeId = paperActiveTermId {
                        paperSelections[activeId] = dIdx
                        paperGraded = false
                        ScholiaHaptics.light()
                    }
                } label: {
                    HStack(alignment: .top, spacing: 10) {
                        Text(letter)
                            .font(ScholiaTheme.monoFont(12, weight: .bold))
                            .foregroundColor(ScholiaTheme.canvas)
                            .frame(width: 24, height: 24)
                            .background(Circle().fill(ScholiaTheme.champagne))

                        Text(defPair.definition)
                            .font(ScholiaTheme.bodyFont(13))
                            .foregroundColor(ScholiaTheme.secondary)
                            .multilineTextAlignment(.leading)
                        Spacer()
                    }
                    .padding(10)
                    .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
                }
                .buttonStyle(.plain)
            }

            Button {
                paperGraded = true
                let correctCount = terms.filter { t in
                    if let dIdx = paperSelections[t.id], dIdx < defs.count {
                        return defs[dIdx].id == t.id
                    }
                    return false
                }.count
                let pct = Int((Double(correctCount) / Double(max(1, terms.count)) * 100.0).rounded())
                store.recordPaperMatchScore(pct)
                ScholiaHaptics.success()
            } label: {
                HStack {
                    Spacer()
                    Text("Grade Exam Worksheet")
                        .font(ScholiaTheme.bodyFont(14, weight: .semibold))
                        .foregroundColor(ScholiaTheme.canvas)
                    Spacer()
                }
                .padding(.vertical, 13)
                .background(ScholiaTheme.champagne, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
            }
        }
        .scholiaCard()
    }
}
