import { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Brain,
  Check,
  ClipboardList,
  Clock,
  FolderKanban,
  Grid2x2,
  Link2,
  ListOrdered,
  Loader2,
  Pause,
  PenLine,
  Play,
  RotateCcw,
  Sparkles,
  Timer,
  Trophy,
  X,
} from 'lucide-react';
import type { AiConfig, DeckProgress, FeynmanFeedback, GameKind, StudyDeck } from '../types/study';
import { gradeFeynmanApi } from '../lib/api';

interface GamesHubViewProps {
  deck: StudyDeck;
  progress: DeckProgress;
  aiConfig: AiConfig;
  onOpenLineMatch: () => void;
  onOpenPaperMatch: () => void;
  onOpenStoryTimeline: () => void;
  onMarkClozeSolved: (id: string) => void;
  onRecordBlitzScore: (score: number) => void;
  onRecordMemoryMoves: (moves: number) => void;
  onMarkSequenceSolved: (id: string) => void;
  onMarkSorterSolved: (id: string) => void;
  onRecordFeynmanScore: (promptKey: string, score: number) => void;
}

type InlineGame = Exclude<GameKind, 'match' | 'paper' | 'timeline'>;

export function GamesHubView({
  deck,
  progress,
  aiConfig,
  onOpenLineMatch,
  onOpenPaperMatch,
  onOpenStoryTimeline,
  onMarkClozeSolved,
  onRecordBlitzScore,
  onRecordMemoryMoves,
  onMarkSequenceSolved,
  onMarkSorterSolved,
  onRecordFeynmanScore,
}: GamesHubViewProps) {
  const [activeGame, setActiveGame] = useState<InlineGame>('sequence');

  const seqCount = deck.sequenceChallenges?.length ?? 0;
  const sortCount = deck.sortChallenges?.length ?? 0;
  const seqSolved = progress.sequenceSolvedIds?.length ?? 0;
  const sortSolved = progress.sorterSolvedIds?.length ?? 0;
  const feynmanScores = Object.values(progress.feynmanScores ?? {});
  const bestFeynman = feynmanScores.length ? Math.max(...feynmanScores) : null;

  return (
    <div className="space-y-6">
      {/* Built-in Pomodoro Focus Sprint Bar */}
      <PomodoroBar />

      {/* Featured AI Story Timeline Banner */}
      <button
        type="button"
        onClick={onOpenStoryTimeline}
        className="w-full text-left rounded-2xl border border-[#342F24] bg-gradient-to-r from-[#181612] via-[#141312] to-[#111113] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-[#E5C185] transition-all cursor-pointer"
      >
        <div className="flex items-start sm:items-center gap-3">
          <div className="w-10 h-10 rounded-xl border border-[#E5C185]/35 bg-[#1D1A13] flex items-center justify-center shrink-0">
            <Sparkles className="w-5 h-5 text-[#E5C185]" />
          </div>
          <div>
            <div className="text-sm font-semibold text-[#F4F1EA]">
              AI Interactive Story Timeline
            </div>
            <p className="text-xs text-[#9B978E] mt-0.5">
              Turn this lesson into an interactive multi-act story or analogy timeline with clickable vocab spotlights &amp; checkpoints.
            </p>
          </div>
        </div>
        <span className="font-mono-label text-xs px-3.5 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] font-semibold shrink-0 self-start sm:self-center">
          Open Story Mode
        </span>
      </button>

      {/* 8 Interactive Method Selector Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={onOpenPaperMatch}
          className="text-left rounded-2xl border border-[#24242A] bg-[#111113] p-4 hover:border-[#E5C185]/60 transition-all cursor-pointer"
        >
          <ClipboardList className="w-4 h-4 text-[#E5C185] mb-2" />
          <div className="text-sm font-medium text-[#F4F1EA]">Matching Paper</div>
          <p className="text-[11px] text-[#8E8A82] mt-1">
            Classic numbered words &amp; A–F letter definitions
          </p>
        </button>

        <button
          type="button"
          onClick={onOpenLineMatch}
          className="text-left rounded-2xl border border-[#24242A] bg-[#111113] p-4 hover:border-[#E5C185]/60 transition-all cursor-pointer"
        >
          <Link2 className="w-4 h-4 text-[#E5C185] mb-2" />
          <div className="text-sm font-medium text-[#F4F1EA]">Line Diagram</div>
          <p className="text-[11px] text-[#8E8A82] mt-1">
            Draw smooth bezier lines linking pairs
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveGame('sequence')}
          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            activeGame === 'sequence'
              ? 'border-[#E5C185]/70 bg-[#181613]'
              : 'border-[#24242A] bg-[#111113] hover:border-[#36363F]'
          }`}
        >
          <ListOrdered className="w-4 h-4 text-[#E5C185] mb-2" />
          <div className="text-sm font-medium text-[#F4F1EA]">Sequence Ordering</div>
          <p className="text-[11px] text-[#8E8A82] mt-1">
            {seqSolved}/{seqCount} process chains ordered
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveGame('sorter')}
          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            activeGame === 'sorter'
              ? 'border-[#E5C185]/70 bg-[#181613]'
              : 'border-[#24242A] bg-[#111113] hover:border-[#36363F]'
          }`}
        >
          <FolderKanban className="w-4 h-4 text-[#E5C185] mb-2" />
          <div className="text-sm font-medium text-[#F4F1EA]">Category Sorter</div>
          <p className="text-[11px] text-[#8E8A82] mt-1">
            {sortSolved}/{sortCount} classification drills
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveGame('feynman')}
          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            activeGame === 'feynman'
              ? 'border-[#E5C185]/70 bg-[#181613]'
              : 'border-[#24242A] bg-[#111113] hover:border-[#36363F]'
          }`}
        >
          <Brain className="w-4 h-4 text-[#E5C185] mb-2" />
          <div className="text-sm font-medium text-[#F4F1EA]">Feynman Studio</div>
          <p className="text-[11px] text-[#8E8A82] mt-1">
            {bestFeynman !== null ? `Best AI score: ${bestFeynman}%` : 'Teach it back & get AI graded'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveGame('cloze')}
          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            activeGame === 'cloze'
              ? 'border-[#E5C185]/70 bg-[#181613]'
              : 'border-[#24242A] bg-[#111113] hover:border-[#36363F]'
          }`}
        >
          <PenLine className="w-4 h-4 text-[#E5C185] mb-2" />
          <div className="text-sm font-medium text-[#F4F1EA]">Cloze Recall</div>
          <p className="text-[11px] text-[#8E8A82] mt-1">
            {progress.clozeSolvedIds.length}/{deck.clozeItems.length} blanks solved
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveGame('truefalse')}
          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            activeGame === 'truefalse'
              ? 'border-[#E5C185]/70 bg-[#181613]'
              : 'border-[#24242A] bg-[#111113] hover:border-[#36363F]'
          }`}
        >
          <Timer className="w-4 h-4 text-[#E5C185] mb-2" />
          <div className="text-sm font-medium text-[#F4F1EA]">True / False Blitz</div>
          <p className="text-[11px] text-[#8E8A82] mt-1">
            Best score: {progress.bestBlitzScore} pts
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveGame('memory')}
          className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
            activeGame === 'memory'
              ? 'border-[#E5C185]/70 bg-[#181613]'
              : 'border-[#24242A] bg-[#111113] hover:border-[#36363F]'
          }`}
        >
          <Grid2x2 className="w-4 h-4 text-[#E5C185] mb-2" />
          <div className="text-sm font-medium text-[#F4F1EA]">Memory Grid</div>
          <p className="text-[11px] text-[#8E8A82] mt-1">
            {progress.bestMemoryMoves ? `Best: ${progress.bestMemoryMoves} moves` : 'Pair hidden concept tiles'}
          </p>
        </button>
      </div>

      {/* Active Interactive Strategy Stage */}
      {activeGame === 'sequence' && (
        <SequenceOrderingGame
          deck={deck}
          solvedIds={progress.sequenceSolvedIds ?? []}
          onSolved={onMarkSequenceSolved}
        />
      )}
      {activeGame === 'sorter' && (
        <CategorySorterGame
          deck={deck}
          solvedIds={progress.sorterSolvedIds ?? []}
          onSolved={onMarkSorterSolved}
        />
      )}
      {activeGame === 'feynman' && (
        <FeynmanStudio
          deck={deck}
          aiConfig={aiConfig}
          scores={progress.feynmanScores ?? {}}
          onRecordScore={onRecordFeynmanScore}
        />
      )}
      {activeGame === 'cloze' && (
        <ClozeGame
          deck={deck}
          solvedIds={progress.clozeSolvedIds}
          onSolved={onMarkClozeSolved}
        />
      )}
      {activeGame === 'truefalse' && (
        <TrueFalseBlitz deck={deck} onFinish={onRecordBlitzScore} />
      )}
      {activeGame === 'memory' && (
        <MemoryGridGame deck={deck} onComplete={onRecordMemoryMoves} />
      )}
    </div>
  );
}

