import SwiftUI

@main
struct ScholiaApp: App {
    @StateObject private var store = ScholiaStore()

    var body: some Scene {
        WindowGroup {
            ScholiaRootView()
                .environmentObject(store)
                .preferredColorScheme(.dark)
        }
    }
}

struct ScholiaRootView: View {
    @EnvironmentObject var store: ScholiaStore

    var body: some View {
        VStack(spacing: 0) {
            topEditorialHeaderBar
            modeHorizontalSubBar

            ZStack {
                switch store.activeTab {
                case .hub:
                    HubView()
                case .guide:
                    StudyGuideNativeView()
                case .story:
                    StoryTimelineNativeView()
                case .analysis:
                    DocumentAnalysisNativeView()
                case .exam:
                    PracticeExamNativeView()
                case .match:
                    MatchingNativeView()
                case .flashcards:
                    FlashcardsNativeView()
                case .games:
                    StudyLabNativeView()
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)

            bottomEditorialDock
        }
        .background(ScholiaTheme.canvas.ignoresSafeArea())
        .sheet(isPresented: $store.showUploadSheet) {
            UploadScanSheet()
                .environmentObject(store)
        }
        .sheet(isPresented: $store.showTutorSheet) {
            TutorSheetView()
                .environmentObject(store)
        }
        .sheet(isPresented: $store.showSettingsSheet) {
            SettingsSheetView()
                .environmentObject(store)
        }
    }

    private var topEditorialHeaderBar: some View {
        HStack(spacing: 10) {
            Button {
                store.activeTab = .hub
                ScholiaHaptics.light()
            } label: {
                Text("SCHOLIA")
                    .font(ScholiaTheme.editorialDisplay(21))
                    .tracking(2.2)
                    .foregroundColor(ScholiaTheme.ivory)
            }
            .buttonStyle(.plain)

            Spacer(minLength: 4)

            // Active Document Pill Switcher + Upload Button (Design B Top Bar)
            HStack(spacing: 6) {
                Menu {
                    ForEach(store.decks) { deck in
                        Button {
                            store.selectDeck(deck.id)
                        } label: {
                            Label(deck.title, systemImage: deck.id == store.activeDeck.id ? "checkmark.circle.fill" : "doc.text")
                        }
                    }
                } label: {
                    HStack(spacing: 5) {
                        Image(systemName: "doc.richtext")
                            .font(.system(size: 11))
                            .foregroundColor(ScholiaTheme.champagne)
                        Text(store.activeDeck.sources.first?.name ?? store.activeDeck.title)
                            .font(ScholiaTheme.monoFont(11, weight: .medium))
                            .foregroundColor(ScholiaTheme.ivory)
                            .lineLimit(1)
                            .frame(maxWidth: 118)
                        Image(systemName: "chevron.down")
                            .font(.system(size: 9, weight: .bold))
                            .foregroundColor(ScholiaTheme.muted)
                    }
                    .padding(.leading, 9)
                    .padding(.trailing, 6)
                    .padding(.vertical, 6)
                }

                Button {
                    store.showUploadSheet = true
                    ScholiaHaptics.light()
                } label: {
                    Text("Upload")
                        .font(ScholiaTheme.monoFont(11, weight: .bold))
                        .foregroundColor(ScholiaTheme.canvas)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 5)
                        .background(ScholiaTheme.champagne, in: RoundedRectangle(cornerRadius: 7, style: .continuous))
                }
                .buttonStyle(.plain)
                .padding(.trailing, 4)
            }
            .background(ScholiaTheme.surface, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 10, style: .continuous)
                    .stroke(ScholiaTheme.hairline, lineWidth: 1)
            )

            Button {
                store.showTutorSheet = true
                ScholiaHaptics.light()
            } label: {
                Image(systemName: "sparkles")
                    .font(.system(size: 14, weight: .semibold))
                    .foregroundColor(ScholiaTheme.champagne)
                    .frame(width: 32, height: 32)
                    .background(ScholiaTheme.surface, in: Circle())
                    .overlay(Circle().stroke(ScholiaTheme.hairline, lineWidth: 1))
            }

            Button {
                store.showSettingsSheet = true
                ScholiaHaptics.light()
            } label: {
                Image(systemName: "slider.horizontal.3")
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundColor(ScholiaTheme.secondary)
                    .frame(width: 32, height: 32)
                    .background(ScholiaTheme.surface, in: Circle())
                    .overlay(Circle().stroke(ScholiaTheme.hairline, lineWidth: 1))
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .background(ScholiaTheme.canvas)
        .overlay(alignment: .bottom) {
            Rectangle().fill(ScholiaTheme.hairline).frame(height: 1)
        }
    }

    private var modeHorizontalSubBar: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 18) {
                ForEach(StudyTab.allCases) { tab in
                    let active = store.activeTab == tab
                    Button {
                        store.activeTab = tab
                        ScholiaHaptics.light()
                    } label: {
                        VStack(spacing: 6) {
                            HStack(spacing: 5) {
                                Image(systemName: tab.iconName)
                                    .font(.system(size: 11, weight: .semibold))
                                Text(tab.rawValue)
                                    .font(ScholiaTheme.bodyFont(13, weight: active ? .semibold : .regular))
                            }
                            .foregroundColor(active ? ScholiaTheme.ivory : ScholiaTheme.muted)

                            Rectangle()
                                .fill(active ? ScholiaTheme.champagne : Color.clear)
                                .frame(height: 2)
                        }
                        .padding(.top, 8)
                    }
                    .buttonStyle(.plain)
                }
            }
            .padding(.horizontal, 16)
        }
        .background(ScholiaTheme.canvas)
        .overlay(alignment: .bottom) {
            Rectangle().fill(ScholiaTheme.hairline).frame(height: 1)
        }
    }

    private var bottomEditorialDock: some View {
        let primaryTabs: [StudyTab] = [.hub, .guide, .story, .exam, .match, .flashcards, .games]
        return HStack(spacing: 0) {
            ForEach(primaryTabs) { tab in
                let active = store.activeTab == tab
                Button {
                    store.activeTab = tab
                    ScholiaHaptics.light()
                } label: {
                    VStack(spacing: 4) {
                        Image(systemName: tab.iconName)
                            .font(.system(size: 15, weight: active ? .semibold : .regular))
                            .foregroundColor(active ? ScholiaTheme.champagne : ScholiaTheme.muted)
                        Text(tab.rawValue)
                            .font(ScholiaTheme.monoFont(9, weight: active ? .bold : .medium))
                            .foregroundColor(active ? ScholiaTheme.ivory : ScholiaTheme.muted)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 8)
                }
                .buttonStyle(.plain)
            }
        }
        .padding(.horizontal, 6)
        .background(ScholiaTheme.surface)
        .overlay(alignment: .top) {
            Rectangle().fill(ScholiaTheme.hairline).frame(height: 1)
        }
    }
}
