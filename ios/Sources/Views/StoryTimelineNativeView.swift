import SwiftUI

struct StoryTimelineNativeView: View {
    @EnvironmentObject var store: ScholiaStore
    @State private var selectedChapterIndex: Int = 0
    @State private var selectedVocab: StoryVocabItem? = nil
    @State private var vocabMaskEnabled: Bool = false
    @State private var checkpointSelection: [String: Int] = [:]
    @State private var showRemixSheet: Bool = false
    @State private var selectedStyle: String = "analogy"
    @State private var customTheme: String = ""

    private let presetThemes = [
        "Studio Ghibli Alchemy Atelier",
        "Sherlock Holmes Forensic Deduction",
        "Deep-Sea Research Submersible",
        "Cyberpunk Neural Grid Architecture",
        "Renaissance Florentine Guild"
    ]

    var body: some View {
        let deck = store.activeDeck
        let timeline = deck.storyTimeline ?? Self.buildFallbackTimeline(for: deck)
        let safeIndex = min(max(0, selectedChapterIndex), max(0, timeline.chapters.count - 1))
        let chapter = timeline.chapters.isEmpty ? nil : timeline.chapters[safeIndex]

        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                storyHeroHeader(timeline: timeline)
                chapterTimelineRail(timeline: timeline, activeIndex: safeIndex)

                if let chapter {
                    activeChapterNarrativeCard(chapter: chapter)
                    vocabularyDecoderSpotlightCard(chapter: chapter)
                    chapterCheckpointCard(chapter: chapter)
                }

                synthesisMoralFooter(timeline: timeline)
            }
            .padding(.horizontal, 16)
            .padding(.top, 12)
            .padding(.bottom, 32)
        }
        .background(ScholiaTheme.canvas)
        .sheet(isPresented: $showRemixSheet) {
            remixWorldSheet
        }
        .onChange(of: store.activeDeckId) { _ in
            selectedChapterIndex = 0
            selectedVocab = nil
        }
    }

    private func storyHeroHeader(timeline: StoryTimeline) -> some View {
        ZStack(alignment: .bottomLeading) {
            Image("StoryChronicle")
                .resizable()
                .aspectRatio(contentMode: .fill)
                .frame(height: 195)
                .clipped()
                .overlay(
                    LinearGradient(
                        colors: [
                            ScholiaTheme.canvas.opacity(0.25),
                            ScholiaTheme.canvas.opacity(0.84),
                            ScholiaTheme.canvas
                        ],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                )

            VStack(alignment: .leading, spacing: 8) {
                HStack(spacing: 8) {
                    ScholiaPill(text: "AI STORY TIMELINE", tint: ScholiaTheme.champagne, filled: true)
                    ScholiaPill(text: timeline.narrativeStyle.uppercased(), tint: ScholiaTheme.secondary)
                    Spacer()
                    Button {
                        showRemixSheet = true
                        ScholiaHaptics.light()
                    } label: {
                        HStack(spacing: 5) {
                            Image(systemName: "wand.and.stars")
                            Text(store.isWorkingAI ? "Remixing..." : "Remix World")
                        }
                        .font(ScholiaTheme.monoFont(11, weight: .semibold))
                        .foregroundColor(ScholiaTheme.champagne)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(ScholiaTheme.surfaceElevated, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                        .overlay(
                            RoundedRectangle(cornerRadius: 8, style: .continuous)
                                .stroke(ScholiaTheme.champagne.opacity(0.5), lineWidth: 1)
                        )
                    }
                }

                Text(timeline.storyTitle)
                    .font(ScholiaTheme.editorialDisplay(23))
                    .foregroundColor(ScholiaTheme.ivory)

                Text(timeline.logline)
                    .font(ScholiaTheme.bodyFont(13))
                    .foregroundColor(ScholiaTheme.secondary)
                    .lineLimit(2)
            }
            .padding(16)
        }
        .background(ScholiaTheme.surface)
        .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
        .overlay(
            RoundedRectangle(cornerRadius: 16, style: .continuous)
                .stroke(ScholiaTheme.hairlineStrong, lineWidth: 1)
        )
    }

    private func chapterTimelineRail(timeline: StoryTimeline, activeIndex: Int) -> some View {
        let completedIds = store.activeProgress.storyCompletedChapterIds

        return VStack(alignment: .leading, spacing: 10) {
            HStack {
                Text("CHRONOLOGICAL ACT RAIL")
                    .font(ScholiaTheme.monoFont(10, weight: .semibold))
                    .tracking(1.4)
                    .foregroundColor(ScholiaTheme.champagne)
                Spacer()
                Button {
                    vocabMaskEnabled.toggle()
                    ScholiaHaptics.light()
                } label: {
                    HStack(spacing: 4) {
                        Image(systemName: vocabMaskEnabled ? "eye.slash.fill" : "eye")
                        Text(vocabMaskEnabled ? "Vocab Masked" : "Mask Vocab")
                    }
                    .font(ScholiaTheme.monoFont(11, weight: .semibold))
                    .foregroundColor(vocabMaskEnabled ? ScholiaTheme.emerald : ScholiaTheme.secondary)
                }
            }

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 10) {
                    ForEach(Array(timeline.chapters.enumerated()), id: \.element.id) { idx, ch in
                        let isSelected = idx == activeIndex
                        let isDone = completedIds.contains(ch.id)

                        Button {
                            selectedChapterIndex = idx
                            selectedVocab = ch.keyVocab.first
                            ScholiaHaptics.light()
                        } label: {
                            HStack(spacing: 10) {
                                ZStack {
                                    Circle()
                                        .fill(isDone ? ScholiaTheme.emerald : (isSelected ? ScholiaTheme.champagne : ScholiaTheme.surfaceInset))
                                        .frame(width: 28, height: 28)
                                    if isDone {
                                        Image(systemName: "checkmark")
                                            .font(.system(size: 12, weight: .bold))
                                            .foregroundColor(ScholiaTheme.canvas)
                                    } else {
                                        Text("\(ch.chapterNumber)")
                                            .font(ScholiaTheme.monoFont(12, weight: .bold))
                                            .foregroundColor(isSelected ? ScholiaTheme.canvas : ScholiaTheme.ivory)
                                    }
                                }

                                VStack(alignment: .leading, spacing: 2) {
                                    Text(ch.eraOrPhase.uppercased())
                                        .font(ScholiaTheme.monoFont(9, weight: .semibold))
                                        .foregroundColor(isSelected ? ScholiaTheme.champagne : ScholiaTheme.muted)
                                    Text(ch.title)
                                        .font(ScholiaTheme.editorialHeading(14))
                                        .foregroundColor(ScholiaTheme.ivory)
                                        .lineLimit(1)
                                }
                            }
                            .padding(.horizontal, 12)
                            .padding(.vertical, 10)
                            .background(ScholiaTheme.surface, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 12, style: .continuous)
                                    .stroke(isSelected ? ScholiaTheme.champagne : ScholiaTheme.hairline, lineWidth: isSelected ? 1.5 : 1)
                            )
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }

    private func activeChapterNarrativeCard(chapter: StoryChapter) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                ScholiaPill(text: "ACT 0\(chapter.chapterNumber) · \(chapter.eraOrPhase)", tint: ScholiaTheme.champagne)
                Spacer()
                Text(chapter.visualMotif)
                    .font(ScholiaTheme.monoFont(10))
                    .foregroundColor(ScholiaTheme.muted)
            }

            Text(chapter.title)
                .font(ScholiaTheme.editorialTitle(21))
                .foregroundColor(ScholiaTheme.ivory)

            HStack(spacing: 6) {
                Image(systemName: "mappin.and.ellipse")
                    .font(.system(size: 12))
                    .foregroundColor(ScholiaTheme.champagne)
                Text(chapter.setting)
                    .font(ScholiaTheme.monoFont(11))
                    .foregroundColor(ScholiaTheme.secondary)
            }

            // Narrative text with highlighted vocabulary terms
            highlightedNarrativeText(chapter: chapter)
                .lineSpacing(5)
                .padding(14)
                .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                        .stroke(ScholiaTheme.hairline, lineWidth: 1)
                )

            // Interactive Vocabulary Chips
            VStack(alignment: .leading, spacing: 8) {
                Text("TAP VOCABULARY TERM TO DECODE")
                    .font(ScholiaTheme.monoFont(10, weight: .semibold))
                    .tracking(1.2)
                    .foregroundColor(ScholiaTheme.champagne)

                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(chapter.keyVocab) { vocab in
                            let active = (selectedVocab ?? chapter.keyVocab.first)?.term == vocab.term
                            Button {
                                selectedVocab = vocab
                                ScholiaHaptics.light()
                            } label: {
                                HStack(spacing: 6) {
                                    Image(systemName: "sparkle")
                                        .font(.system(size: 10))
                                    Text(vocabMaskEnabled && !active ? "[ •••••• ]" : vocab.term)
                                        .font(ScholiaTheme.monoFont(12, weight: .semibold))
                                }
                                .foregroundColor(active ? ScholiaTheme.canvas : ScholiaTheme.champagne)
                                .padding(.horizontal, 12)
                                .padding(.vertical, 8)
                                .background(
                                    RoundedRectangle(cornerRadius: 9, style: .continuous)
                                        .fill(active ? ScholiaTheme.champagne : ScholiaTheme.champagne.opacity(0.12))
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: 9, style: .continuous)
                                        .stroke(ScholiaTheme.champagne.opacity(active ? 1.0 : 0.35), lineWidth: 1)
                                )
                            }
                            .buttonStyle(.plain)
                        }
                    }
                }
            }

            // Academic Bridge Box
            VStack(alignment: .leading, spacing: 6) {
                Text("DIRECT ACADEMIC MECHANISM")
                    .font(ScholiaTheme.monoFont(10, weight: .semibold))
                    .tracking(1.2)
                    .foregroundColor(ScholiaTheme.emerald)
                Text(chapter.academicConnection)
                    .font(ScholiaTheme.bodyFont(13))
                    .foregroundColor(ScholiaTheme.ivory)
            }
            .padding(12)
            .background(ScholiaTheme.emerald.opacity(0.08), in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .stroke(ScholiaTheme.emerald.opacity(0.3), lineWidth: 1)
            )
        }
        .scholiaCard()
    }

    private func highlightedNarrativeText(chapter: StoryChapter) -> Text {
        let raw = chapter.narrative
        if vocabMaskEnabled {
            var masked = raw
            for v in chapter.keyVocab {
                masked = masked.replacingOccurrences(of: v.term, with: "[\(String(repeating: "•", count: max(4, v.term.count)))]", options: .caseInsensitive)
            }
            return Text(masked)
                .font(ScholiaTheme.bodyFont(15))
                .foregroundColor(ScholiaTheme.ivory)
        }
        return Text(raw)
            .font(ScholiaTheme.bodyFont(15))
            .foregroundColor(ScholiaTheme.ivory)
    }

    private func vocabularyDecoderSpotlightCard(chapter: StoryChapter) -> some View {
        let activeVocab = selectedVocab ?? chapter.keyVocab.first

        return Group {
            if let v = activeVocab {
                VStack(alignment: .leading, spacing: 12) {
                    HStack {
                        ScholiaPill(text: "DUAL-CODED VOCABULARY DECODER", tint: ScholiaTheme.champagne)
                        Spacer()
                        Image(systemName: "book.and.wrench.fill")
                            .foregroundColor(ScholiaTheme.champagne)
                    }

                    Text(v.term)
                        .font(ScholiaTheme.editorialTitle(20))
                        .foregroundColor(ScholiaTheme.champagne)

                    VStack(alignment: .leading, spacing: 10) {
                        VStack(alignment: .leading, spacing: 4) {
                            Text("ROLE IN THE STORY")
                                .font(ScholiaTheme.monoFont(10, weight: .semibold))
                                .foregroundColor(ScholiaTheme.muted)
                            Text(v.storyContext)
                                .font(ScholiaTheme.bodyFont(13))
                                .foregroundColor(ScholiaTheme.ivory)
                        }
                        .padding(10)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 9, style: .continuous))

                        VStack(alignment: .leading, spacing: 4) {
                            Text("EXACT ACADEMIC DEFINITION")
                                .font(ScholiaTheme.monoFont(10, weight: .semibold))
                                .foregroundColor(ScholiaTheme.emerald)
                            Text(v.academicDefinition)
                                .font(ScholiaTheme.bodyFont(13, weight: .medium))
                                .foregroundColor(ScholiaTheme.ivory)
                        }
                        .padding(10)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(ScholiaTheme.emerald.opacity(0.08), in: RoundedRectangle(cornerRadius: 9, style: .continuous))

                        VStack(alignment: .leading, spacing: 4) {
                            Text("EXAM SIGNIFICANCE")
                                .font(ScholiaTheme.monoFont(10, weight: .semibold))
                                .foregroundColor(ScholiaTheme.champagne)
                            Text(v.significance)
                                .font(ScholiaTheme.bodyFont(12))
                                .foregroundColor(ScholiaTheme.secondary)
                        }
                    }
                }
                .scholiaCard()
            }
        }
    }

    private func chapterCheckpointCard(chapter: StoryChapter) -> some View {
        let chosen = checkpointSelection[chapter.id]
        let isCorrect = chosen == chapter.checkpoint.correctIndex

        return VStack(alignment: .leading, spacing: 12) {
            HStack {
                ScholiaPill(text: "ACT 0\(chapter.chapterNumber) CHECKPOINT", tint: ScholiaTheme.champagne)
                Spacer()
                if chosen != nil {
                    ScholiaPill(
                        text: isCorrect ? "VERIFIED" : "REVIEW",
                        tint: isCorrect ? ScholiaTheme.emerald : ScholiaTheme.coral,
                        filled: true
                    )
                }
            }

            Text(chapter.checkpoint.question)
                .font(ScholiaTheme.editorialHeading(16))
                .foregroundColor(ScholiaTheme.ivory)

            ForEach(Array(chapter.checkpoint.options.enumerated()), id: \.offset) { idx, opt in
                let isPicked = chosen == idx
                let isRightOption = idx == chapter.checkpoint.correctIndex
                let borderColor: Color = {
                    guard chosen != nil else { return ScholiaTheme.hairline }
                    if isRightOption { return ScholiaTheme.emerald }
                    if isPicked { return ScholiaTheme.coral }
                    return ScholiaTheme.hairline
                }()

                Button {
                    checkpointSelection[chapter.id] = idx
                    if idx == chapter.checkpoint.correctIndex {
                        store.markStoryChapterCompleted(chapter.id)
                    } else {
                        ScholiaHaptics.error()
                    }
                } label: {
                    HStack(spacing: 10) {
                        Text(["A", "B", "C", "D"][idx % 4])
                            .font(ScholiaTheme.monoFont(12, weight: .bold))
                            .foregroundColor(isPicked ? ScholiaTheme.canvas : ScholiaTheme.champagne)
                            .frame(width: 26, height: 26)
                            .background(
                                Circle().fill(isPicked ? ScholiaTheme.champagne : ScholiaTheme.champagne.opacity(0.14))
                            )
                        Text(opt)
                            .font(ScholiaTheme.bodyFont(13))
                            .foregroundColor(ScholiaTheme.ivory)
                            .multilineTextAlignment(.leading)
                        Spacer()
                    }
                    .padding(11)
                    .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 10, style: .continuous)
                            .stroke(borderColor, lineWidth: chosen != nil && (isRightOption || isPicked) ? 1.5 : 1)
                    )
                }
                .buttonStyle(.plain)
            }

            if chosen != nil {
                Text(chapter.checkpoint.takeaway)
                    .font(ScholiaTheme.bodyFont(12))
                    .foregroundColor(ScholiaTheme.secondary)
                    .padding(10)
                    .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
            }
        }
        .scholiaCard()
    }

    private func synthesisMoralFooter(timeline: StoryTimeline) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("UNIFYING SYNTHESIS MORAL")
                .font(ScholiaTheme.monoFont(10, weight: .semibold))
                .tracking(1.3)
                .foregroundColor(ScholiaTheme.champagne)
            Text(timeline.synthesisMoral)
                .font(ScholiaTheme.bodyFont(13))
                .foregroundColor(ScholiaTheme.secondary)
        }
        .scholiaCard()
    }

    private var remixWorldSheet: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    SectionEyebrowHeader(
                        eyebrow: "AI Narrative Engine",
                        title: "Remix Story World",
                        subtitle: "Re-cast your academic vocabulary into a fresh metaphorical universe while preserving exact definitions."
                    )

                    VStack(alignment: .leading, spacing: 10) {
                        Text("NARRATIVE ARCHETYPE")
                            .font(ScholiaTheme.monoFont(10, weight: .semibold))
                            .foregroundColor(ScholiaTheme.champagne)

                        ForEach([
                            ("analogy", "Analogy World", "Casts abstract mechanisms as an architectural guild or living city."),
                            ("journey", "Micro-Odyssey", "Follows a traveler navigating directly through the biological or physical system."),
                            ("narrative", "Case Chronicle", "A high-stakes investigative mystery solved using your key vocabulary."),
                            ("historical", "Discovery Era", "Chronicles the pivotal breakthroughs that uncovered each concept.")
                        ], id: \.0) { key, label, desc in
                            let active = selectedStyle == key
                            Button {
                                selectedStyle = key
                                ScholiaHaptics.light()
                            } label: {
                                VStack(alignment: .leading, spacing: 4) {
                                    HStack {
                                        Text(label)
                                            .font(ScholiaTheme.editorialHeading(16))
                                            .foregroundColor(ScholiaTheme.ivory)
                                        Spacer()
                                        if active {
                                            ScholiaPill(text: "SELECTED", tint: ScholiaTheme.champagne, filled: true)
                                        }
                                    }
                                    Text(desc)
                                        .font(ScholiaTheme.bodyFont(12))
                                        .foregroundColor(ScholiaTheme.muted)
                                }
                                .scholiaCard(
                                    fill: ScholiaTheme.surface,
                                    border: active ? ScholiaTheme.champagne : ScholiaTheme.hairline
                                )
                            }
                            .buttonStyle(.plain)
                        }
                    }

                    VStack(alignment: .leading, spacing: 10) {
                        Text("CUSTOM WORLD THEME (OPTIONAL)")
                            .font(ScholiaTheme.monoFont(10, weight: .semibold))
                            .foregroundColor(ScholiaTheme.champagne)

                        TextField("e.g. Studio Ghibli Alchemy or Orbital Space Station", text: $customTheme)
                            .font(ScholiaTheme.bodyFont(14))
                            .foregroundColor(ScholiaTheme.ivory)
                            .padding(12)
                            .background(ScholiaTheme.surface, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                            .overlay(
                                RoundedRectangle(cornerRadius: 10, style: .continuous)
                                    .stroke(ScholiaTheme.hairline, lineWidth: 1)
                            )

                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 8) {
                                ForEach(presetThemes, id: \.self) { preset in
                                    Button {
                                        customTheme = preset
                                        ScholiaHaptics.light()
                                    } label: {
                                        Text(preset)
                                            .font(ScholiaTheme.monoFont(11))
                                            .foregroundColor(customTheme == preset ? ScholiaTheme.canvas : ScholiaTheme.secondary)
                                            .padding(.horizontal, 10)
                                            .padding(.vertical, 6)
                                            .background(
                                                RoundedRectangle(cornerRadius: 8, style: .continuous)
                                                    .fill(customTheme == preset ? ScholiaTheme.champagne : ScholiaTheme.surface)
                                            )
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                        }
                    }

                    Button {
                        Task {
                            await store.regenerateStoryTimeline(style: selectedStyle, customTheme: customTheme)
                            showRemixSheet = false
                        }
                    } label: {
                        HStack {
                            Spacer()
                            if store.isWorkingAI {
                                ProgressView().tint(ScholiaTheme.canvas)
                            }
                            Text(store.isWorkingAI ? "Synthesizing Story Chronicle..." : "Generate Remixed Story Timeline")
                                .font(ScholiaTheme.bodyFont(15, weight: .semibold))
                                .foregroundColor(ScholiaTheme.canvas)
                            Spacer()
                        }
                        .padding(.vertical, 14)
                        .background(ScholiaTheme.champagne, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
                    }
                    .disabled(store.isWorkingAI)
                }
                .padding(16)
            }
            .background(ScholiaTheme.canvas)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Close") { showRemixSheet = false }
                        .foregroundColor(ScholiaTheme.champagne)
                }
            }
        }
    }

    static func buildFallbackTimeline(for deck: StudyDeck) -> StoryTimeline {
        letchapters = deck.studyGuide.enumerated().map { idx, sec -> StoryChapter in
            let vocabs = sec.keyTerms.map { kt in
                StoryVocabItem(
                    term: kt.term,
                    storyContext: "Within Act \(idx + 1), \(kt.term) serves as the pivotal mechanism that unlocks the chamber of \(sec.title).",
                    academicDefinition: kt.definition,
                    significance: "High-yield anchor for \(sec.tag) exam synthesis."
                )
            }
            let firstTerm = vocabs.first?.term ?? sec.title
            let firstDef = vocabs.first?.academicDefinition ?? sec.summary
            return StoryChapter(
                id: "story-ch-\(sec.id)",
                chapterNumber: idx + 1,
                title: sec.title,
                eraOrPhase: "Act 0\(idx + 1) · \(sec.tag)",
                setting: "The Obsidian Atelier of \(deck.subject)",
                narrative: "In the chronicle of \(deck.title), our investigation enters the domain of \(sec.title). Here, \(firstTerm) governs the transformation of raw potential into structured order: \(sec.summary)",
                academicConnection: sec.summary,
                visualMotif: sec.tag,
                keyVocab: vocabs.isEmpty ? [StoryVocabItem(term: sec.title, storyContext: sec.summary, academicDefinition: sec.summary, significance: "Core unit pillar.")] : vocabs,
                checkpoint: StoryCheckpoint(
                    question: "How does \(firstTerm) function within \(sec.title)?",
                    options: [
                        firstDef,
                        "It halts all downstream metabolic or analytical throughput.",
                        "It bypasses primary conservation laws without energy input."
                    ],
                    correctIndex: 0,
                    takeaway: firstDef
                )
            )
        }
        return StoryTimeline(
            storyTitle: "The Chronicle of \(deck.title)",
            logline: "An interactive narrative weaving every core vocabulary term of \(deck.subject) into a sequential cause-and-effect odyssey.",
            narrativeStyle: "Analogy Chronicle",
            settingWorld: "The Atelier of \(deck.subject)",
            chapters: letchapters,
            synthesisMoral: deck.executiveSummary ?? deck.sourceTextSnippet
        )
    }
}
