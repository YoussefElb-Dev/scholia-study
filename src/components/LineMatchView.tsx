import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ClipboardList,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  Printer,
  RotateCcw,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import type { DeckProgress, LineMatchPair, LineMatchRound, StudyDeck } from '../types/study';

interface LineMatchViewProps {
  deck: StudyDeck;
  progress: DeckProgress;
  initialMode?: 'diagram' | 'paper';
  onRoundComplete: (roundId: string) => void;
  onPaperRoundComplete: (roundId: string) => void;
  onGenerateMoreRound: () => Promise<void>;
  isGeneratingMore: boolean;
}

interface Point {
  x: number;
  y: number;
}

interface LineCoords {
  id: string;
  from: Point;
  to: Point;
  state: 'correct' | 'wrong';
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function bezierPath(a: Point, b: Point): string {
  const dx = Math.max(48, Math.abs(b.x - a.x) * 0.48);
  return `M ${a.x} ${a.y} C ${a.x + dx} ${a.y}, ${b.x - dx} ${b.y}, ${b.x} ${b.y}`;
}

export function LineMatchView({
  deck,
  progress,
  initialMode = 'diagram',
  onRoundComplete,
  onPaperRoundComplete,
  onGenerateMoreRound,
  isGeneratingMore,
}: LineMatchViewProps) {
  const [mode, setMode] = useState<'diagram' | 'paper'>(initialMode);
  const [roundIdx, setRoundIdx] = useState(0);
  const [shuffleSeed, setShuffleSeed] = useState(17);

  // Diagram mode state
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<Record<string, string>>({});
  const [wrongAttempt, setWrongAttempt] = useState<{ leftId: string; rightId: string } | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [draggingFromId, setDraggingFromId] = useState<string | null>(null);
  const [pointerPos, setPointerPos] = useState<Point | null>(null);
  const [lines, setLines] = useState<LineCoords[]>([]);
  const [activeAnchor, setActiveAnchor] = useState<Point | null>(null);

  // Exam-Paper Letter Match state
  const [paperAnswers, setPaperAnswers] = useState<Record<string, string>>({});
  const [activePaperTermId, setActivePaperTermId] = useState<string | null>(null);
  const [paperGraded, setPaperGraded] = useState(false);
  const [showKey, setShowKey] = useState(false);
  const [useCombinedSheet, setUseCombinedSheet] = useState(false);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const leftAnchorRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const rightAnchorRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const rightCardRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const rounds = deck.lineMatchRounds;
  const safeRoundIdx = Math.min(roundIdx, Math.max(0, rounds.length - 1));
  const selectedRound = rounds[safeRoundIdx];

  const combinedRound: LineMatchRound | null = useMemo(() => {
    if (rounds.length < 2) return null;
    const seen = new Set<string>();
    const merged: LineMatchPair[] = [];
    rounds.forEach((r) => {
      r.pairs.forEach((p) => {
        const key = p.term.toLowerCase();
        if (!seen.has(key) && merged.length < 12) {
          seen.add(key);
          merged.push(p);
        }
      });
    });
    return {
      id: `combined_${deck.id}`,
      title: `${deck.title} — Comprehensive Matching Sheet`,
      subtitle: 'All vocabulary terms & definitions across rounds combined on one exam paper.',
      pairs: merged,
    };
  }, [rounds, deck.id, deck.title]);

  const currentRound = mode === 'paper' && useCombinedSheet && combinedRound ? combinedRound : selectedRound;

  const leftItems: LineMatchPair[] = useMemo(
    () => (currentRound ? currentRound.pairs : []),
    [currentRound]
  );
  const rightItems: LineMatchPair[] = useMemo(() => {
    if (!currentRound) return [];
    const shuffled = deterministicShuffle(currentRound.pairs, shuffleSeed + safeRoundIdx * 31);
    if (
      shuffled.length > 1 &&
      shuffled.every((item, idx) => item.id === currentRound.pairs[idx]?.id)
    ) {
      return [...shuffled.slice(1), shuffled[0]];
    }
    return shuffled;
  }, [currentRound, shuffleSeed, safeRoundIdx]);

  // Map pairId -> assigned letter in definition bank (A, B, C...)
  const letterByPairId = useMemo(() => {
    const map: Record<string, string> = {};
    rightItems.forEach((item, idx) => {
      map[item.id] = ALPHABET[idx] ?? String(idx + 1);
    });
    return map;
  }, [rightItems]);

  const validLetters = useMemo(
    () => rightItems.map((_, idx) => ALPHABET[idx] ?? String(idx + 1)),
    [rightItems]
  );

  useEffect(() => {
    setSelectedLeftId(null);
    setMatchedIds({});
    setWrongAttempt(null);
    setMistakes(0);
    setDraggingFromId(null);
    setPointerPos(null);
    setPaperAnswers({});
    setActivePaperTermId(null);
    setPaperGraded(false);
    setShowKey(false);
  }, [deck.id, safeRoundIdx, shuffleSeed, useCombinedSheet]);

  const computeCoords = useCallback(() => {
    const board = boardRef.current;
    if (!board) return;
    const rect = board.getBoundingClientRect();
    const nextLines: LineCoords[] = [];

    Object.entries(matchedIds).forEach(([leftId, rightId]) => {
      const lEl = leftAnchorRefs.current[leftId];
      const rEl = rightAnchorRefs.current[rightId];
      if (!lEl || !rEl) return;
      const lr = lEl.getBoundingClientRect();
      const rr = rEl.getBoundingClientRect();
      nextLines.push({
        id: `m_${leftId}_${rightId}`,
        from: { x: lr.left - rect.left + lr.width / 2, y: lr.top - rect.top + lr.height / 2 },
        to: { x: rr.left - rect.left + rr.width / 2, y: rr.top - rect.top + rr.height / 2 },
        state: 'correct',
      });
    });

    if (wrongAttempt) {
      const lEl = leftAnchorRefs.current[wrongAttempt.leftId];
      const rEl = rightAnchorRefs.current[wrongAttempt.rightId];
      if (lEl && rEl) {
        const lr = lEl.getBoundingClientRect();
        const rr = rEl.getBoundingClientRect();
        nextLines.push({
          id: `w_${wrongAttempt.leftId}_${wrongAttempt.rightId}`,
          from: { x: lr.left - rect.left + lr.width / 2, y: lr.top - rect.top + lr.height / 2 },
          to: { x: rr.left - rect.left + rr.width / 2, y: rr.top - rect.top + rr.height / 2 },
          state: 'wrong',
        });
      }
    }

    if (draggingFromId) {
      const lEl = leftAnchorRefs.current[draggingFromId];
      if (lEl) {
        const lr = lEl.getBoundingClientRect();
        setActiveAnchor({
          x: lr.left - rect.left + lr.width / 2,
          y: lr.top - rect.top + lr.height / 2,
        });
      }
    } else {
      setActiveAnchor(null);
    }

    setLines(nextLines);
  }, [matchedIds, wrongAttempt, draggingFromId]);

  useLayoutEffect(() => {
    if (mode !== 'diagram') return;
    computeCoords();
    const board = boardRef.current;
    if (!board) return;
    const ro = new ResizeObserver(() => computeCoords());
    ro.observe(board);
    window.addEventListener('resize', computeCoords);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', computeCoords);
    };
  }, [computeCoords, leftItems, rightItems, mode]);

