import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookMarked,
  CheckCircle2,
  Clock,
  FileText,
  GitCompare,
  Hash,
  Layers,
  Loader2,
  MessageSquare,
  RefreshCw,
  Search,
  Sparkles,
  Table2,
} from 'lucide-react';
import type { DocumentTextStats, ReferenceFactRow, StudyDeck } from '../types/study';

interface DocumentAnalysisViewProps {
  deck: StudyDeck;
  onRunDeepAnalysis: () => Promise<void>;
  isAnalyzing: boolean;
  onAskTutorAbout: (prompt: string) => void;
}

type AnalysisPanel = 'overview' | 'reference' | 'traps' | 'compare' | 'search';
type RefFilter = 'All' | ReferenceFactRow['kind'];

const STOP_WORDS = new Set([
  'about', 'after', 'again', 'against', 'almost', 'alone', 'along', 'already', 'also', 'although',
  'always', 'among', 'another', 'around', 'because', 'before', 'being', 'between', 'could', 'during',
  'every', 'first', 'found', 'great', 'however', 'might', 'never', 'other', 'shall', 'should',
  'since', 'small', 'still', 'study', 'their', 'there', 'these', 'thing', 'think', 'those', 'three',
  'through', 'under', 'using', 'where', 'which', 'while', 'within', 'without', 'would', 'notes',
]);

function computeFallbackStats(deck: StudyDeck): DocumentTextStats {
  const text = [
    deck.sourceTextSnippet,
    deck.executiveSummary,
    ...deck.studyGuide.map((s) => `${s.title} ${s.summary} ${s.bullets.join(' ')}`),
  ].join(' ');
  const words = text.toLowerCase().match(/[a-z][a-z0-9'-]{2,}/g) ?? [];
  const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 12);
  const freq = new Map<string, number>();
  const unique = new Set<string>();
  for (const w of words) {
    unique.add(w);
    if (w.length >= 4 && !STOP_WORDS.has(w)) {
      freq.set(w, (freq.get(w) ?? 0) + 1);
    }
  }
  const topKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([word, count]) => ({ word, count }));
  return {
    wordCount: words.length,
    sentenceCount: Math.max(1, sentences.length),
    estimatedReadMinutes: Math.max(1, Math.round(words.length / 210)),
    lexicalDiversityPct: words.length ? Math.min(100, Math.round((unique.size / words.length) * 100)) : 0,
    topKeywords,
  };
}

