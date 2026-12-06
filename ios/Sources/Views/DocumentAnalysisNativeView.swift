import SwiftUI

struct DocumentAnalysisNativeView: View {
    @EnvironmentObject var store: ScholiaStore
    @State private var selectedReferenceFilter: String = "All"
    @State private var searchQuery: String = ""

    private let referenceFilters = ["All", "Formula", "Process", "Fact", "Figure", "Rule"]

    var body: some View {
        let deck = store.activeDeck
        let analysis = deck.documentAnalysis ?? Self.buildFallbackAnalysis(for: deck)

        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                analysisHeader(deck: deck, analysis: analysis)
                telemetryMetricsGrid(deck: deck, analysis: analysis)
                crossDocumentSearchCard(deck: deck)
                thesisAndStrategyCard(analysis: analysis)
                conceptSalienceCard(analysis: analysis)
                referenceMatrixCard(analysis: analysis)
                misconceptionsCard(analysis: analysis)
                comparisonMatricesCard(analysis: analysis)
            }
            .padding(.horizontal, 16)
            .padding(.top, 12)
            .padding(.bottom, 32)
        }
        .background(ScholiaTheme.canvas)
    }

    private func analysisHeader(deck: StudyDeck, analysis: DocumentDeepAnalysis) -> some View {
        HStack(alignment: .top) {
            SectionEyebrowHeader(
                eyebrow: "03 / Document Analysis Studio",
                title: "Deep Structural Telemetry",
                subtitle: "Salience hierarchy, reference formulas, exam traps, and comparative matrices."
            )
            Spacer()
            Button {
                Task { await store.refreshDocumentAnalysis() }
            } label: {
                HStack(spacing: 5) {
                    if store.isWorkingAI {
                        ProgressView().tint(ScholiaTheme.champagne)
                    } else {
                        Image(systemName: "sparkles")
                    }
                    Text(store.isWorkingAI ? "Analyzing" : "Deep AI")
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
        }
    }

    private func telemetryMetricsGrid(deck: StudyDeck, analysis: DocumentDeepAnalysis) -> some View {
        let stats = deck.textStats ?? TextAnalytics(wordCount: 1850, sentenceCount: 94, estimatedReadMinutes: deck.estimatedMinutes, lexicalDiversityPct: 43, topKeywords: [])

        return VStack(spacing: 10) {
            HStack(spacing: 10) {
                metricTile(label: "WORDS", value: "\(stats.wordCount)", sub: "\(stats.sentenceCount) sentences")
                metricTile(label: "READ PACE", value: "\(stats.estimatedReadMinutes)m", sub: "\(stats.lexicalDiversityPct)% lexical density")
                metricTile(label: "LOAD", value: analysis.cognitiveLoad, sub: analysis.structuralPattern)
            }
        }
    }

    private func metricTile(label: String, value: String, sub: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label)
                .font(ScholiaTheme.monoFont(9, weight: .semibold))
                .tracking(1.1)
                .foregroundColor(ScholiaTheme.champagne)
            Text(value)
                .font(ScholiaTheme.editorialTitle(18))
                .foregroundColor(ScholiaTheme.ivory)
                .lineLimit(1)
            Text(sub)
                .font(ScholiaTheme.monoFont(10))
                .foregroundColor(ScholiaTheme.muted)
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .scholiaCard(padding: 12)
    }

    private func crossDocumentSearchCard(deck: StudyDeck) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 8) {
                Image(systemName: "magnifyingglass")
                    .foregroundColor(ScholiaTheme.champagne)
                TextField("Search concepts, terms, or questions across deck...", text: $searchQuery)
                    .font(ScholiaTheme.bodyFont(13))
                    .foregroundColor(ScholiaTheme.ivory)
                if !searchQuery.isEmpty {
                    Button {
                        searchQuery = ""
                    } label: {
                        Image(systemName: "xmark.circle.fill")
                            .foregroundColor(ScholiaTheme.muted)
                    }
                }
            }
            .padding(10)
            .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))

            if !searchQuery.trimmingCharacters(in: .whitespaces).isEmpty {
                let q = searchQuery.lowercased()
                let matchingTerms = deck.studyGuide.flatMap { $0.keyTerms }.filter {
                    $0.term.lowercased().contains(q) || $0.definition.lowercased().contains(q)
                }
                Text("FOUND \(matchingTerms.count) MATCHING KEY TERMS")
                    .font(ScholiaTheme.monoFont(10, weight: .semibold))
                    .foregroundColor(ScholiaTheme.champagne)

                ForEach(matchingTerms.prefix(5)) { kt in
                    VStack(alignment: .leading, spacing: 3) {
                        Text(kt.term)
                            .font(ScholiaTheme.bodyFont(13, weight: .semibold))
                            .foregroundColor(ScholiaTheme.champagne)
                        Text(kt.definition)
                            .font(ScholiaTheme.bodyFont(12))
                            .foregroundColor(ScholiaTheme.secondary)
                    }
                    .padding(9)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                }
            }
        }
        .scholiaCard(padding: 12)
    }

    private func thesisAndStrategyCard(analysis: DocumentDeepAnalysis) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                ScholiaPill(text: "SYNTHESIS THESIS", tint: ScholiaTheme.champagne)
                Spacer()
                ScholiaPill(text: analysis.bloomEmphasis, tint: ScholiaTheme.emerald)
            }
            Text(analysis.synthesisThesis)
                .font(ScholiaTheme.bodyFont(14))
                .foregroundColor(ScholiaTheme.ivory)
                .lineSpacing(3)

            Divider().background(ScholiaTheme.hairline)

            HStack(alignment: .top, spacing: 8) {
                Image(systemName: "target")
                    .foregroundColor(ScholiaTheme.emerald)
                VStack(alignment: .leading, spacing: 3) {
                    Text("HIGH-YIELD EXAM STRATEGY")
                        .font(ScholiaTheme.monoFont(10, weight: .semibold))
                        .foregroundColor(ScholiaTheme.emerald)
                    Text(analysis.examStrategyTip)
                        .font(ScholiaTheme.bodyFont(13))
                        .foregroundColor(ScholiaTheme.secondary)
                }
            }
        }
        .scholiaCard()
    }

    private func conceptSalienceCard(analysis: DocumentDeepAnalysis) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Concept Salience Hierarchy")
                    .font(ScholiaTheme.editorialHeading(18))
                    .foregroundColor(ScholiaTheme.ivory)
                Spacer()
                Text("RANKED BY EXAM WEIGHT")
                    .font(ScholiaTheme.monoFont(10))
                    .foregroundColor(ScholiaTheme.muted)
            }

            ForEach(analysis.conceptHierarchy) { item in
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text(item.concept)
                            .font(ScholiaTheme.bodyFont(14, weight: .semibold))
                            .foregroundColor(ScholiaTheme.ivory)
                        Spacer()
                        ScholiaPill(
                            text: "\(item.examLikelihood) · \(item.importanceScore)%",
                            tint: item.importanceScore >= 85 ? ScholiaTheme.champagne : ScholiaTheme.secondary
                        )
                    }

                    GeometryReader { geo in
                        ZStack(alignment: .leading) {
                            RoundedRectangle(cornerRadius: 4)
                                .fill(ScholiaTheme.surfaceInset)
                                .frame(height: 6)
                            RoundedRectangle(cornerRadius: 4)
                                .fill(ScholiaTheme.champagne)
                                .frame(width: geo.size.width * CGFloat(min(100, max(10, item.importanceScore))) / 100.0, height: 6)
                        }
                    }
                    .frame(height: 6)

                    Text(item.roleInDocument)
                        .font(ScholiaTheme.bodyFont(12))
                        .foregroundColor(ScholiaTheme.secondary)
                }
                .padding(10)
                .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            }
        }
        .scholiaCard()
    }

    private func referenceMatrixCard(analysis: DocumentDeepAnalysis) -> some View {
        let filtered = analysis.referenceMatrix.filter {
            selectedReferenceFilter == "All" || $0.kind.lowercased() == selectedReferenceFilter.lowercased()
        }

        return VStack(alignment: .leading, spacing: 12) {
            Text("Formula, Process & Reference Matrix")
                .font(ScholiaTheme.editorialHeading(18))
                .foregroundColor(ScholiaTheme.ivory)

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(referenceFilters, id: \.self) { f in
                        let active = selectedReferenceFilter == f
                        Button {
                            selectedReferenceFilter = f
                            ScholiaHaptics.light()
                        } label: {
                            Text(f.uppercased())
                                .font(ScholiaTheme.monoFont(10, weight: .semibold))
                                .foregroundColor(active ? ScholiaTheme.canvas : ScholiaTheme.secondary)
                                .padding(.horizontal, 10)
                                .padding(.vertical, 6)
                                .background(
                                    RoundedRectangle(cornerRadius: 7, style: .continuous)
                                        .fill(active ? ScholiaTheme.champagne : ScholiaTheme.surfaceInset)
                                )
                        }
                        .buttonStyle(.plain)
                    }
                }
            }

            ForEach(filtered.isEmpty ? analysis.referenceMatrix : filtered) { ref in
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        ScholiaPill(text: ref.kind, tint: ScholiaTheme.champagne)
                        Text(ref.title)
                            .font(ScholiaTheme.bodyFont(14, weight: .semibold))
                            .foregroundColor(ScholiaTheme.ivory)
                    }
                    Text(ref.expressionOrFact)
                        .font(ScholiaTheme.monoFont(12, weight: .semibold))
                        .foregroundColor(ScholiaTheme.champagne)
                        .padding(8)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .background(ScholiaTheme.canvas, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                    Text(ref.whyItMatters)
                        .font(ScholiaTheme.bodyFont(12))
                        .foregroundColor(ScholiaTheme.secondary)
                }
                .padding(11)
                .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            }
        }
        .scholiaCard()
    }

    private func misconceptionsCard(analysis: DocumentDeepAnalysis) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Exam Traps & Common Misconceptions")
                .font(ScholiaTheme.editorialHeading(18))
                .foregroundColor(ScholiaTheme.ivory)

            ForEach(analysis.misconceptions) { item in
                VStack(alignment: .leading, spacing: 8) {
                    ScholiaPill(text: item.topic, tint: ScholiaTheme.champagne)
                    HStack(alignment: .top, spacing: 8) {
                        Image(systemName: "exclamationmark.triangle.fill")
                            .foregroundColor(ScholiaTheme.coral)
                        VStack(alignment: .leading, spacing: 2) {
                            Text("COMMON EXAM TRAP")
                                .font(ScholiaTheme.monoFont(9, weight: .semibold))
                                .foregroundColor(ScholiaTheme.coral)
                            Text(item.trap)
                                .font(ScholiaTheme.bodyFont(13))
                                .foregroundColor(ScholiaTheme.ivory)
                        }
                    }
                    HStack(alignment: .top, spacing: 8) {
                        Image(systemName: "checkmark.shield.fill")
                            .foregroundColor(ScholiaTheme.emerald)
                        VStack(alignment: .leading, spacing: 2) {
                            Text("VERIFIED REALITY")
                                .font(ScholiaTheme.monoFont(9, weight: .semibold))
                                .foregroundColor(ScholiaTheme.emerald)
                            Text(item.reality)
                                .font(ScholiaTheme.bodyFont(13))
                                .foregroundColor(ScholiaTheme.secondary)
                        }
                    }
                }
                .padding(12)
                .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            }
        }
        .scholiaCard()
    }

    private func comparisonMatricesCard(analysis: DocumentDeepAnalysis) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Compare & Contrast Matrices")
                .font(ScholiaTheme.editorialHeading(18))
                .foregroundColor(ScholiaTheme.ivory)

            ForEach(analysis.comparisons) { matrix in
                VStack(alignment: .leading, spacing: 10) {
                    Text(matrix.title)
                        .font(ScholiaTheme.editorialHeading(15))
                        .foregroundColor(ScholiaTheme.champagne)

                    HStack {
                        Text("DIMENSION")
                            .frame(maxWidth: .infinity, alignment: .leading)
                        Text(matrix.subjectA.uppercased())
                            .frame(maxWidth: .infinity, alignment: .leading)
                        Text(matrix.subjectB.uppercased())
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .font(ScholiaTheme.monoFont(10, weight: .bold))
                    .foregroundColor(ScholiaTheme.muted)

                    ForEach(matrix.rows) { row in
                        Divider().background(ScholiaTheme.hairline)
                        HStack(alignment: .top, spacing: 8) {
                            Text(row.dimension)
                                .font(ScholiaTheme.monoFont(11, weight: .semibold))
                                .foregroundColor(ScholiaTheme.champagne)
                                .frame(maxWidth: .infinity, alignment: .leading)
                            Text(row.subjectAValue)
                                .font(ScholiaTheme.bodyFont(12))
                                .foregroundColor(ScholiaTheme.ivory)
                                .frame(maxWidth: .infinity, alignment: .leading)
                            Text(row.subjectBValue)
                                .font(ScholiaTheme.bodyFont(12))
                                .foregroundColor(ScholiaTheme.secondary)
                                .frame(maxWidth: .infinity, alignment: .leading)
                        }
                    }
                }
                .padding(12)
                .background(ScholiaTheme.surfaceInset, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
            }
        }
        .scholiaCard()
    }

    static func buildFallbackAnalysis(for deck: StudyDeck) -> DocumentDeepAnalysis {
        let terms = deck.studyGuide.flatMap { $0.keyTerms }
        let salience = terms.enumerated().map { idx, kt in
            ConceptSalienceItem(
                concept: kt.term,
                category: "Core Mechanism",
                importanceScore: max(68, 96 - idx * 5),
                frequency: max(4, 18 - idx * 2),
                examLikelihood: idx < 3 ? "High" : "Medium",
                roleInDocument: kt.definition,
                keyQuoteOrAnchor: kt.definition
            )
        }
        let refs = deck.studyGuide.enumerated().map { idx, sec in
            KeyReferenceItem(
                id: "ref-\(idx)",
                kind: idx % 2 == 0 ? "Process" : "Rule",
                title: sec.title,
                expressionOrFact: sec.bullets.first ?? sec.summary,
                whyItMatters: sec.summary
            )
        }
        let traps = deck.trueFalseItems.prefix(3).enumerated().map { idx, tf in
            CommonMisconceptionItem(
                id: "trap-\(idx)",
                topic: tf.topic,
                trap: tf.statement,
                reality: tf.correction
            )
        }
        let firstSec = deck.studyGuide.first?.title ?? "Mechanism A"
        let secondSec = deck.studyGuide.dropFirst().first?.title ?? "Mechanism B"
        return DocumentDeepAnalysis(
            cognitiveLoad: "High",
            bloomEmphasis: "Analysis & Synthesis",
            structuralPattern: "Causal Mechanism Hierarchy",
            synthesisThesis: deck.executiveSummary ?? deck.sourceTextSnippet,
            examStrategyTip: "Prioritize causal pathways and boundary conditions across \(firstSec) and \(secondSec).",
            conceptHierarchy: salience,
            referenceMatrix: refs,
            misconceptions: traps,
            comparisons: [
                ComparisonMatrix(
                    id: "cmp-1",
                    title: "\(firstSec) vs. \(secondSec)",
                    subjectA: firstSec,
                    subjectB: secondSec,
                    rows: [
                        ComparisonRow(dimension: "Primary Focus", subjectAValue: deck.studyGuide.first?.summary ?? firstSec, subjectBValue: deck.studyGuide.dropFirst().first?.summary ?? secondSec),
                        ComparisonRow(dimension: "Key Tag", subjectAValue: deck.studyGuide.first?.tag ?? "Core", subjectBValue: deck.studyGuide.dropFirst().first?.tag ?? "Applied")
                    ]
                )
            ]
        )
    }
}