  const attemptMatch = useCallback(
    (leftId: string, rightId: string) => {
      if (matchedIds[leftId]) return;
      if (Object.values(matchedIds).includes(rightId)) return;

      if (leftId === rightId) {
        const updated = { ...matchedIds, [leftId]: rightId };
        setMatchedIds(updated);
        setSelectedLeftId(null);
        setWrongAttempt(null);
        if (currentRound && Object.keys(updated).length === currentRound.pairs.length) {
          onRoundComplete(currentRound.id);
        }
      } else {
        setMistakes((m) => m + 1);
        setWrongAttempt({ leftId, rightId });
        setSelectedLeftId(null);
        window.setTimeout(() => {
          setWrongAttempt((curr) =>
            curr && curr.leftId === leftId && curr.rightId === rightId ? null : curr
          );
        }, 680);
      }
    },
    [matchedIds, currentRound, onRoundComplete]
  );

  const handleLeftPointerDown = (e: React.PointerEvent, id: string) => {
    if (matchedIds[id]) return;
    const board = boardRef.current;
    if (!board) return;
    const rect = board.getBoundingClientRect();
    setDraggingFromId(id);
    setSelectedLeftId(id);
    setPointerPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
  };

  useEffect(() => {
    if (!draggingFromId) return;

    const handleMove = (e: PointerEvent) => {
      const board = boardRef.current;
      if (!board) return;
      const rect = board.getBoundingClientRect();
      setPointerPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
    };

    const handleUp = (e: PointerEvent) => {
      let hitRightId: string | null = null;
      for (const [rId, el] of Object.entries(rightCardRefs.current)) {
        if (!el) continue;
        const box = el.getBoundingClientRect();
        if (
          e.clientX >= box.left - 14 &&
          e.clientX <= box.right + 14 &&
          e.clientY >= box.top - 8 &&
          e.clientY <= box.bottom + 8
        ) {
          hitRightId = rId;
          break;
        }
      }
      if (hitRightId) {
        attemptMatch(draggingFromId, hitRightId);
      }
      setDraggingFromId(null);
      setPointerPos(null);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
    };
  }, [draggingFromId, attemptMatch]);

