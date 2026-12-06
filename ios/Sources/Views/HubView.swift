import SwiftUI

struct HubView: View {
    @EnvironmentObject var store: ScholiaStore

    private let columns = [
        GridItem(.flexible(), spacing: 12),
        GridItem(.flexible(), spacing: 12)
    ]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                editorialHeroCard
                dropOrScanCard
                recentDecksSection
                studyModesGridSection
                activeDeckSourcesSection
            }
            .padding(.horizontal, 16)
            .padding(.top, 12)
            .padding(.bottom, 32)
        }
        .background(ScholiaTheme.canvas)
    }

    private var editorialHeroCard: some View {
        let deck = store.activeDeck
        let mastery = store.masteryPercentage(for: deck)

        return ZStack(alignment: .bottomLeading) {
            Image("HeroAtelier")
                .resizable()
                .aspectRatio(contentMode: .fill)
                .frame(height: 215)
                .clipped()
                .overlay(
                    LinearGradient(
                        colors: [
                            ScholiaTheme.canvas.opacity(0.25),
                            ScholiaTheme.canvas.opacity(0.82),
                            ScholiaTheme.canvas
                        ],
                        startPoint: .top,
                        endPoint: .bottom
                    )
                )

            VStack(alignment: .leading, spacing: 10) {
                HStack(spacing: 8) {
                    ScholiaPill(text: deck.subject, tint: ScholiaTheme.champagne, filled: true)
                    ScholiaPill(text: "\(deck.estimatedMinutes) MIN UNIT", tint: ScholiaTheme.secondary)
                    Spacer()
                    MasteryRingView(percentage: mastery, size: 44, lineWidth: 3.5)
                }

                Text(deck.title)
                    .font(ScholiaTheme.editorialDisplay(25))
                    .foregroundColor(ScholiaTheme.ivory)
                    .lineLimit(2)

                if let summary = deck.executiveSummary, !summary.isEmpty {
                    Text(summary)
                        .font(ScholiaTheme.bodyFont(13))
                        .foregroundColor(ScholiaTheme.secondary)
                        .lineLimit(2)
                }

                HStack(spacing: 10) {
                    Button {
                        store.activeTab = .guide
                        ScholiaHaptics.light()
                    } label: {
                        HStack(spacing: 6) {
                            Image(systemName: "book.closed.fill")
                            Text("Open Study Guide")
                        }
                        .font(ScholiaTheme.bodyFont(13, weight: .semibold))
                        .foregroundColor(ScholiaTheme.canvas)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 9)
                        .background(ScholiaTheme.champagne, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
                    }

                    Button {
                        store.activeTab = .story
                        ScholiaHaptics.light()
                    } label: {
                        HStack(spacing: 6) {
                            Image(systemName: "sparkles.rectangle.stack")
                            Text("Story Chronicle")
                        }
                        .font(ScholiaTheme.bodyFont(13, weight: .medium))
                        .foregroundColor(ScholiaTheme.ivory)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 9)
                        .background(ScholiaTheme.surfaceElevated.opacity(0.9), in: RoundedRectangle(cornerRadius: 9, style: .continuous))
                        .overlay(
                            RoundedRectangle(cornerRadius: 9, style: .continuous)
                                .stroke(ScholiaTheme.hairlineStrong, lineWidth: 1)
                        )
                    }
                }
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

    private var dropOrScanCard: some View {
        Button {
            store.showUploadSheet = true
            ScholiaHaptics.medium()
        } label: {
            VStack(spacing: 12) {
                ZStack {
                    Circle()
                        .fill(ScholiaTheme.champagne.opacity(0.14))
                        .frame(width: 46, height: 46)
                    Image(systemName: "arrow.up.doc.on.clipboard")
                        .font(.system(size: 20, weight: .semibold))
                        .foregroundColor(ScholiaTheme.champagne)
                }

                VStack(spacing: 4) {
                    Text("Drop or Scan")
                        .font(ScholiaTheme.editorialTitle(20))
                        .foregroundColor(ScholiaTheme.ivory)
                    Text("PDF  ·  Word  ·  PPT  ·  Vision OCR Image  ·  Notes")
                        .font(ScholiaTheme.monoFont(11, weight: .medium))
                        .foregroundColor(ScholiaTheme.muted)
                }

                HStack(spacing: 8) {
                    Label("Import File", systemImage: "folder.badge.plus")
                        .font(ScholiaTheme.monoFont(11, weight: .semibold))
                        .foregroundColor(ScholiaTheme.champagne)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(ScholiaTheme.champagne.opacity(0.12), in: RoundedRectangle(cornerRadius: 8, style: .continuous))

                    Label("Scan Page OCR", systemImage: "camera.viewfinder")
                        .font(ScholiaTheme.monoFont(11, weight: .semibold))
                        .foregroundColor(ScholiaTheme.ivory)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 6)
                        .background(ScholiaTheme.surfaceElevated, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                }
            }
            .frame(maxWidth: .infinity)
            .padding(.vertical, 20)
            .padding(.horizontal, 16)
            .background(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .fill(ScholiaTheme.surface)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .strokeBorder(style: StrokeStyle(lineWidth: 1.2, dash: [6, 5]))
                    .foregroundColor(ScholiaTheme.champagne.opacity(0.55))
                    .padding(6)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(ScholiaTheme.hairline, lineWidth: 1)
            )
        }
        .buttonStyle(.plain)
    }

    private var recentDecksSection: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Recent Study Decks")
                    .font(ScholiaTheme.editorialHeading(18))
                    .foregroundColor(ScholiaTheme.ivory)
                Spacer()
                Text("\(store.decks.count) DECKS")
                    .font(ScholiaTheme.monoFont(11, weight: .semibold))
                    .foregroundColor(ScholiaTheme.muted)
            }

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 12) {
                    ForEach(store.decks) { deck in
                        deckPreviewCard(deck)
                    }
                }
            }
        }
    }

    private func deckPreviewCard(_ deck: StudyDeck) -> some View {
        let isSelected = deck.id == store.activeDeck.id
        let mastery = store.masteryPercentage(for: deck)
        let artName = ScholiaTheme.deckArtworkName(subject: deck.subject, title: deck.title)

        return Button {
            store.selectDeck(deck.id)
        } label: {
            VStack(alignment: .leading, spacing: 10) {
                ZStack(alignment: .topTrailing) {
                    Image(artName)
                        .resizable()
                        .aspectRatio(contentMode: .fill)
                        .frame(width: 210, height: 92)
                        .clipped()
                        .overlay(
                            LinearGradient(
                                colors: [.clear, ScholiaTheme.surface.opacity(0.92)],
                                startPoint: .top,
                                endPoint: .bottom
                            )
                        )

                    ScholiaPill(
                        text: "\(mastery)%",
                        tint: mastery >= 75 ? ScholiaTheme.emerald : ScholiaTheme.champagne,
                        filled: isSelected
                    )
                    .padding(8)
                }

                VStack(alignment: .leading, spacing: 5) {
                    Text(deck.subject.uppercased())
                        .font(ScholiaTheme.monoFont(10, weight: .semibold))
                        .tracking(1.2)
                        .foregroundColor(ScholiaTheme.champagne)

                    Text(deck.title)
                        .font(ScholiaTheme.editorialHeading(15))
                        .foregroundColor(ScholiaTheme.ivory)
                        .lineLimit(2)
                        .multilineTextAlignment(.leading)

                    HStack(spacing: 8) {
                        Text("\(deck.mcqQuestions.count) Qs")
                        Text("·")
                        Text("\(deck.flashcards.count) Cards")
                        Text("·")
                        Text("\(deck.studyGuide.count) Sec")
                    }
                    .font(ScholiaTheme.monoFont(10))
                    .foregroundColor(ScholiaTheme.muted)
                }
                .padding(.horizontal, 12)
                .padding(.bottom, 12)
            }
            .frame(width: 210)
            .background(ScholiaTheme.surface)
            .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .stroke(isSelected ? ScholiaTheme.champagne : ScholiaTheme.hairline, lineWidth: isSelected ? 1.5 : 1)
            )
        }
        .buttonStyle(.plain)
    }

    private var studyModesGridSection: some View {
        let deck = store.activeDeck
        return VStack(alignment: .leading, spacing: 12) {
            Text("Study & Practice Studio")
                .font(ScholiaTheme.editorialHeading(18))
                .foregroundColor(ScholiaTheme.ivory)

            LazyVGrid(columns: columns, spacing: 12) {
                modeTile(
                    title: "Study Guide",
                    subtitle: "\(deck.studyGuide.count) structured sections · Cornell · Map",
                    icon: "book.closed",
                    badge: "GUIDE",
                    tab: .guide
                )
                modeTile(
                    title: "Story Chronicle",
                    subtitle: "Interactive vocabulary timeline & checkpoints",
                    icon: "sparkles.rectangle.stack",
                    badge: "STORY",
                    tab: .story
                )
                modeTile(
                    title: "Line & Paper Match",
                    subtitle: "Bezier connector board + exam worksheet",
                    icon: "point.topleft.down.curvedto.point.bottomright.up",
                    badge: "\(deck.matchRounds.count) ROUNDS",
                    tab: .match
                )
                modeTile(
                    title: "MCQ Practice Exam",
                    subtitle: "Timed simulation & confidence calibration",
                    icon: "checkmark.seal",
                    badge: "\(deck.mcqQuestions.count) ITEMS",
                    tab: .exam
                )
                modeTile(
                    title: "3D Flashcards",
                    subtitle: "Spaced recall + write-in keyword evaluator",
                    icon: "rectangle.on.rectangle.angled",
                    badge: "\(deck.flashcards.count) CARDS",
                    tab: .flashcards
                )
                modeTile(
                    title: "Doc Analysis",
                    subtitle: "Salience bars, reference matrix & traps",
                    icon: "chart.bar.doc.horizontal",
                    badge: "DEEP AI",
                    tab: .analysis
                )
                modeTile(
                    title: "6-Game Study Lab",
                    subtitle: "Feynman AI grader, Sequence, Sorter, Blitz",
                    icon: "cpu",
                    badge: "6 GAMES",
                    tab: .games
                )
                Button {
                    store.showTutorSheet = true
                    ScholiaHaptics.light()
                } label: {
                    VStack(alignment: .leading, spacing: 10) {
                        HStack {
                            Image(systemName: "bubble.left.and.sparkles.fill")
                                .font(.system(size: 18, weight: .semibold))
                                .foregroundColor(ScholiaTheme.emerald)
                            Spacer()
                            ScholiaPill(text: "LIVE AI", tint: ScholiaTheme.emerald)
                        }
                        Text("Socratic Tutor")
                            .font(ScholiaTheme.editorialHeading(16))
                            .foregroundColor(ScholiaTheme.ivory)
                        Text("Ask targeted questions grounded in your deck")
                            .font(ScholiaTheme.bodyFont(12))
                            .foregroundColor(ScholiaTheme.muted)
                            .lineLimit(2)
                            .multilineTextAlignment(.leading)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .scholiaCard(fill: ScholiaTheme.surface, border: ScholiaTheme.hairline, cornerRadius: 14, padding: 14)
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func modeTile(title: String, subtitle: String, icon: String, badge: String, tab: StudyTab) -> some View {
        Button {
            store.activeTab = tab
            ScholiaHaptics.light()
        } label: {
            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Image(systemName: icon)
                        .font(.system(size: 18, weight: .semibold))
                        .foregroundColor(ScholiaTheme.champagne)
                    Spacer()
                    ScholiaPill(text: badge, tint: ScholiaTheme.champagne)
                }
                Text(title)
                    .font(ScholiaTheme.editorialHeading(16))
                    .foregroundColor(ScholiaTheme.ivory)
                Text(subtitle)
                    .font(ScholiaTheme.bodyFont(12))
                    .foregroundColor(ScholiaTheme.muted)
                    .lineLimit(2)
                    .multilineTextAlignment(.leading)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .scholiaCard(fill: ScholiaTheme.surface, border: ScholiaTheme.hairline, cornerRadius: 14, padding: 14)
        }
        .buttonStyle(.plain)
    }

    private var activeDeckSourcesSection: some View {
        let deck = store.activeDeck
        return VStack(alignment: .leading, spacing: 10) {
            HStack {
                Image("MasteryCrest")
                    .resizable()
                    .aspectRatio(contentMode: .fill)
                    .frame(width: 36, height: 36)
                    .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))
                VStack(alignment: .leading, spacing: 2) {
                    Text("Attached Source Documents")
                        .font(ScholiaTheme.editorialHeading(16))
                        .foregroundColor(ScholiaTheme.ivory)
                    Text(deck.providerUsed ?? "Curated Study Suite")
                        .font(ScholiaTheme.monoFont(11))
                        .foregroundColor(ScholiaTheme.muted)
                }
                Spacer()
            }

            ForEach(deck.sources) { src in
                HStack(spacing: 10) {
                    Image(systemName: src.kind == "pdf" ? "doc.richtext.fill" : (src.kind == "image" ? "camera.macro" : "doc.text.fill"))
                        .foregroundColor(ScholiaTheme.champagne)
                    VStack(alignment: .leading, spacing: 2) {
                        Text(src.name)
                            .font(ScholiaTheme.bodyFont(13, weight: .medium))
                            .foregroundColor(ScholiaTheme.ivory)
                        Text("\(src.kind.uppercased()) · \(src.detail ?? "\(max(1, src.sizeBytes / 1024)) KB")")
                            .font(ScholiaTheme.monoFont(10))
                            .foregroundColor(ScholiaTheme.muted)
                    }
                    Spacer()
                    ScholiaPill(text: "INDEXED", tint: ScholiaTheme.emerald)
                }
                .padding(10)
                .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .stroke(ScholiaTheme.hairline, lineWidth: 1)
                )
            }
        }
        .scholiaCard()
    }
}
