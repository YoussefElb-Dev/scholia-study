import SwiftUI

enum StudyGuideDisplayMode: String, CaseIterable, Identifiable {
    case structured = "Structured"
    case cornell = "Cornell Notes"
    case conceptMap = "Concept Map"

    var id: String { rawValue }
}

struct StudyGuideNativeView: View {
    @EnvironmentObject var store: ScholiaStore
    @State private var displayMode: StudyGuideDisplayMode = .structured
    @State private var recallBlurEnabled: Bool = false
    @State private var revealedBlurIds: Set<String> = []
    @State private var collapsedSectionIds: Set<String> = []
    @State private var selectedConceptSection: StudySection? = nil
    @State private var cornellDraft: String = ""

    var body: some View {
        let deck = store.activeDeck
        let progress = store.activeProgress

        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                headerControls(deck: deck, progress: progress)
                executiveSynthesisCard(deck: deck)

                switch displayMode {
                case .structured:
                    structuredSectionsList(deck: deck, progress: progress)
                case .cornell:
                    cornellNotesLayout(deck: deck, progress: progress)
                case .conceptMap:
                    conceptMapLayout(deck: deck, progress: progress)
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 12)
            .padding(.bottom, 32)
        }
        .background(ScholiaTheme.canvas)
        .onAppear {
            cornellDraft = store.activeProgress.cornellSummaryNotes
        }
        .onChange(of: store.activeDeckId) { _ in
            cornellDraft = store.activeProgress.cornellSummaryNotes
            revealedBlurIds.removeAll()
        }
    }

    private func headerControls(deck: StudyDeck, progress: DeckProgress) -> some View {
        let allSubtopics = deck.studyGuide.flatMap { $0.subtopics }
        let doneCount = allSubtopics.filter { progress.completedSubtopicIds.contains($0.id) }.count

        return VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .top) {
                SectionEyebrowHeader(
                    eyebrow: "01 / Synthesized Study Guide",
                    title: deck.title,
                    subtitle: "\(doneCount) of \(allSubtopics.count) subtopics mastered · Tap checkmarks to track mastery"
                )
                Spacer()
                MasteryRingView(percentage: store.masteryPercentage(for: deck), size: 46)
            }

            HStack(spacing: 8) {
                ForEach(StudyGuideDisplayMode.allCases) { mode in
                    let active = displayMode == mode
                    Button {
                        displayMode = mode
                        ScholiaHaptics.light()
                    } label: {
                        Text(mode.rawValue)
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

                Spacer()

                Button {
                    recallBlurEnabled.toggle()
                    revealedBlurIds.removeAll()
                    ScholiaHaptics.light()
                } label: {
                    HStack(spacing: 5) {
                        Image(systemName: recallBlurEnabled ? "eye.slash.fill" : "eye")
                        Text(recallBlurEnabled ? "Blur On" : "Recall Blur")
                    }
                    .font(ScholiaTheme.monoFont(11, weight: .semibold))
                    .foregroundColor(recallBlurEnabled ? ScholiaTheme.emerald : ScholiaTheme.champagne)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 8)
                    .background(
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .fill(recallBlurEnabled ? ScholiaTheme.emerald.opacity(0.14) : ScholiaTheme.surface)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .stroke(recallBlurEnabled ? ScholiaTheme.emerald : ScholiaTheme.hairline, lineWidth: 1)
                    )
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func executiveSynthesisCard(deck: StudyDeck) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                ScholiaPill(text: "EXECUTIVE SYNTHESIS", tint: ScholiaTheme.champagne)
                Spacer()
                Text("\(deck.estimatedMinutes) MIN READ")
                    .font(ScholiaTheme.monoFont(11))
                    .foregroundColor(ScholiaTheme.muted)
            }

            Text(deck.executiveSummary ?? deck.sourceTextSnippet)
                .font(ScholiaTheme.bodyFont(14))
                .foregroundColor(ScholiaTheme.ivory)
                .lineSpacing(4)

            if let takeaways = deck.keyTakeaways, !takeaways.isEmpty {
                Divider().background(ScholiaTheme.hairline)
                Text("CORE TAKEAWAYS")
                    .font(ScholiaTheme.monoFont(10, weight: .semibold))
                    .tracking(1.3)
                    .foregroundColor(ScholiaTheme.champagne)

                ForEach(Array(takeaways.enumerated()), id: \.offset) { idx, item in
                    HStack(alignment: .top, spacing: 10) {
                        Text(String(format: "%02d", idx + 1))
                            .font(ScholiaTheme.monoFont(11, weight: .semibold))
                            .foregroundColor(ScholiaTheme.champagne)
                        recallText(item, blurId: "takeaway-\(idx)")
                            .font(ScholiaTheme.bodyFont(13))
                            .foregroundColor(ScholiaTheme.secondary)
                    }
                }
            }
        }
        .scholiaCard()
    }

    private func structuredSectionsList(deck: StudyDeck, progress: DeckProgress) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            ForEach(Array(deck.studyGuide.enumerated()), id: \.element.id) { index, section in
                let isCollapsed = collapsedSectionIds.contains(section.id)
                let sectionDone = section.subtopics.allSatisfy { progress.completedSubtopicIds.contains($0.id) } && !section.subtopics.isEmpty

                VStack(alignment: .leading, spacing: 14) {
                    Button {
                        if isCollapsed {
                            collapsedSectionIds.remove(section.id)
                        } else {
                            collapsedSectionIds.insert(section.id)
                        }
                        ScholiaHaptics.light()
                    } label: {
                        HStack(alignment: .center, spacing: 10) {
                            Text(String(format: "%02d", index + 1))
                                .font(ScholiaTheme.monoFont(12, weight: .bold))
                                .foregroundColor(ScholiaTheme.champagne)
                                .frame(width: 28, height: 28)
                                .background(ScholiaTheme.champagne.opacity(0.12), in: RoundedRectangle(cornerRadius: 7, style: .continuous))

                            VStack(alignment: .leading, spacing: 2) {
                                Text(section.title)
                                    .font(ScholiaTheme.editorialHeading(17))
                                    .foregroundColor(ScholiaTheme.ivory)
                                    .multilineTextAlignment(.leading)
                                Text(section.tag.uppercased())
                                    .font(ScholiaTheme.monoFont(10))
                                    .foregroundColor(ScholiaTheme.muted)
                            }

                            Spacer()

                            if sectionDone {
                                ScholiaPill(text: "MASTERED", tint: ScholiaTheme.emerald)
                            }

                            Image(systemName: isCollapsed ? "chevron.down" : "chevron.up")
                                .font(.system(size: 13, weight: .semibold))
                                .foregroundColor(ScholiaTheme.muted)
                        }
                    }
                    .buttonStyle(.plain)

                    if !isCollapsed {
                        recallText(section.summary, blurId: "sec-sum-\(section.id)")
                            .font(ScholiaTheme.bodyFont(14))
                            .foregroundColor(ScholiaTheme.secondary)
                            .lineSpacing(3)

                        if !section.bullets.isEmpty {
                            VStack(alignment: .leading, spacing: 8) {
                                ForEach(Array(section.bullets.enumerated()), id: \.offset) { bIdx, bullet in
                                    HStack(alignment: .top, spacing: 8) {
                                        Circle()
                                            .fill(ScholiaTheme.champagne)
                                            .frame(width: 5, height: 5)
                                            .padding(.top, 6)
                                        recallText(bullet, blurId: "sec-b-\(section.id)-\(bIdx)")
                                            .font(ScholiaTheme.bodyFont(13))
                                            .foregroundColor(ScholiaTheme.ivory)
                                    }
                                }
                            }
                            .padding(12)
                            .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                        }

                        if !section.keyTerms.isEmpty {
                            VStack(alignment: .leading, spacing: 8) {
                                Text("KEY TERMINOLOGY")
                                    .font(ScholiaTheme.monoFont(10, weight: .semibold))
                                    .tracking(1.2)
                                    .foregroundColor(ScholiaTheme.champagne)

                                ForEach(section.keyTerms) { kt in
                                    VStack(alignment: .leading, spacing: 4) {
                                        Text(kt.term)
                                            .font(ScholiaTheme.bodyFont(13, weight: .semibold))
                                            .foregroundColor(ScholiaTheme.champagne)
                                        recallText(kt.definition, blurId: "kt-\(section.id)-\(kt.term)")
                                            .font(ScholiaTheme.bodyFont(13))
                                            .foregroundColor(ScholiaTheme.secondary)
                                    }
                                    .frame(maxWidth: .infinity, alignment: .leading)
                                    .padding(10)
                                    .background(ScholiaTheme.surfaceElevated, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 9, style: .continuous)
                                            .stroke(ScholiaTheme.hairline, lineWidth: 1)
                                    )
                                }
                            }
                        }

                        if !section.subtopics.isEmpty {
                            VStack(alignment: .leading, spacing: 8) {
                                Text("MASTERY CHECKLIST")
                                    .font(ScholiaTheme.monoFont(10, weight: .semibold))
                                    .tracking(1.2)
                                    .foregroundColor(ScholiaTheme.muted)

                                ForEach(section.subtopics) { sub in
                                    let isDone = progress.completedSubtopicIds.contains(sub.id)
                                    Button {
                                        store.toggleSubtopic(sub.id)
                                    } label: {
                                        HStack(alignment: .top, spacing: 10) {
                                            Image(systemName: isDone ? "checkmark.circle.fill" : "circle")
                                                .font(.system(size: 18, weight: .semibold))
                                                .foregroundColor(isDone ? ScholiaTheme.emerald : ScholiaTheme.muted)
                                                .padding(.top, 2)

                                            VStack(alignment: .leading, spacing: 3) {
                                                HStack {
                                                    Text(sub.title)
                                                        .font(ScholiaTheme.bodyFont(14, weight: .semibold))
                                                        .foregroundColor(isDone ? ScholiaTheme.emerald : ScholiaTheme.ivory)
                                                    Spacer()
                                                    ScholiaPill(text: sub.tag, tint: isDone ? ScholiaTheme.emerald : ScholiaTheme.champagne)
                                                }
                                                recallText(sub.detail, blurId: "sub-\(sub.id)")
                                                    .font(ScholiaTheme.bodyFont(12))
                                                    .foregroundColor(ScholiaTheme.secondary)
                                                    .multilineTextAlignment(.leading)
                                            }
                                        }
                                        .padding(10)
                                        .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                                        .overlay(
                                            RoundedRectangle(cornerRadius: 10, style: .continuous)
                                                .stroke(isDone ? ScholiaTheme.emerald.opacity(0.45) : ScholiaTheme.hairline, lineWidth: 1)
                                        )
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                        }
                    }
                }
                .scholiaCard()
            }
        }
    }

    private func cornellNotesLayout(deck: StudyDeck, progress: DeckProgress) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 6) {
                ScholiaPill(text: "CORNELL NOTE-TAKING SYSTEM", tint: ScholiaTheme.champagne)
                Text("Left column isolates high-yield retrieval cues; right column synthesizes detailed notes and definitions.")
                    .font(ScholiaTheme.bodyFont(13))
                    .foregroundColor(ScholiaTheme.muted)
            }
            .scholiaCard()

            ForEach(deck.studyGuide) { section in
                HStack(alignment: .top, spacing: 12) {
                    // Cue Column (34%)
                    VStack(alignment: .leading, spacing: 8) {
                        Text("CUE / PROMPT")
                            .font(ScholiaTheme.monoFont(9, weight: .semibold))
                            .foregroundColor(ScholiaTheme.champagne)
                        Text(section.title)
                            .font(ScholiaTheme.editorialHeading(15))
                            .foregroundColor(ScholiaTheme.ivory)
                        ScholiaPill(text: section.tag, tint: ScholiaTheme.champagne)

                        ForEach(section.keyTerms) { kt in
                            Text("? What defines \(kt.term)?")
                                .font(ScholiaTheme.bodyFont(11, weight: .medium))
                                .foregroundColor(ScholiaTheme.secondary)
                                .padding(6)
                                .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 6, style: .continuous))
                        }
                    }
                    .frame(width: 112, alignment: .leading)

                    Rectangle()
                        .fill(ScholiaTheme.hairline)
                        .frame(width: 1)

                    // Notes Column (66%)
                    VStack(alignment: .leading, spacing: 8) {
                        Text("SYNTHESIS NOTES")
                            .font(ScholiaTheme.monoFont(9, weight: .semibold))
                            .foregroundColor(ScholiaTheme.muted)
                        recallText(section.summary, blurId: "cornell-sum-\(section.id)")
                            .font(ScholiaTheme.bodyFont(13))
                            .foregroundColor(ScholiaTheme.ivory)

                        ForEach(Array(section.bullets.enumerated()), id: \.offset) { idx, b in
                            HStack(alignment: .top, spacing: 6) {
                                Text("•")
                                    .foregroundColor(ScholiaTheme.champagne)
                                recallText(b, blurId: "cornell-b-\(section.id)-\(idx)")
                                    .font(ScholiaTheme.bodyFont(12))
                                    .foregroundColor(ScholiaTheme.secondary)
                            }
                        }

                        ForEach(section.keyTerms) { kt in
                            VStack(alignment: .leading, spacing: 2) {
                                Text(kt.term)
                                    .font(ScholiaTheme.monoFont(11, weight: .semibold))
                                    .foregroundColor(ScholiaTheme.champagne)
                                recallText(kt.definition, blurId: "cornell-kt-\(section.id)-\(kt.term)")
                                    .font(ScholiaTheme.bodyFont(12))
                                    .foregroundColor(ScholiaTheme.secondary)
                            }
                            .padding(8)
                            .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .scholiaCard()
            }

            // Bottom Cornell Synthesis Summary Box
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Text("CORNELL BOTTOM SUMMARY (YOUR SYNTHESIS)")
                        .font(ScholiaTheme.monoFont(10, weight: .semibold))
                        .tracking(1.2)
                        .foregroundColor(ScholiaTheme.champagne)
                    Spacer()
                    Button("Save Notes") {
                        store.saveCornellSummary(cornellDraft)
                        ScholiaHaptics.success()
                    }
                    .font(ScholiaTheme.monoFont(11, weight: .semibold))
                    .foregroundColor(ScholiaTheme.emerald)
                }

                TextEditor(text: $cornellDraft)
                    .font(ScholiaTheme.bodyFont(13))
                    .foregroundColor(ScholiaTheme.ivory)
                    .scrollContentBackground(.hidden)
                    .frame(minHeight: 96)
                    .padding(10)
                    .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .stroke(ScholiaTheme.hairline, lineWidth: 1)
                    )
                    .onChange(of: cornellDraft) { newVal in
                        store.saveCornellSummary(newVal)
                    }
            }
            .scholiaCard()
        }
    }

    private func conceptMapLayout(deck: StudyDeck, progress: DeckProgress) -> some View {
        let activeSection = selectedConceptSection ?? deck.studyGuide.first

        return VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 12) {
                HStack {
                    ScholiaPill(text: "INTERACTIVE CONCEPT TOPOLOGY", tint: ScholiaTheme.champagne)
                    Spacer()
                    Text("TAP NODE TO INSPECT")
                        .font(ScholiaTheme.monoFont(10))
                        .foregroundColor(ScholiaTheme.muted)
                }

                // Central Trunk Node
                HStack {
                    Spacer()
                    VStack(spacing: 4) {
                        Text(deck.subject.uppercased())
                            .font(ScholiaTheme.monoFont(10, weight: .semibold))
                            .foregroundColor(ScholiaTheme.canvas)
                        Text(deck.title)
                            .font(ScholiaTheme.editorialHeading(16))
                            .foregroundColor(ScholiaTheme.canvas)
                            .multilineTextAlignment(.center)
                    }
                    .padding(.horizontal, 18)
                    .padding(.vertical, 12)
                    .background(ScholiaTheme.champagne, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    Spacer()
                }

                // Branch Nodes
                ForEach(Array(deck.studyGuide.enumerated()), id: \.element.id) { idx, section in
                    let isSelected = activeSection?.id == section.id
                    VStack(alignment: .leading, spacing: 8) {
                        Button {
                            selectedConceptSection = section
                            ScholiaHaptics.light()
                        } label: {
                            HStack(spacing: 10) {
                                Text("0\(idx + 1)")
                                    .font(ScholiaTheme.monoFont(11, weight: .bold))
                                    .foregroundColor(isSelected ? ScholiaTheme.canvas : ScholiaTheme.champagne)
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 4)
                                    .background(
                                        RoundedRectangle(cornerRadius: 6, style: .continuous)
                                            .fill(isSelected ? ScholiaTheme.champagne : ScholiaTheme.champagne.opacity(0.15))
                                    )

                                Text(section.title)
                                    .font(ScholiaTheme.editorialHeading(15))
                                    .foregroundColor(ScholiaTheme.ivory)
                                Spacer()
                                ScholiaPill(text: section.tag, tint: ScholiaTheme.secondary)
                            }
                            .padding(12)
                            .background(ScholiaTheme.surfaceElevated, in: RoundedRectangle(cornerRadius: 11, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 11, style: .continuous)
                                    .stroke(isSelected ? ScholiaTheme.champagne : ScholiaTheme.hairline, lineWidth: isSelected ? 1.5 : 1)
                            )
                        }
                        .buttonStyle(.plain)

                        // Child leaf pills
                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 8) {
                                ForEach(section.keyTerms) { kt in
                                    HStack(spacing: 5) {
                                        Circle()
                                            .fill(ScholiaTheme.champagne)
                                            .frame(width: 6, height: 6)
                                        Text(kt.term)
                                            .font(ScholiaTheme.monoFont(11, weight: .medium))
                                            .foregroundColor(ScholiaTheme.ivory)
                                    }
                                    .padding(.horizontal, 10)
                                    .padding(.vertical, 6)
                                    .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                                    .overlay(
                                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                                            .stroke(ScholiaTheme.hairline, lineWidth: 1)
                                    )
                                }
                            }
                            .padding(.leading, 18)
                        }
                    }
                }
            }
            .scholiaCard()

            if let inspected = activeSection {
                VStack(alignment: .leading, spacing: 10) {
                    HStack {
                        ScholiaPill(text: "INSPECTED NODE", tint: ScholiaTheme.emerald)
                        Spacer()
                        Text(inspected.tag.uppercased())
                            .font(ScholiaTheme.monoFont(10))
                            .foregroundColor(ScholiaTheme.muted)
                    }
                    Text(inspected.title)
                        .font(ScholiaTheme.editorialTitle(19))
                        .foregroundColor(ScholiaTheme.ivory)
                    Text(inspected.summary)
                        .font(ScholiaTheme.bodyFont(13))
                        .foregroundColor(ScholiaTheme.secondary)

                    ForEach(inspected.keyTerms) { kt in
                        HStack(alignment: .top, spacing: 8) {
                            Text(kt.term + ":")
                                .font(ScholiaTheme.bodyFont(12, weight: .semibold))
                                .foregroundColor(ScholiaTheme.champagne)
                            Text(kt.definition)
                                .font(ScholiaTheme.bodyFont(12))
                                .foregroundColor(ScholiaTheme.ivory)
                        }
                    }
                }
                .scholiaCard()
            }
        }
    }

    @ViewBuilder
    private func recallText(_ text: String, blurId: String) -> some View {
        let isBlurred = recallBlurEnabled && !revealedBlurIds.contains(blurId)
        Text(text)
            .blur(radius: isBlurred ? 6 : 0)
            .overlay(alignment: .leading) {
                if isBlurred {
                    Text("TAP TO REVEAL")
                        .font(ScholiaTheme.monoFont(10, weight: .bold))
                        .foregroundColor(ScholiaTheme.champagne)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(ScholiaTheme.canvas.opacity(0.85), in: RoundedRectangle(cornerRadius: 6, style: .continuous))
                }
            }
            .contentShape(Rectangle())
            .onTapGesture {
                if recallBlurEnabled {
                    if revealedBlurIds.contains(blurId) {
                        revealedBlurIds.remove(blurId)
                    } else {
                        revealedBlurIds.insert(blurId)
                    }
                    ScholiaHaptics.light()
                }
            }
    }
}