/* ---------------- POMODORO FOCUS TIMER ---------------- */
function PomodoroBar() {
  const [preset, setPreset] = useState<'25' | '50' | '5'>('25');
  const [seconds, setSeconds] = useState(25 * 60);
  const [running, setRunning] = useState(false);

  const totalSec = preset === '25' ? 25 * 60 : preset === '50' ? 50 * 60 : 5 * 60;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSeconds((s) => {
        if (s <= 1) {
          setRunning(false);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const switchPreset = (p: '25' | '50' | '5') => {
    setPreset(p);
    setRunning(false);
    setSeconds(p === '25' ? 25 * 60 : p === '50' ? 50 * 60 : 5 * 60);
  };

  const mm = String(Math.floor(seconds / 60)).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  const pct = Math.round(((totalSec - seconds) / totalSec) * 100);

  return (
    <div className="rounded-2xl border border-[#232327] bg-[#111113] px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <div className="w-8 h-8 rounded-lg border border-[#2C2922] bg-[#171613] flex items-center justify-center">
          <Clock className="w-4 h-4 text-[#E5C185]" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-mono-label text-[10px] uppercase tracking-wider text-[#E5C185]">
              Focus Sprint Timer
            </span>
            <span className="font-mono-label text-sm font-semibold text-[#F4F1EA]">
              {mm}:{ss}
            </span>
          </div>
          <div className="w-36 h-1 rounded-full bg-[#202026] mt-1 overflow-hidden">
            <div className="h-full bg-[#E5C185] transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {(['25', '50', '5'] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => switchPreset(p)}
            className={`px-2.5 py-1 rounded-lg border text-[11px] font-mono-label transition-colors cursor-pointer ${
              preset === p
                ? 'border-[#E5C185]/70 bg-[#1B1914] text-[#E5C185]'
                : 'border-[#25252C] bg-[#151518] text-[#8E8A82] hover:text-[#F4F1EA]'
            }`}
          >
            {p === '5' ? '5m Break' : `${p}m Sprint`}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setRunning((r) => !r)}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold cursor-pointer"
        >
          {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {running ? 'Pause' : 'Start'}
        </button>
        <button
          type="button"
          onClick={() => {
            setRunning(false);
            setSeconds(totalSec);
          }}
          className="p-1.5 rounded-lg border border-[#26262C] bg-[#151518] text-[#9B978E] hover:text-[#F4F1EA] cursor-pointer"
          aria-label="Reset timer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}

/* ---------------- SEQUENCE / PROCESS ORDERING ---------------- */
function SequenceOrderingGame({
  deck,
  solvedIds,
  onSolved,
}: {
  deck: StudyDeck;
  solvedIds: string[];
  onSolved: (id: string) => void;
}) {
  const challenges = deck.sequenceChallenges ?? [];
  const [idx, setIdx] = useState(0);
  const [checked, setChecked] = useState(false);
  const [order, setOrder] = useState<string[]>([]);

  const safeIdx = Math.min(idx, Math.max(0, challenges.length - 1));
  const challenge = challenges[safeIdx];

  useEffect(() => {
    if (!challenge) return;
    const arr = [...challenge.steps];
    // Deterministic non-identical shuffle
    let s = (safeIdx + 3) * 7919;
    for (let i = arr.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) % 4294967296;
      const j = s % (i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    if (arr.length > 1 && arr.every((st, i) => st === challenge.steps[i])) {
      arr.push(arr.shift() as string);
    }
    setOrder(arr);
    setChecked(false);
  }, [challenge, safeIdx, deck.id]);

  if (!challenge) {
    return (
      <div className="rounded-2xl border border-[#232327] bg-[#111113] p-8 text-center text-sm text-[#9B978E]">
        No sequence challenges yet. Open the Analysis tab and run Deep AI Analysis to synthesize sequence drills.
      </div>
    );
  }

  const moveStep = (from: number, to: number) => {
    if (to < 0 || to >= order.length) return;
    setChecked(false);
    setOrder((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  };

  const exactMatches = order.filter((step, i) => step === challenge.steps[i]).length;
  const allCorrect = exactMatches === challenge.steps.length && order.length > 0;

  const verify = () => {
    setChecked(true);
    if (allCorrect) onSolved(challenge.id);
  };

  return (
    <section className="rounded-2xl border border-[#232327] bg-[#111113] p-6 sm:p-8 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="font-mono-label text-[11px] uppercase tracking-wider text-[#E5C185]">
            Sequence &amp; Process Ordering · {safeIdx + 1} of {challenges.length}
          </span>
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F4F1EA] mt-1">
            {challenge.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#9B978E] mt-1">{challenge.prompt}</p>
        </div>
        {challenges.length > 1 && (
          <div className="flex items-center gap-1.5">
            {challenges.map((c, i) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setIdx(i)}
                className={`px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                  i === safeIdx
                    ? 'border-[#E5C185]/70 bg-[#1B1914] text-[#F4F1EA]'
                    : 'border-[#232329] bg-[#141417] text-[#8E8A82]'
                }`}
              >
                Chain {i + 1}
                {solvedIds.includes(c.id) && ' ✓'}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-2.5">
        {order.map((step, i) => {
          const isRightSpot = step === challenge.steps[i];
          let cls = 'border-[#25252C] bg-[#151519]';
          if (checked) {
            cls = isRightSpot
              ? 'border-[#6CD4A0]/60 bg-[#121D17]'
              : 'border-[#E57A6B]/60 bg-[#1D1313]';
          }
          return (
            <div
              key={step}
              className={`rounded-xl border px-4 py-3 flex items-center justify-between gap-3 transition-colors ${cls}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-[#1D1D23] border border-[#2D2D36] font-mono-label text-xs text-[#E5C185] flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <span className="text-sm text-[#F4F1EA] leading-snug">{step}</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={i === 0}
                  onClick={() => moveStep(i, i - 1)}
                  aria-label="Move step up"
                  className="p-1.5 rounded-lg border border-[#282830] bg-[#121215] text-[#D8D3C8] hover:border-[#E5C185]/50 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={i === order.length - 1}
                  onClick={() => moveStep(i, i + 1)}
                  aria-label="Move step down"
                  className="p-1.5 rounded-lg border border-[#282830] bg-[#121215] text-[#D8D3C8] hover:border-[#E5C185]/50 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="text-xs text-[#9B978E]">
          {checked ? (
            allCorrect ? (
              <span className="text-[#6CD4A0] font-medium">
                Exact sequence verified ({exactMatches}/{challenge.steps.length} steps in order).
              </span>
            ) : (
              <span className="text-[#E5C185]">
                {exactMatches}/{challenge.steps.length} steps in the right position. Adjust the coral rows and re-check.
              </span>
            )
          ) : (
            'Use the up/down arrows to arrange the steps from first to last.'
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setOrder([...challenge.steps]);
              setChecked(true);
            }}
            className="px-3 py-2 rounded-lg border border-[#2A2A32] bg-[#151518] text-xs text-[#D8D3C8] hover:border-[#E5C185]/50 cursor-pointer"
          >
            Show Key
          </button>
          <button
            type="button"
            onClick={verify}
            className="px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] cursor-pointer"
          >
            Verify Order
          </button>
        </div>
      </div>
    </section>
  );
}

/* ---------------- CATEGORY SORTER / CONCEPT BUCKETS ---------------- */
function CategorySorterGame({
  deck,
  solvedIds,
  onSolved,
}: {
  deck: StudyDeck;
  solvedIds: string[];
  onSolved: (id: string) => void;
}) {
  const challenges = deck.sortChallenges ?? [];
  const [cIdx, setCIdx] = useState(0);
  const [itemIdx, setItemIdx] = useState(0);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ ok: boolean; expected: string } | null>(null);

  const safeCIdx = Math.min(cIdx, Math.max(0, challenges.length - 1));
  const challenge = challenges[safeCIdx];

  useEffect(() => {
    setItemIdx(0);
    setAssignments({});
    setFeedback(null);
  }, [safeCIdx, deck.id]);

  if (!challenge || challenge.items.length === 0) {
    return (
      <div className="rounded-2xl border border-[#232327] bg-[#111113] p-8 text-center text-sm text-[#9B978E]">
        No category sorting challenges yet. Open Analysis and run Deep AI Analysis to synthesize classification drills.
      </div>
    );
  }

  const finished = Object.keys(assignments).length >= challenge.items.length;
  const currentItem = challenge.items[Math.min(itemIdx, challenge.items.length - 1)];
  const correctCount = challenge.items.filter((it) => assignments[it.id] === it.category).length;

  const handleChooseBucket = (bucket: string) => {
    if (finished || feedback) return;
    const ok = bucket === currentItem.category;
    const nextAssign = { ...assignments, [currentItem.id]: bucket };
    setAssignments(nextAssign);
    setFeedback({ ok, expected: currentItem.category });
    window.setTimeout(() => {
      setFeedback(null);
      if (itemIdx < challenge.items.length - 1) {
        setItemIdx((i) => i + 1);
      } else if (challenge.items.every((it) => nextAssign[it.id] === it.category)) {
        onSolved(challenge.id);
      }
    }, 700);
  };

  return (
    <section className="rounded-2xl border border-[#232327] bg-[#111113] p-6 sm:p-8 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <span className="font-mono-label text-[11px] uppercase tracking-wider text-[#E5C185]">
            Category Sorter · Concept Classification
          </span>
          <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F4F1EA] mt-1">
            {challenge.title}
          </h2>
          <p className="text-xs sm:text-sm text-[#9B978E] mt-1">{challenge.prompt}</p>
        </div>
        {challenges.length > 1 && (
          <div className="flex items-center gap-1.5">
            {challenges.map((c, i) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCIdx(i)}
                className={`px-3 py-1.5 rounded-lg border text-xs cursor-pointer ${
                  i === safeCIdx
                    ? 'border-[#E5C185]/70 bg-[#1B1914] text-[#F4F1EA]'
                    : 'border-[#232329] bg-[#141417] text-[#8E8A82]'
                }`}
              >
                Set {i + 1}
                {solvedIds.includes(c.id) && ' ✓'}
              </button>
            ))}
          </div>
        )}
      </div>

      {!finished ? (
        <div className="space-y-5">
          <div className="rounded-2xl border border-[#2D2A23] bg-[#161513] p-6 text-center space-y-2">
            <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#8E8A82]">
              Item {itemIdx + 1} of {challenge.items.length}
            </span>
            <p className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F4F1EA]">
              {currentItem.text}
            </p>
            {feedback && (
              <div
                className={`font-mono-label text-xs pt-1 ${
                  feedback.ok ? 'text-[#6CD4A0]' : 'text-[#E57A6B]'
                }`}
              >
                {feedback.ok ? 'Correct bucket!' : `Belongs in: ${feedback.expected}`}
              </div>
            )}
          </div>

          <div
            className={`grid gap-3 ${
              challenge.categories.length === 2 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-3'
            }`}
          >
            {challenge.categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => handleChooseBucket(cat)}
                className="rounded-xl border border-[#282830] bg-[#141418] px-4 py-4 text-sm font-medium text-[#F4F1EA] hover:border-[#E5C185] hover:bg-[#1A1813] transition-all cursor-pointer"
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-xl border border-[#E5C185]/45 bg-[#181612] p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                Sorted {correctCount} / {challenge.items.length} Correctly
              </div>
              <p className="text-xs text-[#9B978E]">
                Review the canonical bucket breakdown below.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setItemIdx(0);
                setAssignments({});
                setFeedback(null);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Sort Again
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {challenge.categories.map((cat) => (
              <div
                key={cat}
                className="rounded-xl border border-[#232329] bg-[#141417] p-4 space-y-2"
              >
                <div className="font-mono-label text-[11px] uppercase text-[#E5C185]">{cat}</div>
                {challenge.items
                  .filter((it) => it.category === cat)
                  .map((it) => {
                    const ok = assignments[it.id] === cat;
                    return (
                      <div
                        key={it.id}
                        className={`text-xs px-2.5 py-2 rounded-lg border flex items-center justify-between gap-2 ${
                          ok
                            ? 'border-[#253B30] bg-[#121C17] text-[#E3EFE8]'
                            : 'border-[#3E2626] bg-[#1D1313] text-[#F0DCD9]'
                        }`}
                      >
                        <span>{it.text}</span>
                        {ok ? (
                          <Check className="w-3.5 h-3.5 text-[#6CD4A0] shrink-0" />
                        ) : (
                          <X className="w-3.5 h-3.5 text-[#E57A6B] shrink-0" />
                        )}
                      </div>
                    );
                  })}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------------- FEYNMAN EXPLAIN-IT-BACK AI STUDIO ---------------- */
function FeynmanStudio({
  deck,
  aiConfig,
  scores,
  onRecordScore,
}: {
  deck: StudyDeck;
  aiConfig: AiConfig;
  scores: Record<string, number>;
  onRecordScore: (promptKey: string, score: number) => void;
}) {
  const prompts = useMemo(() => {
    if (deck.analysis?.feynmanPrompts?.length) return deck.analysis.feynmanPrompts;
    return deck.studyGuide.map(
      (s) => `Explain "${s.title}" in plain language as if teaching a classmate who missed lecture.`
    );
  }, [deck.analysis, deck.studyGuide]);

  const [selectedPromptIdx, setSelectedPromptIdx] = useState(0);
  const [explanation, setExplanation] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeynmanFeedback | null>(null);

  const safeIdx = Math.min(selectedPromptIdx, Math.max(0, prompts.length - 1));
  const activePrompt = prompts[safeIdx] ?? `Explain the core concepts of ${deck.title}.`;

  const handleGrade = async () => {
    if (explanation.trim().length < 15) {
      setError('Write at least 2–3 sentences explaining the concept before grading.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await gradeFeynmanApi(aiConfig, {
        deckTitle: deck.title,
        conceptPrompt: activePrompt,
        studentExplanation: explanation.trim(),
        sourceText:
          deck.sourceTextSnippet ||
          deck.studyGuide.map((s) => `${s.title}: ${s.summary} ${s.bullets.join(' ')}`).join('\n'),
      });
      setFeedback(res);
      onRecordScore(`p_${safeIdx}`, res.score);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Grading failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[#232327] bg-[#111113] p-6 sm:p-8 space-y-5">
      <div>
        <span className="font-mono-label text-[11px] uppercase tracking-wider text-[#E5C185]">
          Feynman Technique · Explain-It-Back AI Studio
        </span>
        <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F4F1EA] mt-1">
          Prove Mastery by Teaching It Simply
        </h2>
        <p className="text-xs sm:text-sm text-[#9B978E] mt-1">
          Select a prompt, explain the mechanism in your own words without peeking, and receive an instant AI mastery score with gap analysis.
        </p>
      </div>

      {/* Prompt picker */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
        {prompts.map((p, i) => {
          const prevScore = scores[`p_${i}`];
          return (
            <button
              key={i}
              type="button"
              onClick={() => {
                setSelectedPromptIdx(i);
                setFeedback(null);
                setError(null);
              }}
              className={`text-left rounded-xl border p-3.5 transition-all cursor-pointer ${
                i === safeIdx
                  ? 'border-[#E5C185]/70 bg-[#1B1914] text-[#F4F1EA]'
                  : 'border-[#232329] bg-[#141417] text-[#A9A49B] hover:border-[#3A3842]'
              }`}
            >
              <div className="flex items-center justify-between font-mono-label text-[10px] mb-1">
                <span className="text-[#E5C185]">PROMPT 0{i + 1}</span>
                {prevScore !== undefined && <span className="text-[#6CD4A0]">{prevScore}%</span>}
              </div>
              <p className="text-xs leading-snug line-clamp-3">{p}</p>
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-[#2A2822] bg-[#151412] p-4">
        <div className="font-mono-label text-[10px] uppercase text-[#E5C185] mb-1">Active Prompt</div>
        <p className="text-sm text-[#F4F1EA] font-medium leading-relaxed">{activePrompt}</p>
      </div>

      <textarea
        rows={5}
        value={explanation}
        onChange={(e) => setExplanation(e.target.value)}
        placeholder="Explain this clearly in your own words, including cause-and-effect steps and why it matters..."
        className="w-full rounded-xl border border-[#282830] bg-[#0E0E11] px-4 py-3 text-sm text-[#F4F1EA] placeholder:text-[#66625B] focus:outline-none focus:border-[#E5C185]/65"
      />

      {error && <p className="text-xs text-[#E57A6B]">{error}</p>}

      <div className="flex items-center justify-between gap-3">
        <span className="font-mono-label text-[11px] text-[#7E7A72]">
          {explanation.trim().split(/\s+/).filter(Boolean).length} words
        </span>
        <button
          type="button"
          disabled={loading}
          onClick={handleGrade}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] disabled:opacity-55 cursor-pointer"
        >
          {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {loading ? 'Evaluating Explanation...' : 'Grade My Explanation'}
        </button>
      </div>

      {feedback && (
        <div className="rounded-2xl border border-[#E5C185]/45 bg-[#161512] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="font-mono-label text-[10px] uppercase tracking-wider text-[#E5C185]">
                AI Feynman Evaluation
              </span>
              <h3 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
                {feedback.verdict} — {feedback.score}%
              </h3>
            </div>
            <div
              className={`px-3 py-1.5 rounded-xl font-mono-label text-sm font-semibold ${
                feedback.score >= 80
                  ? 'bg-[#6CD4A0]/15 text-[#6CD4A0] border border-[#6CD4A0]/40'
                  : 'bg-[#E5C185]/15 text-[#E5C185] border border-[#E5C185]/40'
              }`}
            >
              {feedback.score} / 100
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#23392E] bg-[#111A15] p-3.5 space-y-1.5">
              <div className="font-mono-label text-[10px] uppercase text-[#6CD4A0]">
                What You Nailed
              </div>
              {feedback.strengths.map((s, i) => (
                <p key={i} className="text-xs text-[#DFECE4] leading-relaxed">
                  • {s}
                </p>
              ))}
            </div>
            <div className="rounded-xl border border-[#3C2525] bg-[#1A1212] p-3.5 space-y-1.5">
              <div className="font-mono-label text-[10px] uppercase text-[#E57A6B]">
                Gaps &amp; Precision Upgrades
              </div>
              {feedback.gaps.map((g, i) => (
                <p key={i} className="text-xs text-[#F0DDD9] leading-relaxed">
                  • {g}
                </p>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#282722] bg-[#121214] p-3.5">
            <div className="font-mono-label text-[10px] uppercase text-[#E5C185] mb-1">
              Model Ideal Explanation
            </div>
            <p className="text-xs text-[#D8D3C8] leading-relaxed">{feedback.idealSummary}</p>
          </div>
        </div>
      )}
    </section>
  );
}

/* ---------------- CLOZE FILL-IN-THE-BLANK ---------------- */
function ClozeGame({
  deck,
  solvedIds,
  onSolved,
}: {
  deck: StudyDeck;
  solvedIds: string[];
  onSolved: (id: string) => void;
}) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const items = deck.clozeItems;
  const item = items[Math.min(idx, Math.max(0, items.length - 1))];

  const choices = useMemo(() => {
    if (!item) return [];
    return [...item.choices].sort((a, b) => a.localeCompare(b));
  }, [item]);

  if (!item) {
    return (
      <div className="rounded-2xl border border-[#232327] bg-[#111113] p-8 text-center text-sm text-[#9B978E]">
        No cloze recall items in this deck yet.
      </div>
    );
  }

  const isRight = picked?.toLowerCase() === item.answer.toLowerCase();

  return (
    <section className="rounded-2xl border border-[#232327] bg-[#111113] p-6 sm:p-8">
      <div className="flex items-center justify-between mb-4">
        <span className="font-mono-label text-[11px] uppercase tracking-wider text-[#E5C185]">
          Cloze Fill-in-the-Blank · {idx + 1} of {items.length}
        </span>
        <span className="font-mono-label text-xs text-[#9B978E]">
          {solvedIds.length}/{items.length} Solved
        </span>
      </div>

      <p className="font-editorial text-2xl sm:text-[28px] leading-snug text-[#F4F1EA] mb-6">
        {item.before}
        <span
          className={`inline-block mx-1.5 px-3 py-0.5 rounded-lg border font-sans text-lg align-baseline ${
            picked
              ? isRight
                ? 'border-[#6CD4A0]/60 bg-[#14201A] text-[#6CD4A0]'
                : 'border-[#E57A6B]/60 bg-[#221515] text-[#E57A6B]'
              : 'border-dashed border-[#E5C185]/60 bg-[#181612] text-[#E5C185]'
          }`}
        >
          {picked || '________'}
        </span>
        {item.after}
      </p>

      <p className="text-xs text-[#8E8A82] mb-5">Hint: {item.hint}</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        {choices.map((choice) => {
          const chosenThis = picked === choice;
          const correctChoice = choice.toLowerCase() === item.answer.toLowerCase();
          let cls = 'border-[#26262C] bg-[#151518] text-[#E8E4DC] hover:border-[#E5C185]/50';
          if (picked) {
            if (correctChoice) cls = 'border-[#6CD4A0]/70 bg-[#131F19] text-[#6CD4A0]';
            else if (chosenThis) cls = 'border-[#E57A6B]/70 bg-[#211414] text-[#E57A6B]';
            else cls = 'border-[#1E1E22] bg-[#111113] text-[#6E6A63]';
          }
          return (
            <button
              key={choice}
              type="button"
              onClick={() => {
                setPicked(choice);
                if (correctChoice) onSolved(item.id);
              }}
              className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition-all cursor-pointer ${cls}`}
            >
              {choice}
            </button>
          );
        })}
      </div>

      <div className="mt-6 flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            setPicked(null);
            setIdx((i) => (i - 1 + items.length) % items.length);
          }}
          className="px-3.5 py-2 rounded-lg border border-[#26262C] bg-[#151518] text-xs text-[#D8D4CB] hover:border-[#3D3C45] cursor-pointer"
        >
          Previous
        </button>
        <button
          type="button"
          onClick={() => {
            setPicked(null);
            setIdx((i) => (i + 1) % items.length);
          }}
          className="px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] cursor-pointer"
        >
          Next Statement
        </button>
      </div>
    </section>
  );
}

/* ---------------- TRUE / FALSE SPEED BLITZ ---------------- */
function TrueFalseBlitz({
  deck,
  onFinish,
}: {
  deck: StudyDeck;
  onFinish: (score: number) => void;
}) {
  const items = deck.trueFalseItems;
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [feedback, setFeedback] = useState<{ correct: boolean; explanation: string } | null>(null);
  const [finished, setFinished] = useState(false);

  const reset = () => {
    setIdx(0);
    setScore(0);
    setStreak(0);
    setFeedback(null);
    setFinished(false);
  };

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-[#232327] bg-[#111113] p-8 text-center text-sm text-[#9B978E]">
        No True/False statements in this deck yet.
      </div>
    );
  }

  const item = items[idx];

  const answer = (val: boolean) => {
    if (feedback) return;
    const ok = val === item.isTrue;
    const nextStreak = ok ? streak + 1 : 0;
    const nextScore = ok ? score + 100 + streak * 25 : score;
    setStreak(nextStreak);
    setScore(nextScore);
    setFeedback({ correct: ok, explanation: item.explanation });

    if (idx === items.length - 1) {
      onFinish(nextScore);
    }
  };

  const next = () => {
    setFeedback(null);
    if (idx < items.length - 1) {
      setIdx(idx + 1);
    } else {
      setFinished(true);
    }
  };

  if (finished) {
    return (
      <section className="rounded-2xl border border-[#E5C185]/40 bg-[#121213] p-8 text-center space-y-4">
        <Trophy className="w-8 h-8 text-[#E5C185] mx-auto" />
        <h2 className="font-editorial text-3xl font-semibold text-[#F4F1EA]">
          Blitz Complete — {score} pts
        </h2>
        <p className="text-sm text-[#9B978E]">
          You reviewed all {items.length} rapid-fire statements from {deck.title}.
        </p>
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Play Again
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-[#232327] bg-[#111113] p-6 sm:p-8">
      <div className="flex items-center justify-between mb-5">
        <span className="font-mono-label text-[11px] uppercase tracking-wider text-[#E5C185]">
          Statement {idx + 1} of {items.length}
        </span>
        <div className="flex items-center gap-3 font-mono-label text-xs">
          <span className="text-[#9B978E]">Streak: {streak}×</span>
          <span className="text-[#E5C185]">{score} pts</span>
        </div>
      </div>

      <p className="font-editorial text-2xl sm:text-3xl leading-snug text-[#F4F1EA] mb-6">
        “{item.statement}”
      </p>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          disabled={Boolean(feedback)}
          onClick={() => answer(true)}
          className="rounded-xl border border-[#283B32] bg-[#131C18] py-4 text-sm font-semibold text-[#6CD4A0] hover:bg-[#17251E] disabled:opacity-50 transition-colors cursor-pointer flex items-center justify-center gap-2"
        >
          <Check className="w-4 h-4" />
          True
        </button>
        <button
          type="button"
          disabled={Boolean(feedback)}
          onClick={() => answer(false)}
          className="rounded-xl border border-[#3E2626] bg-[#1C1414] py-4 text-sm font-semibold text-[#E57A6B] hover:bg-[#261919] disabled:opacity-50 transition-colors cursor-pointer flex items-center justify-center gap-2"
        >
          <X className="w-4 h-4" />
          False
        </button>
      </div>

      {feedback && (
        <div className="mt-5 rounded-xl border border-[#292826] bg-[#161513] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div
              className={`font-mono-label text-[11px] uppercase mb-1 ${
                feedback.correct ? 'text-[#6CD4A0]' : 'text-[#E57A6B]'
              }`}
            >
              {feedback.correct ? 'Exact Call' : `Actually ${item.isTrue ? 'True' : 'False'}`}
            </div>
            <p className="text-xs text-[#B5B0A6] leading-relaxed">{feedback.explanation}</p>
          </div>
          <button
            type="button"
            onClick={next}
            className="px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold shrink-0 cursor-pointer"
          >
            {idx < items.length - 1 ? 'Next' : 'Finish'}
          </button>
        </div>
      )}
    </section>
  );
}

/* ---------------- CONCEPT MEMORY GRID ---------------- */
interface MemoryTile {
  uid: string;
  pairId: string;
  kind: 'term' | 'clue';
  text: string;
}

function MemoryGridGame({
  deck,
  onComplete,
}: {
  deck: StudyDeck;
  onComplete: (moves: number) => void;
}) {
  const [seed, setSeed] = useState(1);
  const [openUids, setOpenUids] = useState<string[]>([]);
  const [solvedPairIds, setSolvedPairIds] = useState<string[]>([]);
  const [moves, setMoves] = useState(0);

  const tiles: MemoryTile[] = useMemo(() => {
    const raw: MemoryTile[] = [];
    deck.memoryPairs.slice(0, 6).forEach((p) => {
      raw.push({ uid: `${p.id}_t`, pairId: p.id, kind: 'term', text: p.term });
      raw.push({ uid: `${p.id}_c`, pairId: p.id, kind: 'clue', text: p.clue });
    });
    let s = seed * 9301 + 49297;
    for (let i = raw.length - 1; i > 0; i--) {
      s = (s * 1664525 + 1013904223) % 4294967296;
      const j = s % (i + 1);
      [raw[i], raw[j]] = [raw[j], raw[i]];
    }
    return raw;
  }, [deck.memoryPairs, seed]);

  useEffect(() => {
    setOpenUids([]);
    setSolvedPairIds([]);
    setMoves(0);
  }, [deck.id, seed]);

  const handleFlip = (tile: MemoryTile) => {
    if (openUids.length >= 2) return;
    if (openUids.includes(tile.uid) || solvedPairIds.includes(tile.pairId)) return;

    const nextOpen = [...openUids, tile.uid];
    setOpenUids(nextOpen);

    if (nextOpen.length === 2) {
      const nextMoves = moves + 1;
      setMoves(nextMoves);
      const first = tiles.find((t) => t.uid === nextOpen[0]);
      const second = tiles.find((t) => t.uid === nextOpen[1]);
      if (first && second && first.pairId === second.pairId && first.kind !== second.kind) {
        const nextSolved = [...solvedPairIds, first.pairId];
        setSolvedPairIds(nextSolved);
        setOpenUids([]);
        if (nextSolved.length === tiles.length / 2) {
          onComplete(nextMoves);
        }
      } else {
        window.setTimeout(() => setOpenUids([]), 800);
      }
    }
  };

  if (tiles.length < 4) {
    return (
      <div className="rounded-2xl border border-[#232327] bg-[#111113] p-8 text-center text-sm text-[#9B978E]">
        Not enough memory pairs in this deck yet.
      </div>
    );
  }

  const totalPairs = tiles.length / 2;
  const won = solvedPairIds.length === totalPairs;

  return (
    <section className="rounded-2xl border border-[#232327] bg-[#111113] p-5 sm:p-7">
      <div className="flex items-center justify-between mb-5">
        <div>
          <span className="font-mono-label text-[11px] uppercase tracking-wider text-[#E5C185]">
            Concept Memory Grid
          </span>
          <p className="text-xs text-[#9B978E] mt-0.5">
            Match each term tile with its corresponding clue tile.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-mono-label text-xs text-[#D8D4CB]">
            Moves: <span className="text-[#E5C185]">{moves}</span>
          </span>
          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#26262C] bg-[#151518] text-xs text-[#D8D4CB] hover:border-[#E5C185]/45 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restart
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {tiles.map((tile) => {
          const isSolved = solvedPairIds.includes(tile.pairId);
          const isOpen = openUids.includes(tile.uid) || isSolved;
          return (
            <button
              key={tile.uid}
              type="button"
              onClick={() => handleFlip(tile)}
              className={`min-h-[96px] rounded-xl border p-3.5 text-left transition-all flex flex-col justify-between cursor-pointer ${
                isSolved
                  ? 'border-[#E5C185]/60 bg-[#1B1813] text-[#F4F1EA]'
                  : isOpen
                    ? 'border-[#45434E] bg-[#19191E] text-[#F4F1EA]'
                    : 'border-[#232329] bg-[#141417] hover:border-[#3A3841] text-[#5B5852]'
              }`}
            >
              {isOpen ? (
                <>
                  <span className="font-mono-label text-[9px] uppercase tracking-wider text-[#E5C185]">
                    {tile.kind}
                  </span>
                  <span className="text-xs sm:text-[13px] font-medium leading-snug text-[#F4F1EA]">
                    {tile.text}
                  </span>
                </>
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <span className="font-editorial text-xl text-[#3E3B35]">S</span>
                </div>
              )}
            </button>
          );
        })}
      </div>

      {won && (
        <div className="mt-5 rounded-xl border border-[#E5C185]/45 bg-[#191713] p-4 flex items-center justify-between">
          <span className="text-sm text-[#F4F1EA]">
            Cleared all {totalPairs} pairs in {moves} moves.
          </span>
          <button
            type="button"
            onClick={() => setSeed((s) => s + 1)}
            className="px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold cursor-pointer"
          >
            Play Again
          </button>
        </div>
      )}
    </section>
  );
}
