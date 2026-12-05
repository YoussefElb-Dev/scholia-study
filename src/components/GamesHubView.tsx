import { useEffect, useMemo, useState } from 'react';
import { Check, Grid2x2, Link2, PenLine, RotateCcw, Timer, Trophy, X } from 'lucide-react';
import type { DeckProgress, GameKind, StudyDeck } from '../types/study';

interface GamesHubViewProps {
  deck: StudyDeck;
  progress: DeckProgress;
  onOpenLineMatch: () => void;
  onMarkClozeSolved: (id: string) => void;
  onRecordBlitzScore: (score: number) => void;
  onRecordMemoryMoves: (moves: number) => void;
}

export function GamesHubView({
  deck,
  progress,
  onOpenLineMatch,
  onMarkClozeSolved,
  onRecordBlitzScore,
  onRecordMemoryMoves,
}: GamesHubViewProps) {
  const [activeGame, setActiveGame] = useState<Exclude<GameKind, 'match'>>('cloze');

  return (
    <div className="space-y-6">
      {/* Game selector cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={onOpenLineMatch}
          className="text-left rounded-2xl border border-[#24242A] bg-[#111113] p-4 hover:border-[#E5C185]/50 transition-all cursor-pointer"
        >
          <Link2 className="w-4 h-4 text-[#E5C185] mb-2.5" />
          <div className="text-sm font-medium text-[#F4F1EA]">Line-Matching Diagram</div>
          <p className="text-[11px] text-[#8E8A82] mt-1">
            Draw smooth lines linking terms &amp; definitions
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
          <PenLine className="w-4 h-4 text-[#E5C185] mb-2.5" />
          <div className="text-sm font-medium text-[#F4F1EA]">Cloze Recall</div>
          <p className="text-[11px] text-[#8E8A82] mt-1">
            {progress.clozeSolvedIds.length}/{deck.clozeItems.length} statements completed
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
          <Timer className="w-4 h-4 text-[#E5C185] mb-2.5" />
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
          <Grid2x2 className="w-4 h-4 text-[#E5C185] mb-2.5" />
          <div className="text-sm font-medium text-[#F4F1EA]">Concept Memory Grid</div>
          <p className="text-[11px] text-[#8E8A82] mt-1">
            {progress.bestMemoryMoves ? `Best: ${progress.bestMemoryMoves} moves` : 'Pair hidden concept tiles'}
          </p>
        </button>
      </div>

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