export function DocumentAnalysisView({
  deck,
  onRunDeepAnalysis,
  isAnalyzing,
  onAskTutorAbout,
}: DocumentAnalysisViewProps) {
  const [panel, setPanel] = useState<AnalysisPanel>('overview');
  const [refFilter, setRefFilter] = useState<RefFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const stats = useMemo(
    () => deck.textStats ?? computeFallbackStats(deck),
    [deck]
  );
  const analysis = deck.analysis;

  const maxKeywordCount = useMemo(
    () => Math.max(1, ...stats.topKeywords.map((k) => k.count)),
    [stats.topKeywords]
  );

  const filteredRefRows = useMemo(() => {
    const rows = analysis?.referenceTable ?? [];
    if (refFilter === 'All') return rows;
    return rows.filter((r) => r.kind === refFilter);
  }, [analysis, refFilter]);

  const searchMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: Array<{ source: string; title: string; snippet: string }> = [];

    deck.keyTakeaways.forEach((tk, i) => {
      if (tk.toLowerCase().includes(q)) {
        hits.push({ source: 'Key Takeaway', title: `Takeaway 0${i + 1}`, snippet: tk });
      }
    });
    deck.studyGuide.forEach((sec) => {
      if (sec.title.toLowerCase().includes(q) || sec.summary.toLowerCase().includes(q)) {
        hits.push({ source: 'Study Guide', title: sec.title, snippet: sec.summary });
      }
      sec.keyTerms.forEach((kt) => {
        if (kt.term.toLowerCase().includes(q) || kt.definition.toLowerCase().includes(q)) {
          hits.push({ source: 'Glossary Term', title: kt.term, snippet: kt.definition });
        }
      });
    });
    analysis?.referenceTable.forEach((r) => {
      if (
        r.label.toLowerCase().includes(q) ||
        r.value.toLowerCase().includes(q) ||
        r.examTip.toLowerCase().includes(q)
      ) {
        hits.push({
          source: `Reference (${r.kind})`,
          title: r.label,
          snippet: `${r.value} — ${r.examTip}`,
        });
      }
    });
    analysis?.misconceptions.forEach((m) => {
      if (m.myth.toLowerCase().includes(q) || m.reality.toLowerCase().includes(q)) {
        hits.push({
          source: 'Exam Trap',
          title: m.topicTag,
          snippet: `Myth: ${m.myth} | Reality: ${m.reality}`,
        });
      }
    });
    if (deck.sourceTextSnippet) {
      const lines = deck.sourceTextSnippet.split(/\n+/).filter((l) => l.trim().length > 10);
      lines.forEach((line, idx) => {
        if (line.toLowerCase().includes(q) && hits.length < 30) {
          hits.push({
            source: 'Source Document',
            title: `Excerpt Line ${idx + 1}`,
            snippet: line.trim().slice(0, 320),
          });
        }
      });
    }
    return hits;
  }, [searchQuery, deck, analysis]);

  return (
    <div className="space-y-6">
      {/* Hero Analysis Header */}
      <section className="rounded-2xl border border-[#232327] bg-[#111113] p-6 sm:p-7">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-mono-label text-[11px] uppercase tracking-wider px-2.5 py-1 rounded-md bg-[#1B1914] border border-[#E5C185]/30 text-[#E5C185]">
                Document Intelligence Studio
              </span>
              {analysis && (
                <span className="font-mono-label text-[11px] px-2.5 py-1 rounded-md bg-[#17171C] border border-[#272730] text-[#D8D3C8]">
                  Level: {analysis.complexityLevel}
                </span>
              )}
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F4F1EA]">
              {deck.title}
            </h1>
            <p className="text-xs sm:text-sm text-[#9B978E] max-w-2xl">
              {analysis?.bloomFocus ||
                'Quantitative document metrics, key concept salience, reference matrices, exam-trap detection, and full-text exploration.'}
            </p>
          </div>

          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onRunDeepAnalysis}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] disabled:opacity-55 transition-colors shrink-0 cursor-pointer"
          >
            {isAnalyzing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : analysis ? (
              <RefreshCw className="w-3.5 h-3.5" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            {isAnalyzing
              ? 'Analyzing Document...'
              : analysis
                ? 'Refresh Deep AI Analysis'
                : 'Run Deep AI Analysis'}
          </button>
        </div>

        {/* Quantitative Telemetry Metrics Strip */}
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[#222228] bg-[#141417] p-3.5">
            <div className="flex items-center gap-1.5 font-mono-label text-[10px] uppercase text-[#8E8A82]">
              <Hash className="w-3 h-3 text-[#E5C185]" />
              Word Count
            </div>
            <div className="font-editorial text-2xl font-semibold text-[#F4F1EA] mt-1">
              {stats.wordCount.toLocaleString()}
            </div>
            <div className="text-[11px] text-[#7E7A72]">
              {stats.sentenceCount} sentences analyzed
            </div>
          </div>

          <div className="rounded-xl border border-[#222228] bg-[#141417] p-3.5">
            <div className="flex items-center gap-1.5 font-mono-label text-[10px] uppercase text-[#8E8A82]">
              <Clock className="w-3 h-3 text-[#E5C185]" />
              Reading Pace
            </div>
            <div className="font-editorial text-2xl font-semibold text-[#F4F1EA] mt-1">
              ~{stats.estimatedReadMinutes} min
            </div>
            <div className="text-[11px] text-[#7E7A72]">
              {deck.estimatedMinutes} min full mastery
            </div>
          </div>

          <div className="rounded-xl border border-[#222228] bg-[#141417] p-3.5">
            <div className="flex items-center gap-1.5 font-mono-label text-[10px] uppercase text-[#8E8A82]">
              <BarChart3 className="w-3 h-3 text-[#E5C185]" />
              Lexical Density
            </div>
            <div className="font-editorial text-2xl font-semibold text-[#F4F1EA] mt-1">
              {stats.lexicalDiversityPct}%
            </div>
            <div className="text-[11px] text-[#7E7A72]">Unique vocabulary ratio</div>
          </div>

          <div className="rounded-xl border border-[#222228] bg-[#141417] p-3.5">
            <div className="flex items-center gap-1.5 font-mono-label text-[10px] uppercase text-[#8E8A82]">
              <Layers className="w-3 h-3 text-[#E5C185]" />
              Source Inventory
            </div>
            <div className="font-editorial text-2xl font-semibold text-[#F4F1EA] mt-1">
              {deck.sources.length} {deck.sources.length === 1 ? 'File' : 'Files'}
            </div>
            <div className="text-[11px] text-[#7E7A72] truncate">
              {deck.sources[0]?.name ?? 'Uploaded notes'}
            </div>
          </div>
        </div>

        {/* Key Themes Chips */}
        {analysis && analysis.keyThemes.length > 0 && (
          <div className="mt-4 pt-4 border-t border-[#1E1E22] flex items-center gap-2 flex-wrap">
            <span className="font-mono-label text-[10px] uppercase tracking-wider text-[#8E8A82] mr-1">
              Core Themes:
            </span>
            {analysis.keyThemes.map((theme) => (
              <span
                key={theme}
                className="px-2.5 py-1 rounded-lg border border-[#2B2922] bg-[#171613] text-xs text-[#E5C185]"
              >
                {theme}
              </span>
            ))}
          </div>
        )}
      </section>

      {/* Analysis Sub-Tab Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {([
          { id: 'overview', label: 'Concept Salience & Keywords', Icon: BarChart3 },
          {
            id: 'reference',
            label: `Reference Matrix (${analysis?.referenceTable.length ?? 0})`,
            Icon: Table2,
          },
          {
            id: 'traps',
            label: `Exam Traps & Myths (${analysis?.misconceptions.length ?? 0})`,
            Icon: AlertTriangle,
          },
          {
            id: 'compare',
            label: `Compare & Contrast (${analysis?.comparisons.length ?? 0})`,
            Icon: GitCompare,
          },
          { id: 'search', label: 'Cross-Document Search', Icon: Search },
        ] as const).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setPanel(id)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
              panel === id
                ? 'border-[#E5C185]/70 bg-[#1B1914] text-[#F4F1EA]'
                : 'border-[#232329] bg-[#111113] text-[#9B978E] hover:text-[#F4F1EA]'
            }`}
          >
            <Icon className={`w-3.5 h-3.5 ${panel === id ? 'text-[#E5C185]' : 'text-[#7E7A72]'}`} />
            {label}
          </button>
        ))}
      </div>

      {/* PANEL 1: CONCEPT SALIENCE + KEYWORD FREQUENCY + SOURCE FILES */}
      {panel === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Concept Salience Ranked Cards */}
          <section className="lg:col-span-7 rounded-2xl border border-[#232327] bg-[#111113] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
                  Ranked Exam Priority
                </span>
                <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                  Key Concept Salience
                </h2>
              </div>
              <span className="font-mono-label text-[11px] text-[#8E8A82]">
                {analysis?.concepts.length ?? 0} concepts
              </span>
            </div>

            {analysis && analysis.concepts.length > 0 ? (
              <div className="space-y-3">
                {[...analysis.concepts]
                  .sort((a, b) => b.importance - a.importance)
                  .map((c) => (
                    <div
                      key={c.name}
                      className="rounded-xl border border-[#222228] bg-[#141417] p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-sm font-semibold text-[#F4F1EA] truncate">
                            {c.name}
                          </span>
                          <span className="font-mono-label text-[10px] px-2 py-0.5 rounded bg-[#1C1C22] text-[#E5C185] shrink-0">
                            {c.category}
                          </span>
                        </div>
                        <span className="font-mono-label text-xs text-[#E5C185] shrink-0">
                          {c.importance}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#202026] overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#C29F63] to-[#E5C185]"
                          style={{ width: `${Math.max(12, Math.min(100, c.importance))}%` }}
                        />
                      </div>
                      <div className="flex items-end justify-between gap-3 pt-0.5">
                        <p className="text-xs text-[#A9A49B] leading-relaxed">{c.summary}</p>
                        <button
                          type="button"
                          onClick={() =>
                            onAskTutorAbout(
                              `Give me a concise exam-ready breakdown and one trick question about "${c.name}".`
                            )
                          }
                          className="inline-flex items-center gap-1 text-[11px] text-[#8E8A82] hover:text-[#E5C185] shrink-0 cursor-pointer"
                        >
                          <MessageSquare className="w-3 h-3" />
                          Quiz
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[#2C2C34] bg-[#141417] p-6 text-center space-y-3">
                <p className="text-xs text-[#9B978E]">
                  Run Deep AI Analysis above to extract ranked concept salience, reference formulas, exam traps, and comparison tables from this deck.
                </p>
              </div>
            )}
          </section>

          {/* Right Column: Keyword Frequency Chart & Source Inventory */}
          <div className="lg:col-span-5 space-y-6">
            <section className="rounded-2xl border border-[#232327] bg-[#111113] p-5 sm:p-6 space-y-4">
              <div>
                <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
                  Lexical Term Distribution
                </span>
                <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                  Top Keywords in Source
                </h2>
              </div>

              {stats.topKeywords.length > 0 ? (
                <div className="space-y-2.5">
                  {stats.topKeywords.map((kw) => (
                    <div key={kw.word} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono-label text-[#E6E2D9] capitalize">{kw.word}</span>
                        <span className="font-mono-label text-[11px] text-[#8E8A82]">
                          {kw.count}×
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#1E1E24] overflow-hidden">
                        <div
                          className="h-full bg-[#E5C185]/85 rounded-full"
                          style={{ width: `${Math.max(8, (kw.count / maxKeywordCount) * 100)}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#8E8A82]">No recurring keywords detected yet.</p>
              )}
            </section>

            <section className="rounded-2xl border border-[#232327] bg-[#111113] p-5 sm:p-6 space-y-3">
              <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
                Attached Sources
              </span>
              <div className="space-y-2">
                {deck.sources.map((src) => (
                  <div
                    key={src.id}
                    className="rounded-xl border border-[#222228] bg-[#141417] px-3.5 py-2.5 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileText className="w-4 h-4 text-[#E5C185] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[#F4F1EA] truncate">
                          {src.name}
                        </div>
                        <div className="text-[10px] text-[#8E8A82]">
                          {src.kind.toUpperCase()} · {src.detail}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-label text-[10px] text-[#7E7A72] shrink-0">
                      {src.sizeBytes > 0 ? `${Math.max(1, Math.round(src.sizeBytes / 1024))} KB` : 'Sample'}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* PANEL 2: REFERENCE MATRIX (FORMULAS / PROCESSES / FACTS / RULES) */}
      {panel === 'reference' && (
        <section className="rounded-2xl border border-[#232327] bg-[#111113] p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
                Rapid Exam Cheat-Sheet
              </span>
              <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                Formulas, Processes &amp; Key Facts Matrix
              </h2>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(['All', 'Formula', 'Process', 'Fact', 'Figure', 'Rule'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setRefFilter(k)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                    refFilter === k
                      ? 'border-[#E5C185]/70 bg-[#1B1914] text-[#E5C185]'
                      : 'border-[#232329] bg-[#141417] text-[#8E8A82] hover:text-[#F4F1EA]'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          {filteredRefRows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#23232A] font-mono-label text-[10px] uppercase tracking-wider text-[#8E8A82]">
                    <th className="py-2.5 pr-4">Item</th>
                    <th className="py-2.5 pr-4">Type</th>
                    <th className="py-2.5 pr-4">Value / Equation / Mechanism</th>
                    <th className="py-2.5">Exam Strategy Tip</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1E1E24] text-xs">
                  {filteredRefRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-[#151519]">
                      <td className="py-3.5 pr-4 font-medium text-[#F4F1EA] whitespace-nowrap">
                        {row.label}
                      </td>
                      <td className="py-3.5 pr-4">
                        <span className="font-mono-label text-[10px] px-2 py-0.5 rounded bg-[#1B1914] border border-[#E5C185]/30 text-[#E5C185]">
                          {row.kind}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4 font-mono-label text-[11px] text-[#E3DFD6] leading-relaxed">
                        {row.value}
                      </td>
                      <td className="py-3.5 text-[#A9A49B] leading-relaxed">{row.examTip}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#2A2A32] bg-[#141417] p-8 text-center text-xs text-[#9B978E]">
              No reference rows for this filter yet. Click “Run Deep AI Analysis” to extract formulas, processes, and rules.
            </div>
          )}
        </section>
      )}

      {/* PANEL 3: MISCONCEPTIONS & EXAM-TRAP RADAR */}
      {panel === 'traps' && (
        <section className="space-y-4">
          {analysis && analysis.misconceptions.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {analysis.misconceptions.map((item, idx) => (
                <article
                  key={idx}
                  className="rounded-2xl border border-[#232327] bg-[#111113] p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-label text-[10px] uppercase tracking-wider text-[#E5C185]">
                      Trap 0{idx + 1} · {item.topicTag}
                    </span>
                  </div>
                  <div className="rounded-xl border border-[#3B2424] bg-[#1A1212] p-3.5">
                    <div className="flex items-center gap-1.5 font-mono-label text-[10px] uppercase text-[#E57A6B] mb-1">
                      <AlertTriangle className="w-3 h-3" />
                      Common Mistake / Myth
                    </div>
                    <p className="text-xs text-[#E9DFDD] leading-relaxed">{item.myth}</p>
                  </div>
                  <div className="rounded-xl border border-[#223B2F] bg-[#111A15] p-3.5">
                    <div className="flex items-center gap-1.5 font-mono-label text-[10px] uppercase text-[#6CD4A0] mb-1">
                      <CheckCircle2 className="w-3 h-3" />
                      Verified Reality
                    </div>
                    <p className="text-xs text-[#E4EEE8] leading-relaxed">{item.reality}</p>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#232327] bg-[#111113] p-8 text-center text-xs text-[#9B978E]">
              No exam traps extracted yet. Click “Run Deep AI Analysis” above.
            </div>
          )}
        </section>
      )}

      {/* PANEL 4: COMPARE & CONTRAST MATRICES */}
      {panel === 'compare' && (
        <section className="space-y-5">
          {analysis && analysis.comparisons.length > 0 ? (
            analysis.comparisons.map((matrix) => (
              <article
                key={matrix.id}
                className="rounded-2xl border border-[#232327] bg-[#111113] p-5 sm:p-6 space-y-4"
              >
                <div>
                  <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
                    Side-by-Side Comparison Matrix
                  </span>
                  <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                    {matrix.title}
                  </h2>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#25252C] bg-[#141417] font-mono-label text-[11px] uppercase tracking-wider">
                        <th className="py-3 px-4 text-[#8E8A82]">Dimension</th>
                        <th className="py-3 px-4 text-[#E5C185]">{matrix.leftLabel}</th>
                        <th className="py-3 px-4 text-[#6CD4A0]">{matrix.rightLabel}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1E1E24] text-xs">
                      {matrix.rows.map((r, i) => (
                        <tr key={i} className="hover:bg-[#151519]">
                          <td className="py-3 px-4 font-medium text-[#F4F1EA]">{r.criterion}</td>
                          <td className="py-3 px-4 text-[#D8D3C8] leading-relaxed">{r.left}</td>
                          <td className="py-3 px-4 text-[#D8D3C8] leading-relaxed">{r.right}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            ))
          ) : (
            <div className="rounded-2xl border border-[#232327] bg-[#111113] p-8 text-center text-xs text-[#9B978E]">
              No comparison tables extracted yet. Click “Run Deep AI Analysis” above.
            </div>
          )}
        </section>
      )}

      {/* PANEL 5: CROSS-DOCUMENT INSTANT SEARCH & SOURCE READER */}
      {panel === 'search' && (
        <section className="rounded-2xl border border-[#232327] bg-[#111113] p-5 sm:p-6 space-y-5">
          <div>
            <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
              Instant Document Explorer
            </span>
            <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
              Search Across Notes, Glossary, Reference &amp; Source Text
            </h2>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-[#7E7A72] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search any term, equation, process, or phrase inside this document..."
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#282830] bg-[#141417] text-sm text-[#F4F1EA] placeholder:text-[#6E6A63] focus:outline-none focus:border-[#E5C185]/65"
            />
          </div>

          {searchQuery.trim() ? (
            <div className="space-y-2.5">
              <div className="font-mono-label text-[11px] text-[#8E8A82]">
                {searchMatches.length} {searchMatches.length === 1 ? 'match' : 'matches'} found
              </div>
              {searchMatches.map((m, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#222228] bg-[#141417] p-4 space-y-1"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono-label text-[10px] px-2 py-0.5 rounded bg-[#1B1914] text-[#E5C185]">
                      {m.source}
                    </span>
                    <span className="text-xs font-semibold text-[#F4F1EA]">{m.title}</span>
                  </div>
                  <p className="text-xs text-[#B5B0A6] leading-relaxed">{m.snippet}</p>
                </div>
              ))}
              {searchMatches.length === 0 && (
                <p className="text-xs text-[#8E8A82] py-4">
                  No exact matches for “{searchQuery}”. Try a shorter root word.
                </p>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-[#222228] bg-[#131316] p-4 space-y-2">
              <div className="flex items-center gap-1.5 font-mono-label text-[10px] uppercase tracking-wider text-[#E5C185]">
                <BookMarked className="w-3.5 h-3.5" />
                Extracted Source Excerpt Preview
              </div>
              <pre className="text-xs text-[#A9A49B] whitespace-pre-wrap font-sans leading-relaxed max-h-72 overflow-y-auto">
                {deck.sourceTextSnippet || 'No raw text excerpt stored for this deck.'}
              </pre>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
