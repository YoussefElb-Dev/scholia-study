import SwiftUI

struct TutorSheetView: View {
    @EnvironmentObject var store: ScholiaStore
    @Environment(\.dismiss) private var dismiss
    @State private var promptDraft: String = ""

    private let quickPrompts = [
        "Quiz me on the hardest concept in this deck",
        "Give me an intuitive real-world analogy",
        "What are the top 3 exam traps to watch out for?",
        "Summarize the core formulas and causal mechanisms"
    ]

    var body: some View {
        let deck = store.activeDeck
        let messages = store.tutorMessagesByDeck[deck.id] ?? []

        NavigationStack {
            VStack(spacing: 0) {
                ScrollView {
                    VStack(alignment: .leading, spacing: 14) {
                        SectionEyebrowHeader(
                            eyebrow: "Socratic AI Study Tutor",
                            title: deck.title,
                            subtitle: "Grounded in your active study deck · Ask for analogies, step-by-step derivations, or rapid oral quizzing."
                        )

                        ScrollView(.horizontal, showsIndicators: false) {
                            HStack(spacing: 8) {
                                ForEach(quickPrompts, id: \.self) { qp in
                                    Button {
                                        Task { await store.askTutor(question: qp) }
                                    } label: {
                                        Text(qp)
                                            .font(ScholiaTheme.monoFont(11))
                                            .foregroundColor(ScholiaTheme.champagne)
                                            .padding(.horizontal, 11)
                                            .padding(.vertical, 7)
                                            .background(ScholiaTheme.surface, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                                            .overlay(
                                                RoundedRectangle(cornerRadius: 8, style: .continuous)
                                                    .stroke(ScholiaTheme.champagne.opacity(0.4), lineWidth: 1)
                                            )
                                    }
                                    .buttonStyle(.plain)
                                }
                            }
                        }

                        if messages.isEmpty {
                            VStack(alignment: .leading, spacing: 8) {
                                ScholiaPill(text: "READY FOR INQUIRY", tint: ScholiaTheme.emerald)
                                Text("Ask any question about \(deck.title). The Socratic Tutor will guide you through key mechanisms and exam-ready reasoning.")
                                    .font(ScholiaTheme.bodyFont(13))
                                    .foregroundColor(ScholiaTheme.secondary)
                            }
                            .scholiaCard()
                        }

                        ForEach(messages) { msg in
                            let isUser = msg.role == "user"
                            HStack {
                                if isUser { Spacer(minLength: 36) }
                                VStack(alignment: .leading, spacing: 4) {
                                    Text(isUser ? "YOU" : "SCHOLIA TUTOR")
                                        .font(ScholiaTheme.monoFont(9, weight: .bold))
                                        .foregroundColor(isUser ? ScholiaTheme.champagne : ScholiaTheme.emerald)
                                    Text(msg.text)
                                        .font(ScholiaTheme.bodyFont(14))
                                        .foregroundColor(ScholiaTheme.ivory)
                                        .lineSpacing(3)
                                }
                                .padding(12)
                                .background(
                                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                                        .fill(isUser ? ScholiaTheme.surfaceElevated : ScholiaTheme.surface)
                                )
                                .overlay(
                                    RoundedRectangle(cornerRadius: 12, style: .continuous)
                                        .stroke(isUser ? ScholiaTheme.champagne.opacity(0.45) : ScholiaTheme.hairline, lineWidth: 1)
                                )
                                if !isUser { Spacer(minLength: 36) }
                            }
                        }

                        if store.isWorkingAI {
                            HStack(spacing: 8) {
                                ProgressView().tint(ScholiaTheme.champagne)
                                Text("Synthesizing response...")
                                    .font(ScholiaTheme.monoFont(11))
                                    .foregroundColor(ScholiaTheme.muted)
                            }
                        }
                    }
                    .padding(16)
                }

                Divider().background(ScholiaTheme.hairline)

                HStack(spacing: 10) {
                    TextField("Ask the Socratic Tutor...", text: $promptDraft)
                        .font(ScholiaTheme.bodyFont(14))
                        .foregroundColor(ScholiaTheme.ivory)
                        .padding(11)
                        .background(ScholiaTheme.surface, in: RoundedRectangle(cornerRadius: 10, style: .continuous))

                    Button {
                        let q = promptDraft
                        promptDraft = ""
                        Task { await store.askTutor(question: q) }
                    } label: {
                        Image(systemName: "arrow.up.circle.fill")
                            .font(.system(size: 30))
                            .foregroundColor(ScholiaTheme.champagne)
                    }
                    .disabled(promptDraft.trimmingCharacters(in: .whitespaces).isEmpty || store.isWorkingAI)
                }
                .padding(12)
                .background(ScholiaTheme.surfaceInset)
            }
            .background(ScholiaTheme.canvas)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Done") { dismiss() }
                        .foregroundColor(ScholiaTheme.champagne)
                }
            }
        }
    }
}
