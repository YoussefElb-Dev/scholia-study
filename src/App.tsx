import { useEffect, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Compass,
  FileText,
  Gamepad2,
  Home,
  Link2,
  ListChecks,
  MessageSquare,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  AiConfig,
  DeckProgress,
  StoryTimelineStyle,
  StudyDeck,
  StudyTab,
  TestAttemptReport,
} from './types/study';
import {
  defaultProgress,
  loadAiConfig,
  loadDecks,
  loadProgressMap,
  saveAiConfig,
  saveDecks,
  saveProgressMap,
} from './lib/storage';
import { analyzeDocumentApi, generateMoreApi, generateStoryTimelineApi } from './lib/api';
import { PracticeExamView } from './components/PracticeExamView';
import { StudyGuideView } from './components/StudyGuideView';
import { StoryTimelineView } from './components/StoryTimelineView';
import { DocumentAnalysisView } from './components/DocumentAnalysisView';
import { LineMatchView } from './components/LineMatchView';
import { FlashcardsView } from './components/FlashcardsView';
import { GamesHubView } from './components/GamesHubView';
import { MobileHomeView } from './components/MobileHomeView';
import { UploadModal } from './components/UploadModal';
import { SettingsModal } from './components/SettingsModal';
import { TutorDrawer } from './components/TutorDrawer';

const DESKTOP_TABS: Array<{ id: Exclude<StudyTab, 'home'>; label: string }> = [
  { id: 'guide', label: 'Study Guide' },
  { id: 'timeline', label: 'Story Timeline' },
  { id: 'analysis', label: 'Analysis' },
  { id: 'exam', label: 'Practice Exam' },
  { id: 'match', label: 'Matching' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'games', label: 'Study Lab' },
];

