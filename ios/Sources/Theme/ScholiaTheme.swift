import SwiftUI
import UIKit

extension Color {
    init(hex: UInt32, opacity: Double = 1.0) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255.0,
            green: Double((hex >> 8) & 0xFF) / 255.0,
            blue: Double(hex & 0xFF) / 255.0,
            opacity: opacity
        )
    }
}

enum ScholiaTheme {
    static let canvas = Color(hex: 0x0B0B0C)
    static let surface = Color(hex: 0x131316)
    static let surfaceElevated = Color(hex: 0x18181C)
    static let surfaceInset = Color(hex: 0x0E0E10)
    static let hairline = Color(hex: 0x242429)
    static let hairlineStrong = Color(hex: 0x34343C)

    static let ivory = Color(hex: 0xF4F1EA)
    static let secondary = Color(hex: 0xB8B3A8)
    static let muted = Color(hex: 0x8E8A80)
    static let faint = Color(hex: 0x5E5B54)

    static let champagne = Color(hex: 0xE5C185)
    static let champagneMuted = Color(hex: 0xC8A56A)
    static let emerald = Color(hex: 0x6CD4A0)
    static let coral = Color(hex: 0xE57A6B)

    static func editorialDisplay(_ size: CGFloat = 28) -> Font {
        .system(size: size, weight: .regular, design: .serif)
    }

    static func editorialTitle(_ size: CGFloat = 22) -> Font {
        .system(size: size, weight: .medium, design: .serif)
    }

    static func editorialHeading(_ size: CGFloat = 18) -> Font {
        .system(size: size, weight: .semibold, design: .serif)
    }

    static func bodyFont(_ size: CGFloat = 15, weight: Font.Weight = .regular) -> Font {
        .system(size: size, weight: weight, design: .default)
    }

    static func monoFont(_ size: CGFloat = 12, weight: Font.Weight = .medium) -> Font {
        .system(size: size, weight: weight, design: .monospaced)
    }

    static func deckArtworkName(subject: String, title: String) -> String {
        let combined = (subject + " " + title).lowercased()
        if combined.contains("bio") || combined.contains("cell") || combined.contains("gene") || combined.contains("dna") {
            return "DeckBiology"
        }
        if combined.contains("econ") || combined.contains("market") || combined.contains("fiscal") || combined.contains("monetary") || combined.contains("finance") {
            return "DeckEconomics"
        }
        if combined.contains("neuro") || combined.contains("brain") || combined.contains("synap") || combined.contains("psych") || combined.contains("cognit") {
            return "DeckNeuroscience"
        }
        return "HeroAtelier"
    }
}

enum ScholiaHaptics {
    static func light() {
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
    }

    static func medium() {
        UIImpactFeedbackGenerator(style: .medium).impactOccurred()
    }

    static func success() {
        UINotificationFeedbackGenerator().notificationOccurred(.success)
    }

    static func error() {
        UINotificationFeedbackGenerator().notificationOccurred(.error)
    }
}

struct ScholiaCardModifier: ViewModifier {
    var fill: Color = ScholiaTheme.surface
    var border: Color = ScholiaTheme.hairline
    var cornerRadius: CGFloat = 14
    var padding: CGFloat = 16

    func body(content: Content) -> some View {
        content
            .padding(padding)
            .background(
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .fill(fill)
            )
            .overlay(
                RoundedRectangle(cornerRadius: cornerRadius, style: .continuous)
                    .stroke(border, lineWidth: 1)
            )
    }
}

extension View {
    func scholiaCard(
        fill: Color = ScholiaTheme.surface,
        border: Color = ScholiaTheme.hairline,
        cornerRadius: CGFloat = 14,
        padding: CGFloat = 16
    ) -> some View {
        modifier(ScholiaCardModifier(fill: fill, border: border, cornerRadius: cornerRadius, padding: padding))
    }
}

struct ScholiaPill: View {
    let text: String
    var tint: Color = ScholiaTheme.champagne
    var filled: Bool = false

    var body: some View {
        Text(text.uppercased())
            .font(ScholiaTheme.monoFont(10, weight: .semibold))
            .tracking(1.1)
            .foregroundColor(filled ? ScholiaTheme.canvas : tint)
            .padding(.horizontal, 9)
            .padding(.vertical, 4)
            .background(
                RoundedRectangle(cornerRadius: 7, style: .continuous)
                    .fill(filled ? tint : tint.opacity(0.12))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 7, style: .continuous)
                    .stroke(filled ? tint : tint.opacity(0.32), lineWidth: 1)
            )
    }
}

struct MasteryRingView: View {
    let percentage: Int
    var size: CGFloat = 46
    var lineWidth: CGFloat = 4

    private var clamped: Double {
        Double(min(100, max(0, percentage))) / 100.0
    }

    private var ringColor: Color {
        if percentage >= 80 { return ScholiaTheme.emerald }
        if percentage >= 40 { return ScholiaTheme.champagne }
        return ScholiaTheme.champagneMuted
    }

    var body: some View {
        ZStack {
            Circle()
                .stroke(ScholiaTheme.hairline, lineWidth: lineWidth)
            Circle()
                .trim(from: 0, to: clamped)
                .stroke(
                    ringColor,
                    style: StrokeStyle(lineWidth: lineWidth, lineCap: .round)
                )
                .rotationEffect(.degrees(-90))
            Text("\(percentage)%")
                .font(ScholiaTheme.monoFont(size * 0.24, weight: .semibold))
                .monospacedDigit()
                .foregroundColor(ScholiaTheme.ivory)
        }
        .frame(width: size, height: size)
    }
}

struct SectionEyebrowHeader: View {
    let eyebrow: String
    let title: String
    var subtitle: String? = nil

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(eyebrow.uppercased())
                .font(ScholiaTheme.monoFont(10, weight: .semibold))
                .tracking(1.6)
                .foregroundColor(ScholiaTheme.champagne)
            Text(title)
                .font(ScholiaTheme.editorialTitle(22))
                .foregroundColor(ScholiaTheme.ivory)
            if let subtitle, !subtitle.isEmpty {
                Text(subtitle)
                    .font(ScholiaTheme.bodyFont(13))
                    .foregroundColor(ScholiaTheme.muted)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
    }
}
