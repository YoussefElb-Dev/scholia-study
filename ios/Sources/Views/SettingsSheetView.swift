import SwiftUI

struct SettingsSheetView: View {
    @EnvironmentObject var store: ScholiaStore
    @Environment(\.dismiss) private var dismiss

    private let models = ["gemini-2.5-flash", "gemini-2.5-pro", "llama-3.1-8b-instruct-fast"]

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    SectionEyebrowHeader(
                        eyebrow: "AI Engine & Deck Library",
                        title: "SCHOLIA Studio Settings",
                        subtitle: "Connected to the live Cloudflare Edge AI Worker by default. Optionally supply a custom Gemini API key."
                    )

                    VStack(alignment: .leading, spacing: 12) {
                        Text("CLOUDFLARE / GEMINI BACKEND URL")
                            .font(ScholiaTheme.monoFont(10, weight: .semibold))
                            .foregroundColor(ScholiaTheme.champagne)

                        TextField("https://scholia-study.youssef-elboraei-2010.workers.dev", text: $store.settings.baseUrl)
                            .font(ScholiaTheme.monoFont(12))
                            .foregroundColor(ScholiaTheme.ivory)
                            .textInputAutocapitalization(.never)
                            .autocorrectionDisabled()
                            .padding(11)
                            .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 9, style: .continuous))

                        Text("OPTIONAL GEMINI API KEY")
                            .font(ScholiaTheme.monoFont(10, weight: .semibold))
                            .foregroundColor(ScholiaTheme.champagne)

                        SecureField("Leave blank to use built-in Cloudflare Worker AI", text: $store.settings.apiKey)
                            .font(ScholiaTheme.monoFont(12))
                            .foregroundColor(ScholiaTheme.ivory)
                            .padding(11)
                            .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 9, style: .continuous))

                        Text("PREFERRED MODEL")
                            .font(ScholiaTheme.monoFont(10, weight: .semibold))
                            .foregroundColor(ScholiaTheme.champagne)

                        HStack(spacing: 8) {
                            ForEach(models, id: \.self) { m in
                                let active = store.settings.model == m
                                Button {
                                    store.settings.model = m
                                    store.saveSettings()
                                    ScholiaHaptics.light()
                                } label: {
                                    Text(m)
                                        .font(ScholiaTheme.monoFont(10, weight: .semibold))
                                        .foregroundColor(active ? ScholiaTheme.canvas : ScholiaTheme.secondary)
                                        .padding(.horizontal, 9)
                                        .padding(.vertical, 7)
                                        .background(
                                            RoundedRectangle(cornerRadius: 7, style: .continuous)
                                                .fill(active ? ScholiaTheme.champagne : ScholiaTheme.surfaceInset)
                                        )
                                }
                                .buttonStyle(.plain)
                            }
                        }
                    }
                    .scholiaCard()

                    VStack(alignment: .leading, spacing: 10) {
                        Text("MANAGE STUDY DECKS (\(store.decks.count))")
                            .font(ScholiaTheme.monoFont(10, weight: .semibold))
                            .foregroundColor(ScholiaTheme.champagne)

                        ForEach(store.decks) { deck in
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(deck.title)
                                        .font(ScholiaTheme.bodyFont(14, weight: .semibold))
                                        .foregroundColor(ScholiaTheme.ivory)
                                    Text("\(deck.subject) · \(store.masteryPercentage(for: deck))% Mastery")
                                        .font(ScholiaTheme.monoFont(11))
                                        .foregroundColor(ScholiaTheme.muted)
                                }
                                Spacer()
                                if store.decks.count > 1 {
                                    Button {
                                        store.deleteDeck(deck.id)
                                    } label: {
                                        Image(systemName: "trash")
                                            .foregroundColor(ScholiaTheme.coral)
                                    }
                                }
                            }
                            .padding(10)
                            .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 9, style: .continuous))
                        }
                    }
                    .scholiaCard()
                }
                .padding(16)
            }
            .background(ScholiaTheme.canvas)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") {
                        store.saveSettings()
                        dismiss()
                    }
                    .foregroundColor(ScholiaTheme.champagne)
                }
            }
        }
    }
}