export default function App() {
  const [decks, setDecks] = useState<StudyDeck[]>(() => loadDecks());
  const [activeDeckId, setActiveDeckId] = useState<string>(() => loadDecks()[0]?.id ?? '');
  const [progressMap, setProgressMap] = useState<Record<string, DeckProgress>>(() =>
    loadProgressMap()
  );
  const [aiConfig, setAiConfig] = useState<AiConfig>(() => loadAiConfig());

  const [tab, setTab] = useState<StudyTab>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'home' : 'exam'
  );
  const [matchMode, setMatchMode] = useState<'diagram' | 'paper'>('diagram');
  const [deckMenuOpen, setDeckMenuOpen] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[] | undefined>(undefined);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [tutorOpen, setTutorOpen] = useState(false);
  const [tutorSeedPrompt, setTutorSeedPrompt] = useState<string | null>(null);
  const [generatingMoreKind, setGeneratingMoreKind] = useState<string | null>(null);
  const [isAnalyzingDoc, setIsAnalyzingDoc] = useState(false);
  const [isGeneratingTimeline, setIsGeneratingTimeline] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const activeDeck = decks.find((d) => d.id === activeDeckId) ?? decks[0];
  const activeProgress = progressMap[activeDeck.id] ?? defaultProgress();

  useEffect(() => {
    saveDecks(decks);
  }, [decks]);

  useEffect(() => {
    saveProgressMap(progressMap);
  }, [progressMap]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3800);
  };

  const updateProgress = (updater: (curr: DeckProgress) => DeckProgress) => {
    setProgressMap((prev) => {
      const curr = prev[activeDeck.id] ?? defaultProgress();
      return { ...prev, [activeDeck.id]: updater(curr) };
    });
  };

  const handleRecordTestReport = (report: TestAttemptReport) => {
    updateProgress((curr) => ({
      ...curr,
      testReports: [
        report,
        ...(curr.testReports ?? []).filter((r) => r.id !== report.id),
      ].slice(0, 50),
    }));
    showToast(
      `Saved Test Report #${report.attemptNumber} (${report.scorePct}% · ${report.correctCount}/${report.totalQuestions} right)`
    );
  };

  const handleAddCustomPair = (term: string, definition: string) => {
    const cleanTerm = term.trim();
    const cleanDef = definition.trim();
    if (!cleanTerm || !cleanDef) return;

    setDecks((prev) =>
      prev.map((d) => {
        if (d.id !== activeDeck.id) return d;
        const newPair = {
          id: `custom_pair_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          term: cleanTerm,
          definition: cleanDef,
        };
        const rounds = [...d.lineMatchRounds];
        if (rounds.length === 0) {
          rounds.push({
            id: `match_custom_${Date.now()}`,
            title: 'Round 1 — Custom & Extracted Terms',
            subtitle: 'Unlimited concept matching sheet.',
            pairs: [newPair],
          });
        } else {
          const lastIdx = rounds.length - 1;
          rounds[lastIdx] = {
            ...rounds[lastIdx],
            pairs: [...rounds[lastIdx].pairs, newPair],
          };
        }
        return { ...d, lineMatchRounds: rounds };
      })
    );
    showToast(`Added “${cleanTerm}” to unlimited matching pool.`);
  };

  const openMatchTab = (mode: 'diagram' | 'paper' = 'diagram') => {
    setMatchMode(mode);
    setTab('match');
  };

  const handleDeckCreated = (newDeck: StudyDeck) => {
    setDecks((prev) => [newDeck, ...prev]);
    setActiveDeckId(newDeck.id);
    setTab('exam');
    const totalMatchPairs = newDeck.lineMatchRounds.reduce((acc, r) => acc + r.pairs.length, 0);
    showToast(
      `Created “${newDeck.title}” (${newDeck.mcqs.length} questions · ${totalMatchPairs} matching terms)`
    );
  };

  const handleDeleteDeck = (deckId: string) => {
    if (decks.length <= 1) return;
    const remaining = decks.filter((d) => d.id !== deckId);
    setDecks(remaining);
    if (activeDeckId === deckId) {
      setActiveDeckId(remaining[0].id);
    }
  };

  const handleGenerateMore = async (kind: 'mcqs' | 'lineMatch' | 'flashcards') => {
    setGeneratingMoreKind(kind);
    try {
      const existing =
        kind === 'mcqs'
          ? activeDeck.mcqs.map((q) => q.question)
          : kind === 'lineMatch'
            ? activeDeck.lineMatchRounds.flatMap((r) => r.pairs.map((p) => p.term))
            : activeDeck.flashcards.map((f) => f.front);

      const sourceText =
        activeDeck.sourceTextSnippet ||
        activeDeck.studyGuide.map((s) => `${s.title}: ${s.summary}`).join('\n');

      const data = await generateMoreApi(aiConfig, {
        deckTitle: activeDeck.title,
        sourceText,
        kind,
        existingQuestions: existing,
      });

      setDecks((prev) =>
        prev.map((d) => {
          if (d.id !== activeDeck.id) return d;
          if (kind === 'mcqs' && data.mcqs?.length) {
            const stamped = data.mcqs.map((q, i) => ({ ...q, id: `q_${Date.now()}_${i}` }));
            return { ...d, mcqs: [...d.mcqs, ...stamped] };
          }
          if (kind === 'lineMatch' && data.round?.pairs?.length) {
            const round = {
              ...data.round,
              id: `match_${Date.now()}`,
              pairs: data.round.pairs.map((p, i) => ({ ...p, id: `pm_${Date.now()}_${i}` })),
            };
            return { ...d, lineMatchRounds: [...d.lineMatchRounds, round] };
          }
          if (kind === 'flashcards' && data.flashcards?.length) {
            const stamped = data.flashcards.map((c, i) => ({ ...c, id: `fc_${Date.now()}_${i}` }));
            return { ...d, flashcards: [...d.flashcards, ...stamped] };
          }
          return d;
        })
      );
      showToast('Added fresh AI-generated practice material.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not expand deck.');
    } finally {
      setGeneratingMoreKind(null);
    }
  };

  const handleGenerateStoryTimeline = async (
    style: StoryTimelineStyle,
    customTheme?: string
  ) => {
    setIsGeneratingTimeline(true);
    try {
      const vocabSet = new Set<string>();
      activeDeck.studyGuide.forEach((s) =>
        s.keyTerms.forEach((kt) => vocabSet.add(kt.term))
      );
      activeDeck.lineMatchRounds.forEach((r) =>
        r.pairs.forEach((p) => vocabSet.add(p.term))
      );
      const sourceText =
        activeDeck.sourceTextSnippet ||
        activeDeck.studyGuide
          .map((s) => `${s.title}: ${s.summary}\n${s.bullets.join('\n')}`)
          .join('\n\n');

      const result = await generateStoryTimelineApi(aiConfig, {
        deckTitle: activeDeck.title,
        sourceText,
        vocabTerms: Array.from(vocabSet).slice(0, 14),
        style,
        customTheme,
      });

      setDecks((prev) =>
        prev.map((d) =>
          d.id === activeDeck.id ? { ...d, storyTimeline: result.timeline } : d
        )
      );
      showToast(`Generated “${result.timeline.title}” story timeline.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Story timeline generation failed.');
    } finally {
      setIsGeneratingTimeline(false);
    }
  };

  const handleRunDeepAnalysis = async () => {
    setIsAnalyzingDoc(true);
    try {
      const sourceText =
        activeDeck.sourceTextSnippet ||
        activeDeck.studyGuide
          .map((s) => `${s.title}: ${s.summary}\n${s.bullets.join('\n')}`)
          .join('\n\n');
      const result = await analyzeDocumentApi(aiConfig, {
        deckTitle: activeDeck.title,
        sourceText,
      });
      setDecks((prev) =>
        prev.map((d) => {
          if (d.id !== activeDeck.id) return d;
          return {
            ...d,
            analysis: result.analysis,
            sequenceChallenges:
              result.sequenceChallenges.length > 0
                ? result.sequenceChallenges
                : d.sequenceChallenges,
            sortChallenges:
              result.sortChallenges.length > 0 ? result.sortChallenges : d.sortChallenges,
          };
        })
      );
      showToast('Deep document analysis & interactive drills updated.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Document analysis failed.');
    } finally {
      setIsAnalyzingDoc(false);
    }
  };

  const primaryFileName = activeDeck.sources[0]?.name ?? `${activeDeck.title}.pdf`;

  return (
    <div className="min-h-screen bg-[#0B0B0C] text-[#F4F1EA] flex flex-col">
      {/* Top Editorial Header (Design B) */}
      <header className="no-print sticky top-0 z-30 bg-[#0B0B0C]/92 backdrop-blur-md border-b border-[#1D1D21] safe-top">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          {/* Wordmark */}
          <button
            type="button"
            onClick={() => setTab(window.innerWidth < 768 ? 'home' : 'exam')}
            className="font-editorial text-2xl sm:text-[26px] font-semibold tracking-[0.06em] text-[#F4F1EA] hover:text-[#E5C185] transition-colors cursor-pointer"
          >
            SCHOLIA
          </button>

          {/* Center Document Pill + Champagne Upload CTA (PC & Tablet) */}
          <div className="hidden md:flex items-center gap-2 relative">
            <div className="flex items-center rounded-xl border border-[#25252B] bg-[#141417] p-1 pl-3 gap-2">
              <button
                type="button"
                onClick={() => setDeckMenuOpen((o) => !o)}
                className="flex items-center gap-2 text-xs text-[#E8E4DC] hover:text-[#E5C185] transition-colors max-w-[230px] cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5 text-[#E5C185] shrink-0" />
                <span className="truncate">{primaryFileName}</span>
                <ChevronDown className="w-3.5 h-3.5 text-[#8E8A82] shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingFiles(undefined);
                  setUploadOpen(true);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] transition-colors cursor-pointer"
              >
                Upload
              </button>
            </div>

            {deckMenuOpen && (
              <div className="absolute top-12 left-0 w-72 rounded-xl border border-[#2A2A31] bg-[#131316] shadow-2xl p-1.5 z-40">
                <div className="px-2.5 py-1.5 font-mono-label text-[10px] uppercase tracking-wider text-[#7E7A72]">
                  Your Study Decks ({decks.length})
                </div>
                <div className="max-h-64 overflow-y-auto space-y-1">
                  {decks.map((d) => (
                    <div
                      key={d.id}
                      className={`flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-xs transition-colors ${
                        d.id === activeDeck.id
                          ? 'bg-[#1D1B16] text-[#E5C185]'
                          : 'text-[#D8D3C8] hover:bg-[#1A1A1F]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveDeckId(d.id);
                          setDeckMenuOpen(false);
                        }}
                        className="text-left truncate flex-1 cursor-pointer"
                      >
                        <div className="font-medium truncate">{d.title}</div>
                        <div className="text-[10px] text-[#8E8A82] truncate">
                          {d.sources[0]?.name ?? d.subject} · {d.mcqs.length} Qs
                        </div>
                      </button>
                      {decks.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteDeck(d.id)}
                          className="text-[#6E6A63] hover:text-[#E57A6B] p-1 cursor-pointer"
                          aria-label={`Delete ${d.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Utility Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setPendingFiles(undefined);
                setUploadOpen(true);
              }}
              className="md:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Upload
            </button>
            <button
              type="button"
              onClick={() => setTutorOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#26262C] bg-[#141417] text-xs text-[#D8D3C8] hover:border-[#E5C185]/50 transition-colors cursor-pointer"
              title="Ask AI Tutor"
            >
              <MessageSquare className="w-3.5 h-3.5 text-[#E5C185]" />
              <span className="hidden sm:inline">Tutor</span>
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="w-9 h-9 rounded-full border border-[#292930] bg-[#16161A] hover:border-[#E5C185]/60 flex items-center justify-center text-[#E5E1D8] transition-colors cursor-pointer"
              aria-label="AI & Gemini API Settings"
              title="Gemini API & Model Settings"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Desktop Centered Editorial Tab Bar */}
        <nav className="hidden md:flex items-center justify-center gap-7 border-t border-[#18181C] px-6">
          {DESKTOP_TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`relative py-3 text-[13px] font-medium transition-colors cursor-pointer ${
                  active ? 'text-[#F4F1EA]' : 'text-[#8E8A82] hover:text-[#D8D3C8]'
                }`}
              >
                {t.label}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#E5C185]" />
                )}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-7 pb-24 md:pb-10">
        {tab === 'home' && (
          <MobileHomeView
            decks={decks}
            activeDeck={activeDeck}
            progressMap={progressMap}
            onSelectDeck={(id) => setActiveDeckId(id)}
            onDeleteDeck={handleDeleteDeck}
            onNavigateTab={(next, mMode) => {
              if (mMode) setMatchMode(mMode);
              setTab(next);
            }}
            onOpenUpload={(incoming) => {
              setPendingFiles(incoming);
              setUploadOpen(true);
            }}
          />
        )}

        {tab === 'exam' && (
          <PracticeExamView
            deck={activeDeck}
            progress={activeProgress}
            onSelectAnswer={(qId, optIdx) =>
              updateProgress((curr) => ({
                ...curr,
                mcqAnswers: { ...curr.mcqAnswers, [qId]: optIdx },
              }))
            }
            onToggleBookmark={(qId) =>
              updateProgress((curr) => {
                const list = curr.mcqBookmarks ?? [];
                return {
                  ...curr,
                  mcqBookmarks: list.includes(qId)
                    ? list.filter((id) => id !== qId)
                    : [...list, qId],
                };
              })
            }
            onSetConfidence={(qId, level) =>
              updateProgress((curr) => ({
                ...curr,
                mcqConfidence: { ...(curr.mcqConfidence ?? {}), [qId]: level },
              }))
            }
            onResetExam={() =>
              updateProgress((curr) => ({ ...curr, mcqAnswers: {}, mcqConfidence: {} }))
            }
            onToggleSectionMastery={(secId) =>
              updateProgress((curr) => {
                const exists = curr.masteredSectionIds.includes(secId);
                return {
                  ...curr,
                  masteredSectionIds: exists
                    ? curr.masteredSectionIds.filter((id) => id !== secId)
                    : [...curr.masteredSectionIds, secId],
                };
              })
            }
            onOpenFullGuide={() => setTab('guide')}
            onAskTutorAbout={(prompt) => {
              setTutorSeedPrompt(prompt);
              setTutorOpen(true);
            }}
            onGenerateMoreMcqs={() => handleGenerateMore('mcqs')}
            isGeneratingMore={generatingMoreKind === 'mcqs'}
            onRecordTestReport={handleRecordTestReport}
          />
        )}

        {tab === 'guide' && (
          <StudyGuideView
            deck={activeDeck}
            progress={activeProgress}
            onToggleSectionMastery={(secId) =>
              updateProgress((curr) => {
                const exists = curr.masteredSectionIds.includes(secId);
                return {
                  ...curr,
                  masteredSectionIds: exists
                    ? curr.masteredSectionIds.filter((id) => id !== secId)
                    : [...curr.masteredSectionIds, secId],
                };
              })
            }
            onSaveCornellDraft={(text) =>
              updateProgress((curr) => ({ ...curr, cornellSummaryDraft: text }))
            }
            onAskTutorAbout={(prompt) => {
              setTutorSeedPrompt(prompt);
              setTutorOpen(true);
            }}
            onJumpToExam={() => setTab('exam')}
            onJumpToMatch={(mode) => openMatchTab(mode ?? 'diagram')}
            onJumpToAnalysis={() => setTab('analysis')}
            onJumpToTimeline={() => setTab('timeline')}
          />
        )}

        {tab === 'timeline' && (
          <StoryTimelineView
            deck={activeDeck}
            progress={activeProgress}
            isGenerating={isGeneratingTimeline}
            onGenerateTimeline={handleGenerateStoryTimeline}
            onCompleteBeat={(beatId) =>
              updateProgress((curr) => {
                const list = curr.completedTimelineBeats ?? [];
                return {
                  ...curr,
                  completedTimelineBeats: list.includes(beatId) ? list : [...list, beatId],
                };
              })
            }
            onAskTutorAbout={(prompt) => {
              setTutorSeedPrompt(prompt);
              setTutorOpen(true);
            }}
          />
        )}

        {tab === 'analysis' && (
          <DocumentAnalysisView
            deck={activeDeck}
            onRunDeepAnalysis={handleRunDeepAnalysis}
            isAnalyzing={isAnalyzingDoc}
            onAskTutorAbout={(prompt) => {
              setTutorSeedPrompt(prompt);
              setTutorOpen(true);
            }}
          />
        )}

        {tab === 'match' && (
          <LineMatchView
            deck={activeDeck}
            progress={activeProgress}
            initialMode={matchMode}
            onRoundComplete={(roundId) =>
              updateProgress((curr) => ({
                ...curr,
                completedMatchRounds: curr.completedMatchRounds.includes(roundId)
                  ? curr.completedMatchRounds
                  : [...curr.completedMatchRounds, roundId],
              }))
            }
            onPaperRoundComplete={(roundId) =>
              updateProgress((curr) => {
                const list = curr.completedPaperRounds ?? [];
                return {
                  ...curr,
                  completedPaperRounds: list.includes(roundId) ? list : [...list, roundId],
                };
              })
            }
            onGenerateMoreRound={() => handleGenerateMore('lineMatch')}
            isGeneratingMore={generatingMoreKind === 'lineMatch'}
            onAddCustomPair={handleAddCustomPair}
            onRecordTestReport={handleRecordTestReport}
          />
        )}

        {tab === 'flashcards' && (
          <FlashcardsView
            deck={activeDeck}
            progress={activeProgress}
            onRateCard={(cardId, rating) =>
              updateProgress((curr) => ({
                ...curr,
                flashcardRatings: { ...curr.flashcardRatings, [cardId]: rating },
              }))
            }
            onGenerateMoreCards={() => handleGenerateMore('flashcards')}
            isGeneratingMore={generatingMoreKind === 'flashcards'}
          />
        )}

        {tab === 'games' && (
          <GamesHubView
            deck={activeDeck}
            progress={activeProgress}
            aiConfig={aiConfig}
            onOpenLineMatch={() => openMatchTab('diagram')}
            onOpenPaperMatch={() => openMatchTab('paper')}
            onOpenStoryTimeline={() => setTab('timeline')}
            onMarkClozeSolved={(id) =>
              updateProgress((curr) => ({
                ...curr,
                clozeSolvedIds: curr.clozeSolvedIds.includes(id)
                  ? curr.clozeSolvedIds
                  : [...curr.clozeSolvedIds, id],
              }))
            }
            onRecordBlitzScore={(score) =>
              updateProgress((curr) => ({
                ...curr,
                bestBlitzScore: Math.max(curr.bestBlitzScore, score),
              }))
            }
            onRecordMemoryMoves={(moves) =>
              updateProgress((curr) => ({
                ...curr,
                bestMemoryMoves:
                  curr.bestMemoryMoves === null ? moves : Math.min(curr.bestMemoryMoves, moves),
              }))
            }
            onMarkSequenceSolved={(id) =>
              updateProgress((curr) => {
                const list = curr.sequenceSolvedIds ?? [];
                return {
                  ...curr,
                  sequenceSolvedIds: list.includes(id) ? list : [...list, id],
                };
              })
            }
            onMarkSorterSolved={(id) =>
              updateProgress((curr) => {
                const list = curr.sorterSolvedIds ?? [];
                return {
                  ...curr,
                  sorterSolvedIds: list.includes(id) ? list : [...list, id],
                };
              })
            }
            onRecordFeynmanScore={(promptKey, score) =>
              updateProgress((curr) => ({
                ...curr,
                feynmanScores: {
                  ...(curr.feynmanScores ?? {}),
                  [promptKey]: Math.max(curr.feynmanScores?.[promptKey] ?? 0, score),
                },
              }))
            }
          />
        )}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav className="no-print md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0D0D0F]/95 backdrop-blur-md border-t border-[#1F1F25] safe-bottom">
        <div className="grid grid-cols-6 h-15 px-1">
          {([
            { id: 'home', label: 'Hub', Icon: Home },
            { id: 'guide', label: 'Guide', Icon: BookOpen },
            { id: 'timeline', label: 'Story', Icon: Compass },
            { id: 'exam', label: 'Exam', Icon: ListChecks },
            { id: 'match', label: 'Match', Icon: Link2 },
            { id: 'games', label: 'Lab', Icon: Gamepad2 },
          ] as const).map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  active ? 'text-[#E5C185]' : 'text-[#7E7A72]'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="text-[10px] font-medium">{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Toast Notification */}
      {toast && (
        <div className="no-print fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl border border-[#E5C185]/45 bg-[#171613] text-xs text-[#F4F1EA] shadow-2xl">
          {toast}
        </div>
      )}

      {/* Modals & Tutor Drawer */}
      <UploadModal
        open={uploadOpen}
        initialFiles={pendingFiles}
        aiConfig={aiConfig}
        onClose={() => {
          setUploadOpen(false);
          setPendingFiles(undefined);
        }}
        onDeckCreated={handleDeckCreated}
      />

      <SettingsModal
        open={settingsOpen}
        config={aiConfig}
        onSave={(cfg) => {
          setAiConfig(cfg);
          saveAiConfig(cfg);
          showToast('Saved Gemini AI settings.');
        }}
        onClose={() => setSettingsOpen(false)}
      />

      <TutorDrawer
        open={tutorOpen}
        deck={activeDeck}
        aiConfig={aiConfig}
        seedPrompt={tutorSeedPrompt}
        onClearSeedPrompt={() => setTutorSeedPrompt(null)}
        onClose={() => setTutorOpen(false)}
      />
    </div>
  );
}
