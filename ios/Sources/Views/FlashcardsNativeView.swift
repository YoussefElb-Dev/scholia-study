import SwiftUI

struct FlashcardsNativeView: View {
    @EnvironmentObject var store: ScholiaStore
    @State private var currentIndex: Int = 0
    @State private var isFlipped: Bool = false
    @State private var showHint: Bool = false
    @State private var unmasteredOnly: Bool = false
    @State private var writeInMode: Bool = false
    @State private var writeInDraft: String = ""
    @State private var writeInMatchScore: Int? = nil

    var body: some View {
        let deck = store.activeDeck
        let progress = store.activeProgress
        let cards = filteredCards(deck: deck, progress: progress)
        let safeIndex = min(max(0, currentIndex), max(0, cards.count - 1))
        let activeCard = cards.isEmpty ? nil : cards[safeIndex]

        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                topHeader(deck: deck, progress: progress)
                filterControlsBar(deck: deck)

                if let card = activeCard {
                    if writeInMode {
                        writeInRecallCard(card: card, index: safeIndex, total: cards.count)
                    } else {
                        flippable3DCard(card: card, index: safeIndex, total: cards.count)
                    }
                    spacedRepetitionButtons(card: card, total: cards.count)
                } else {
                    allMasteredCelebrationCard
                }
            }
            .padding(.horizontal, 16)
            .padding(.top, 12)
            .padding(.bottom, 32)
        }
        .background(ScholiaTheme.canvas)
        .onChange(of: store.activeDeckId) { _ in
            currentIndex = 0
            isFlipped = false
            writeInDraft = ""
            writeInMatchScore = nil
        }
    }

    private func filteredCards(deck: StudyDeck, progress: DeckProgress) -> [FlashcardItem] {
        if unmasteredOnly {
            return deck.flashcards.filter { progress.flashcardStatus[$0.id] != "mastered" }
        }
        return deck.flashcards
    }

    private func topHeader(deck: StudyDeck, progress: DeckProgress) -> some View {
        let masteredCount = deck.flashcards.filter { progress.flashcardStatus[$0.id] == "mastered" }.count

        return HStack(alignment: .top) {
            SectionEyebrowHeader(
                eyebrow: "04 / Active Recall Flashcards",
                title: deck.title,
                subtitle: "\(masteredCount) of \(deck.flashcards.count) cards mastered"
            )
            Spacer()
            Button {
                Task { await store.generateMoreFlashcards() }
            } label: {
                HStack(spacing: 5) {
                    if store.isWorkingAI {
                        ProgressView().tint(ScholiaTheme.champagne)
                    } else {
                        Image(systemName: "plus.circle.fill")
                    }
                    Text("+6 AI Cards")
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

    private func filterControlsBar(deck: StudyDeck) -> some View {
        HStack(spacing: 8) {
            Button {
                writeInMode = false
                ScholiaHaptics.light()
            } label: {
                Text("3D Flip Deck")
                    .font(ScholiaTheme.monoFont(11, weight: .semibold))
                    .foregroundColor(!writeInMode ? ScholiaTheme.canvas : ScholiaTheme.secondary)
                    .padding(.horizontal, 11)
                    .padding(.vertical, 7)
                    .background(
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .fill(!writeInMode ? ScholiaTheme.champagne : ScholiaTheme.surface)
                    )
            }
            .buttonStyle(.plain)

            Button {
                writeInMode = true
                ScholiaHaptics.light()
            } label: {
                Text("Write-In Recall")
                    .font(ScholiaTheme.monoFont(11, weight: .semibold))
                    .foregroundColor(writeInMode ? ScholiaTheme.canvas : ScholiaTheme.secondary)
                    .padding(.horizontal, 11)
                    .padding(.vertical, 7)
                    .background(
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .fill(writeInMode ? ScholiaTheme.champagne : ScholiaTheme.surface)
                    )
            }
            .buttonStyle(.plain)

            Spacer()

            Button {
                unmasteredOnly.toggle()
                currentIndex = 0
                ScholiaHaptics.light()
            } label: {
                Text(unmasteredOnly ? "Unmastered" : "All Cards")
                    .font(ScholiaTheme.monoFont(10, weight: .semibold))
                    .foregroundColor(unmasteredOnly ? ScholiaTheme.emerald : ScholiaTheme.muted)
                    .padding(.horizontal, 9)
                    .padding(.vertical, 7)
                    .background(ScholiaTheme.surface, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                    .overlay(
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .stroke(unmasteredOnly ? ScholiaTheme.emerald : ScholiaTheme.hairline, lineWidth: 1)
                    )
            }
            .buttonStyle(.plain)
        }
    }

    private func flippable3DCard(card: FlashcardItem, index: Int, total: Int) -> some View {
        ZStack {
            VStack(alignment: .leading, spacing: 18) {
                HStack {
                    ScholiaPill(text: card.topic, tint: ScholiaTheme.champagne)
                    Spacer()
                    Text("CARD \(String(format: "%02d", index + 1)) OF \(String(format: "%02d", total))")
                        .font(ScholiaTheme.monoFont(11, weight: .semibold))
                        .monospacedDigit()
                        .foregroundColor(ScholiaTheme.muted)
                }

                Spacer(minLength: 16)

                VStack(spacing: 12) {
                    Text(isFlipped ? "SYNTHESIZED DEFINITION" : "CONCEPT PROMPT")
                        .font(ScholiaTheme.monoFont(10, weight: .semibold))
                        .tracking(1.4)
                        .foregroundColor(isFlipped ? ScholiaTheme.emerald : ScholiaTheme.champagne)

                    Text(isFlipped ? card.back : card.front)
                        .font(isFlipped ? ScholiaTheme.bodyFont(16) : ScholiaTheme.editorialDisplay(23))
                        .foregroundColor(ScholiaTheme.ivory)
                        .multilineTextAlignment(.center)
                        .lineSpacing(4)
                }
                .frame(maxWidth: .infinity)

                Spacer(minLength: 16)

                HStack {
                    if let hint = card.hint, !hint.isEmpty, !isFlipped {
                        Button {
                            showHint.toggle()
                            ScholiaHaptics.light()
                        } label: {
                            Text(showHint ? "Hint: \(hint)" : "Show Hint")
                                .font(ScholiaTheme.monoFont(11))
                                .foregroundColor(ScholiaTheme.champagne)
                        }
                    }
                    Spacer()
                    Text("TAP CARD TO FLIP ↗")
                        .font(ScholiaTheme.monoFont(10, weight: .semibold))
                        .foregroundColor(ScholiaTheme.muted)
                }
            }
            .padding(22)
            .frame(minHeight: 280)
            .background(
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .fill(isFlipped ? ScholiaTheme.surfaceElevated : ScholiaTheme.surface)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 18, style: .continuous)
                    .stroke(isFlipped ? ScholiaTheme.emerald.opacity(0.6) : ScholiaTheme.champagne.opacity(0.45), lineWidth: 1.3)
            )
            .rotation3DEffect(
                .degrees(isFlipped ? 180 : 0),
                axis: (x: 0, y: 1, z: 0),
                perspective: 0.45
            )
            // Keep text un-mirrored when rotated 180 degrees
            .scaleEffect(x: isFlipped ? -1 : 1, y: 1)
        }
        .contentShape(Rectangle())
        .onTapGesture {
            withAnimation(.spring(response: 0.42, dampingFraction: 0.78)) {
                isFlipped.toggle()
                showHint = false
            }
            ScholiaHaptics.light()
        }
    }

    private func writeInRecallCard(card: FlashcardItem, index: Int, total: Int) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            HStack {
                ScholiaPill(text: "WRITE-IN RECALL", tint: ScholiaTheme.champagne)
                Spacer()
                Text("CARD \(index + 1)/\(total)")
                    .font(ScholiaTheme.monoFont(11))
                    .foregroundColor(ScholiaTheme.muted)
            }

            Text(card.front)
                .font(ScholiaTheme.editorialTitle(20))
                .foregroundColor(ScholiaTheme.ivory)

            TextField("Type your definition from memory...", text: $writeInDraft, axis: .vertical)
                .font(ScholiaTheme.bodyFont(14))
                .foregroundColor(ScholiaTheme.ivory)
                .lineLimit(3...6)
                .padding(12)
                .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .stroke(ScholiaTheme.hairline, lineWidth: 1)
                )

            Button {
                let targetWords = Set(card.back.lowercased().components(separatedBy: CharacterSet.alphanumerics.inverted).filter { $0.count > 4 })
                let userWords = Set(writeInDraft.lowercased().components(separatedBy: CharacterSet.alphanumerics.inverted).filter { $0.count > 4 })
                let overlap = targetWords.intersection(userWords).count
                let pct = targetWords.isEmpty ? 85 : min(100, Int((Double(overlap) / Double(max(1, targetWords.count)) * 100.0).rounded()) + 20)
                writeInMatchScore = pct
                ScholiaHaptics.success()
            } label: {
                Text("Evaluate Keyword Recall")
                    .font(ScholiaTheme.monoFont(12, weight: .semibold))
                    .foregroundColor(ScholiaTheme.canvas)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 10)
                    .background(ScholiaTheme.champagne, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
            }

            if let score = writeInMatchScore {
                VStack(alignment: .leading, spacing: 6) {
                    ScholiaPill(
                        text: "KEYWORD OVERLAP: \(score)%",
                        tint: score >= 70 ? ScholiaTheme.emerald : ScholiaTheme.champagne,
                        filled: true
                    )
                    Text("Target Answer: \(card.back)")
                        .font(ScholiaTheme.bodyFont(13))
                        .foregroundColor(ScholiaTheme.secondary)
                }
                .padding(12)
                .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            }
        }
        .scholiaCard()
    }

    private func spacedRepetitionButtons(card: FlashcardItem, total: Int) -> some View {
        VStack(spacing: 12) {
            HStack(spacing: 10) {
                ratingButton(label: "HARD", status: "hard", tint: ScholiaTheme.coral, cardId: card.id, total: total)
                ratingButton(label: "GOOD", status: "good", tint: ScholiaTheme.champagne, cardId: card.id, total: total)
                ratingButton(label: "MASTERED", status: "mastered", tint: ScholiaTheme.emerald, cardId: card.id, total: total)
            }

            HStack {
                Button {
                    currentIndex = (currentIndex - 1 + max(1, total)) % max(1, total)
                    resetCardState()
                } label: {
                    Label("Prev Card", systemImage: "chevron.left")
                        .font(ScholiaTheme.monoFont(11))
                        .foregroundColor(ScholiaTheme.secondary)
                }
                Spacer()
                Button {
                    currentIndex = (currentIndex + 1) % max(1, total)
                    resetCardState()
                } label: {
                    Label("Next Card", systemImage: "chevron.right")
                        .font(ScholiaTheme.monoFont(11))
                        .foregroundColor(ScholiaTheme.secondary)
                }
            }
        }
    }

    private func ratingButton(label: String, status: String, tint: Color, cardId: String, total: Int) -> some View {
        let currentStatus = store.activeProgress.flashcardStatus[cardId]
        let isSelected = currentStatus == status

        return Button {
            store.setFlashcardStatus(cardId: cardId, status: status)
            currentIndex = (currentIndex + 1) % max(1, total)
            resetCardState()
        } label: {
            Text(label)
                .font(ScholiaTheme.monoFont(12, weight: .bold))
                .foregroundColor(isSelected ? ScholiaTheme.canvas : tint)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 12)
                .background(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .fill(isSelected ? tint : tint.opacity(0.12))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 10, style: .continuous)
                        .stroke(tint, lineWidth: 1.2)
                )
        }
        .buttonStyle(.plain)
    }

    private func resetCardState() {
        isFlipped = false
        showHint = false
        writeInDraft = ""
        writeInMatchScore = nil
    }

    private var allMasteredCelebrationCard: some View {
        VStack(spacing: 12) {
            Image("MasteryCrest")
                .resizable()
                .aspectRatio(contentMode: .fit)
                .frame(width: 72, height: 72)
                .clipShape(RoundedRectangle(cornerRadius: 14, style: .continuous))
            Text("All Flashcards Mastered")
                .font(ScholiaTheme.editorialTitle(21))
                .foregroundColor(ScholiaTheme.ivory)
            Button("Review Full Deck") {
                unmasteredOnly = false
            }
            .font(ScholiaTheme.monoFont(12, weight: .semibold))
            .foregroundColor(ScholiaTheme.champagne)
        }
        .frame(maxWidth: .infinity)
        .scholiaCard()
    }
}