  if (!currentRound) {
    return (
      <div className="rounded-2xl border border-[#232327] bg-[#111113] p-8 text-center text-sm text-[#9B978E]">
        No matching rounds available for this deck yet.
      </div>
    );
  }

  const totalPairs = currentRound.pairs.length;
  const matchedCount = Object.keys(matchedIds).length;
  const isDiagramComplete = matchedCount === totalPairs;

  // Paper worksheet helpers
  const assignPaperLetter = (termId: string, rawLetter: string) => {
    const clean = rawLetter.trim().toUpperCase().slice(0, 1);
    setPaperGraded(false);
    if (!clean) {
      setPaperAnswers((prev) => {
        const next = { ...prev };
        delete next[termId];
        return next;
      });
      return;
    }
    if (!validLetters.includes(clean)) return;
    setPaperAnswers((prev) => ({ ...prev, [termId]: clean }));

    // Auto-advance active term to next unanswered row
    const nextBlank = leftItems.find((it) => it.id !== termId && !paperAnswers[it.id]);
    setActivePaperTermId(nextBlank ? nextBlank.id : null);
  };

  const handlePickDefinitionLetter = (letter: string) => {
    const targetId =
      activePaperTermId ?? leftItems.find((it) => !paperAnswers[it.id])?.id ?? leftItems[0]?.id;
    if (!targetId) return;
    assignPaperLetter(targetId, letter);
  };

  const filledPaperCount = leftItems.filter((it) => Boolean(paperAnswers[it.id])).length;
  const correctPaperCount = leftItems.filter(
    (it) => paperAnswers[it.id] && paperAnswers[it.id] === letterByPairId[it.id]
  ).length;
  const paperScorePct = totalPairs > 0 ? Math.round((correctPaperCount / totalPairs) * 100) : 0;

  const handleGradePaper = () => {
    setPaperGraded(true);
    if (correctPaperCount === totalPairs && totalPairs > 0) {
      onPaperRoundComplete(currentRound.id);
    }
  };

  const completedPaperRounds = progress.completedPaperRounds ?? [];

  return (
    <section className="print-sheet rounded-2xl border border-[#232327] bg-[#111113] p-4 sm:p-7">
      {/* Mode Switcher Bar */}
      <div className="no-print flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 mb-5 border-b border-[#1E1E22]">
        <div className="inline-flex rounded-xl border border-[#25252C] bg-[#141417] p-1 w-full md:w-auto">
          <button
            type="button"
            onClick={() => setMode('diagram')}
            className={`flex-1 md:flex-initial inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              mode === 'diagram'
                ? 'bg-[#E5C185] text-[#0B0B0C] font-semibold'
                : 'text-[#9B978E] hover:text-[#F4F1EA]'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            Visual Line Diagram
          </button>
          <button
            type="button"
            onClick={() => setMode('paper')}
            className={`flex-1 md:flex-initial inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium transition-all cursor-pointer ${
              mode === 'paper'
                ? 'bg-[#E5C185] text-[#0B0B0C] font-semibold'
                : 'text-[#9B978E] hover:text-[#F4F1EA]'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            Exam-Paper Letter Match
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setShuffleSeed((s) => s + 7)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#26262C] bg-[#151518] text-xs text-[#D8D3C8] hover:border-[#E5C185]/45 transition-colors cursor-pointer"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Shuffle
          </button>
          <button
            type="button"
            onClick={() => {
              if (mode === 'diagram') {
                setMatchedIds({});
                setSelectedLeftId(null);
                setMistakes(0);
              } else {
                setPaperAnswers({});
                setPaperGraded(false);
                setShowKey(false);
                setActivePaperTermId(leftItems[0]?.id ?? null);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#26262C] bg-[#151518] text-xs text-[#D8D3C8] hover:border-[#3D3C45] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
          {mode === 'paper' && (
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#26262C] bg-[#151518] text-xs text-[#D8D3C8] hover:border-[#E5C185]/45 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Sheet
            </button>
          )}
        </div>
      </div>

      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#1E1E22]">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="font-mono-label text-[11px] uppercase tracking-wider text-[#E5C185]">
              {mode === 'diagram'
                ? 'Interactive Line-Matching Diagram'
                : 'Classic Exam-Paper Matching Worksheet'}
            </span>
            {((mode === 'diagram' && progress.completedMatchRounds.includes(currentRound.id)) ||
              (mode === 'paper' && completedPaperRounds.includes(currentRound.id))) && (
              <span className="inline-flex items-center gap-1 font-mono-label text-[10px] px-2 py-0.5 rounded-full bg-[#6CD4A0]/15 text-[#6CD4A0]">
                <Check className="w-3 h-3" />
                Mastered
              </span>
            )}
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F4F1EA] leading-tight">
            {currentRound.title}
          </h1>
          <p className="text-xs sm:text-sm text-[#9B978E] mt-1">
            {mode === 'diagram'
              ? 'Drag a line from any term on the left to its matching definition on the right — or tap a term, then tap its definition.'
              : 'Directions: Match each numbered word or concept on the left with the letter of the best definition on the right. Type the letter into the blank or tap a row then tap a lettered definition.'}
          </p>
        </div>

        <div className="no-print flex items-center gap-2 flex-wrap">
          {mode === 'diagram' ? (
            <>
              <div className="px-3 py-1.5 rounded-lg bg-[#17171B] border border-[#25252C] font-mono-label text-xs text-[#F4F1EA]">
                <span className="text-[#E5C185]">{matchedCount}</span>/{totalPairs} Matched
              </div>
              {mistakes > 0 && (
                <div className="px-2.5 py-1.5 rounded-lg bg-[#1A1415] border border-[#3A2326] font-mono-label text-xs text-[#E57A6B]">
                  {mistakes} {mistakes === 1 ? 'miss' : 'misses'}
                </div>
              )}
            </>
          ) : (
            <div className="px-3 py-1.5 rounded-lg bg-[#17171B] border border-[#25252C] font-mono-label text-xs text-[#F4F1EA]">
              {paperGraded ? (
                <>
                  Score:{' '}
                  <span className={paperScorePct === 100 ? 'text-[#6CD4A0]' : 'text-[#E5C185]'}>
                    {correctPaperCount}/{totalPairs} ({paperScorePct}%)
                  </span>
                </>
              ) : (
                <>
                  <span className="text-[#E5C185]">{filledPaperCount}</span>/{totalPairs} Filled
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Round tabs */}
      <div className="no-print flex items-center justify-between gap-3 mt-4 mb-5 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {rounds.map((r, idx) => {
            const active = !useCombinedSheet && idx === safeRoundIdx;
            const done =
              mode === 'diagram'
                ? progress.completedMatchRounds.includes(r.id)
                : completedPaperRounds.includes(r.id);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  setUseCombinedSheet(false);
                  setRoundIdx(idx);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs border transition-all cursor-pointer flex items-center gap-1.5 ${
                  active
                    ? 'border-[#E5C185]/70 bg-[#1B1914] text-[#F4F1EA]'
                    : 'border-[#222227] bg-[#141417] text-[#9B978E] hover:text-[#F4F1EA]'
                }`}
              >
                <span>Round {idx + 1}</span>
                {done && <Check className="w-3 h-3 text-[#6CD4A0]" />}
              </button>
            );
          })}

          {mode === 'paper' && combinedRound && (
            <button
              type="button"
              onClick={() => setUseCombinedSheet(true)}
              className={`px-3 py-1.5 rounded-lg text-xs border transition-all cursor-pointer flex items-center gap-1.5 ${
                useCombinedSheet
                  ? 'border-[#E5C185]/70 bg-[#1B1914] text-[#F4F1EA]'
                  : 'border-[#222227] bg-[#141417] text-[#9B978E] hover:text-[#F4F1EA]'
              }`}
            >
              <span>Full Exam Paper ({combinedRound.pairs.length} Terms)</span>
            </button>
          )}
        </div>

        <button
          type="button"
          disabled={isGeneratingMore}
          onClick={onGenerateMoreRound}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#2C2922] bg-[#171614] text-xs text-[#E5C185] hover:bg-[#1F1D18] disabled:opacity-50 transition-colors cursor-pointer"
        >
          {isGeneratingMore ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Sparkles className="w-3.5 h-3.5" />
          )}
          New AI Round
        </button>
      </div>

      {/* MODE 1: VISUAL LINE-MATCHING DIAGRAM */}
      {mode === 'diagram' && (
        <>
          <div ref={boardRef} className="relative select-none touch-none py-2">
            <svg
              className="pointer-events-none absolute inset-0 w-full h-full overflow-visible z-10"
              aria-hidden="true"
            >
              <defs>
                <filter id="scholia-glow" x="-20%" y="-20%" width="140%" height="140%">
                  <feGaussianBlur stdDeviation="2.2" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {lines.map((line) => {
                const stroke = line.state === 'correct' ? '#E5C185' : '#E57A6B';
                return (
                  <g key={line.id}>
                    <path
                      d={bezierPath(line.from, line.to)}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      filter="url(#scholia-glow)"
                      opacity={line.state === 'correct' ? 0.92 : 0.95}
                    />
                    <circle cx={line.from.x} cy={line.from.y} r={3.5} fill={stroke} />
                    <circle cx={line.to.x} cy={line.to.y} r={3.5} fill={stroke} />
                  </g>
                );
              })}

              {draggingFromId && activeAnchor && pointerPos && (
                <path
                  d={bezierPath(activeAnchor, pointerPos)}
                  fill="none"
                  stroke="#E5C185"
                  strokeWidth={2}
                  strokeDasharray="5 5"
                  strokeLinecap="round"
                  opacity={0.85}
                />
              )}
            </svg>

            <div className="relative z-20 grid grid-cols-[minmax(0,42%)_minmax(0,58%)] sm:grid-cols-[minmax(0,38%)_minmax(0,62%)] gap-x-8 sm:gap-x-20 md:gap-x-28">
              {/* Left Column: Terms */}
              <div className="space-y-3">
                <div className="font-mono-label text-[10px] uppercase tracking-widest text-[#7E7A72] px-1">
                  Terms
                </div>
                {leftItems.map((item) => {
                  const isMatched = Boolean(matchedIds[item.id]);
                  const isSelected = selectedLeftId === item.id;
                  const isWrong = wrongAttempt?.leftId === item.id;

                  let cardClass =
                    'border-[#26262C] bg-[#151518] text-[#F4F1EA] hover:border-[#E5C185]/50';
                  if (isMatched) {
                    cardClass = 'border-[#E5C185]/55 bg-[#191713] text-[#E5C185]';
                  } else if (isWrong) {
                    cardClass = 'border-[#E57A6B] bg-[#1E1414] text-[#F4F1EA]';
                  } else if (isSelected) {
                    cardClass =
                      'border-[#E5C185] bg-[#1C1A15] text-[#F4F1EA] ring-1 ring-[#E5C185]/35';
                  }

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onPointerDown={(e) => handleLeftPointerDown(e, item.id)}
                      onClick={() => {
                        if (!isMatched) setSelectedLeftId(item.id);
                      }}
                      className={`relative w-full min-h-[64px] sm:min-h-[68px] text-left rounded-xl border px-3 sm:px-4 py-3 pr-6 flex items-center justify-between transition-all cursor-grab active:cursor-grabbing ${cardClass}`}
                    >
                      <span className="text-xs sm:text-sm font-medium leading-snug break-words">
                        {item.term}
                      </span>
                      <span
                        ref={(el) => {
                          leftAnchorRefs.current[item.id] = el;
                        }}
                        className={`absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 transition-colors ${
                          isMatched
                            ? 'bg-[#E5C185] border-[#0B0B0C]'
                            : isSelected
                              ? 'bg-[#E5C185] border-[#F4F1EA]'
                              : 'bg-[#1D1D22] border-[#4A4842]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              {/* Right Column: Definitions */}
              <div className="space-y-3">
                <div className="font-mono-label text-[10px] uppercase tracking-widest text-[#7E7A72] px-1">
                  Definitions
                </div>
                {rightItems.map((item) => {
                  const isMatched = Object.values(matchedIds).includes(item.id);
                  const isWrong = wrongAttempt?.rightId === item.id;
                  const canDrop = Boolean(selectedLeftId) && !isMatched;

                  let cardClass = 'border-[#24242A] bg-[#141417] text-[#D8D4CB]';
                  if (isMatched) {
                    cardClass = 'border-[#E5C185]/55 bg-[#191713] text-[#F4F1EA]';
                  } else if (isWrong) {
                    cardClass = 'border-[#E57A6B] bg-[#1E1414] text-[#F4F1EA]';
                  } else if (canDrop) {
                    cardClass =
                      'border-[#3A352A] bg-[#161513] text-[#F4F1EA] hover:border-[#E5C185] cursor-pointer';
                  }

                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        rightCardRefs.current[item.id] = el;
                      }}
                      type="button"
                      onClick={() => {
                        if (selectedLeftId && !isMatched) {
                          attemptMatch(selectedLeftId, item.id);
                        }
                      }}
                      className={`relative w-full min-h-[64px] sm:min-h-[68px] text-left rounded-xl border px-3 sm:px-4 py-3 pl-5 sm:pl-6 flex items-center transition-all ${cardClass}`}
                    >
                      <span
                        ref={(el) => {
                          rightAnchorRefs.current[item.id] = el;
                        }}
                        className={`absolute -left-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full border-2 transition-colors ${
                          isMatched
                            ? 'bg-[#E5C185] border-[#0B0B0C]'
                            : canDrop
                              ? 'bg-[#26231B] border-[#E5C185]/70'
                              : 'bg-[#1D1D22] border-[#4A4842]'
                        }`}
                      />
                      <span className="text-[11px] sm:text-[13px] leading-snug">
                        {item.definition}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {isDiagramComplete && (
            <div className="mt-6 rounded-xl border border-[#E5C185]/45 bg-[#1A1813] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-[#F4F1EA]">
                  Round complete — {totalPairs}/{totalPairs} diagrams aligned
                  {mistakes === 0
                    ? ' with zero errors.'
                    : ` (${mistakes} ${mistakes === 1 ? 'miss' : 'misses'}).`}
                </p>
                <p className="text-xs text-[#9B978E] mt-0.5">
                  Switch to Exam-Paper Letter Match to test yourself without visual hints, or advance to the next round.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMode('paper')}
                  className="px-3.5 py-2 rounded-lg border border-[#353024] bg-[#161513] text-xs font-medium text-[#E5C185] hover:border-[#E5C185] transition-colors cursor-pointer"
                >
                  Try Exam Paper
                </button>
                {safeRoundIdx < rounds.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => setRoundIdx(safeRoundIdx + 1)}
                    className="px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] transition-colors cursor-pointer"
                  >
                    Next Round
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShuffleSeed((s) => s + 13)}
                    className="px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] transition-colors cursor-pointer"
                  >
                    Replay Shuffled
                  </button>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* MODE 2: CLASSIC EXAM-PAPER LETTER-MATCH WORKSHEET */}
      {mode === 'paper' && (
        <div className="space-y-5">
          {/* Two-column exam sheet layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Column I: Numbered Words / Terms with Letter Blank */}
            <div className="lg:col-span-5 rounded-xl border border-[#232329] bg-[#131316] p-4 sm:p-5">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#1F1F25]">
                <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
                  Column I · Vocabulary &amp; Terms
                </span>
                <span className="font-mono-label text-[10px] text-[#7E7A72]">
                  Write Letter (A–{validLetters[validLetters.length - 1]})
                </span>
              </div>

              <div className="space-y-2.5">
                {leftItems.map((item, idx) => {
                  const assigned = paperAnswers[item.id] ?? '';
                  const expected = letterByPairId[item.id];
                  const isCorrect = assigned === expected;
                  const isActive = activePaperTermId === item.id;

                  let rowBorder = 'border-[#232329] bg-[#16161A]';
                  if (paperGraded) {
                    rowBorder = isCorrect
                      ? 'border-[#6CD4A0]/55 bg-[#121D17]'
                      : 'border-[#E57A6B]/55 bg-[#1D1313]';
                  } else if (isActive) {
                    rowBorder = 'border-[#E5C185] bg-[#1A1813]';
                  }

                  return (
                    <div
                      key={item.id}
                      onClick={() => setActivePaperTermId(item.id)}
                      className={`rounded-xl border px-3 py-2.5 transition-all cursor-pointer ${rowBorder}`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="font-mono-label text-xs text-[#8E8A82] w-5 shrink-0">
                          {idx + 1}.
                        </span>

                        {/* Classic Exam Blank Input */}
                        <div className="relative flex items-center">
                          <input
                            type="text"
                            maxLength={1}
                            value={assigned}
                            onFocus={() => setActivePaperTermId(item.id)}
                            onChange={(e) => assignPaperLetter(item.id, e.target.value)}
                            aria-label={`Match letter for ${item.term}`}
                            placeholder="__"
                            className={`w-10 h-9 text-center font-mono-label text-sm font-semibold uppercase rounded-lg border-b-2 bg-[#0F0F12] focus:outline-none transition-colors ${
                              paperGraded
                                ? isCorrect
                                  ? 'border-[#6CD4A0] text-[#6CD4A0]'
                                  : 'border-[#E57A6B] text-[#E57A6B]'
                                : isActive
                                  ? 'border-[#E5C185] text-[#E5C185]'
                                  : 'border-[#3A3A44] text-[#F4F1EA]'
                            }`}
                          />
                          {assigned && !paperGraded && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                assignPaperLetter(item.id, '');
                              }}
                              aria-label="Clear letter"
                              className="no-print -ml-1.5 p-0.5 text-[#6E6A63] hover:text-[#E57A6B] cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium text-[#F4F1EA] leading-snug">
                            {item.term}
                          </div>
                          {(paperGraded || showKey) && (
                            <div className="mt-1 flex items-center gap-2 font-mono-label text-[10px]">
                              {paperGraded && isCorrect && (
                                <span className="inline-flex items-center gap-1 text-[#6CD4A0]">
                                  <Check className="w-3 h-3" />
                                  Correct ({expected})
                                </span>
                              )}
                              {paperGraded && !isCorrect && (
                                <span className="text-[#E57A6B]">
                                  Key: <span className="text-[#E5C185]">{expected}</span>
                                </span>
                              )}
                              {!paperGraded && showKey && (
                                <span className="text-[#E5C185]">Answer Key: {expected}</span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Quick letter-picker row when selected */}
                      {isActive && !paperGraded && (
                        <div className="no-print mt-2.5 pt-2 border-t border-[#26241D] flex items-center gap-1 flex-wrap">
                          <span className="font-mono-label text-[10px] text-[#8E8A82] mr-1">
                            Pick:
                          </span>
                          {validLetters.map((ltr) => {
                            const usedElsewhere = Object.entries(paperAnswers).some(
                              ([k, v]) => k !== item.id && v === ltr
                            );
                            return (
                              <button
                                key={ltr}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  assignPaperLetter(item.id, ltr);
                                }}
                                className={`w-6 h-6 rounded text-[11px] font-mono-label font-semibold transition-colors cursor-pointer ${
                                  assigned === ltr
                                    ? 'bg-[#E5C185] text-[#0B0B0C]'
                                    : usedElsewhere
                                      ? 'bg-[#17171B] text-[#5E5B55] border border-[#24242A]'
                                      : 'bg-[#1D1C18] text-[#E5C185] border border-[#343025] hover:bg-[#E5C185] hover:text-[#0B0B0C]'
                                }`}
                              >
                                {ltr}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Column II: Lettered Definition Bank */}
            <div className="lg:col-span-7 rounded-xl border border-[#232329] bg-[#131316] p-4 sm:p-5">
              <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#1F1F25]">
                <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
                  Column II · Definition Bank
                </span>
                <span className="no-print font-mono-label text-[10px] text-[#7E7A72]">
                  Tap a definition to fill the active blank
                </span>
              </div>

              <div className="space-y-2.5">
                {rightItems.map((item, idx) => {
                  const letter = ALPHABET[idx] ?? String(idx + 1);
                  const claimedByNumbers = leftItems
                    .map((left, li) => (paperAnswers[left.id] === letter ? li + 1 : null))
                    .filter((n): n is number => n !== null);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handlePickDefinitionLetter(letter)}
                      className={`w-full text-left rounded-xl border px-3.5 py-3 flex items-start gap-3 transition-all cursor-pointer ${
                        claimedByNumbers.length > 0
                          ? 'border-[#E5C185]/45 bg-[#181612] text-[#F4F1EA]'
                          : 'border-[#232329] bg-[#16161A] text-[#D8D4CB] hover:border-[#E5C185]/60'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-lg font-mono-label text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 ${
                          claimedByNumbers.length > 0
                            ? 'bg-[#E5C185] text-[#0B0B0C]'
                            : 'bg-[#1E1E24] border border-[#2D2D36] text-[#E5C185]'
                        }`}
                      >
                        {letter}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs sm:text-[13px] leading-relaxed">{item.definition}</p>
                        {claimedByNumbers.length > 0 && (
                          <div className="no-print mt-1.5 font-mono-label text-[10px] text-[#E5C185]">
                            Assigned to #{claimedByNumbers.join(', #')}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Grading Action Bar */}
          <div className="no-print rounded-xl border border-[#24242A] bg-[#141417] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#9B978E]">
              {paperGraded ? (
                <span className="text-[#F4F1EA] font-medium">
                  Paper Graded: {correctPaperCount} of {totalPairs} correct ({paperScorePct}%).
                  {correctPaperCount === totalPairs
                    ? ' Flawless matching sheet.'
                    : ' Review the highlighted keys above and retry shuffled.'}
                </span>
              ) : (
                <span>
                  Fill all {totalPairs} blanks using letters A–{validLetters[validLetters.length - 1]}, then grade your worksheet.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setShowKey((k) => !k)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#2A2A32] bg-[#17171B] text-xs text-[#D8D3C8] hover:border-[#E5C185]/50 transition-colors cursor-pointer"
              >
                {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showKey ? 'Hide Key' : 'Reveal Key'}
              </button>
              <button
                type="button"
                onClick={handleGradePaper}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] transition-colors cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Grade Exam Paper
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
