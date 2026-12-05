import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Check, Loader2, RotateCcw, Shuffle, Sparkles } from 'lucide-react';
import type { DeckProgress, LineMatchPair, StudyDeck } from '../types/study';

interface LineMatchViewProps {
  deck: StudyDeck;
  progress: DeckProgress;
  onRoundComplete: (roundId: string) => void;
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
  onRoundComplete,
  onGenerateMoreRound,
  isGeneratingMore,
}: LineMatchViewProps) {
  const [roundIdx, setRoundIdx] = useState(0);
  const [shuffleSeed, setShuffleSeed] = useState(17);
  const [selectedLeftId, setSelectedLeftId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<Record<string, string>>({});
  const [wrongAttempt, setWrongAttempt] = useState<{ leftId: string; rightId: string } | null>(null);
  const [mistakes, setMistakes] = useState(0);
  const [draggingFromId, setDraggingFromId] = useState<string | null>(null);
  const [pointerPos, setPointerPos] = useState<Point | null>(null);
  const [lines, setLines] = useState<LineCoords[]>([]);
  const [activeAnchor, setActiveAnchor] = useState<Point | null>(null);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const leftAnchorRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const rightAnchorRefs = useRef<Record<string, HTMLSpanElement | null>>({});
  const rightCardRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const rounds = deck.lineMatchRounds;
  const safeRoundIdx = Math.min(roundIdx, Math.max(0, rounds.length - 1));
  const currentRound = rounds[safeRoundIdx];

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

  useEffect(() => {
    setSelectedLeftId(null);
    setMatchedIds({});
    setWrongAttempt(null);
    setMistakes(0);
    setDraggingFromId(null);
    setPointerPos(null);
  }, [deck.id, safeRoundIdx, shuffleSeed]);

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
  }, [computeCoords, leftItems, rightItems]);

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
        No line-matching rounds available for this deck yet.
      </div>
    );
  }

  const matchedCount = Object.keys(matchedIds).length;
  const totalPairs = currentRound.pairs.length;
  const isComplete = matchedCount === totalPairs;

  return (
    <section className="rounded-2xl border border-[#232327] bg-[#111113] p-4 sm:p-7">
      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#1E1E22]">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="font-mono-label text-[11px] uppercase tracking-wider text-[#E5C185]">
              Interactive Line-Matching Diagram
            </span>
            {progress.completedMatchRounds.includes(currentRound.id) && (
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
            Drag a line from any term on the left to its matching definition on the right — or tap a term, then tap its definition.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="px-3 py-1.5 rounded-lg bg-[#17171B] border border-[#25252C] font-mono-label text-xs text-[#F4F1EA]">
            <span className="text-[#E5C185]">{matchedCount}</span>/{totalPairs} Matched
          </div>
          {mistakes > 0 && (
            <div className="px-2.5 py-1.5 rounded-lg bg-[#1A1415] border border-[#3A2326] font-mono-label text-xs text-[#E57A6B]">
              {mistakes} {mistakes === 1 ? 'miss' : 'misses'}
            </div>
          )}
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
              setMatchedIds({});
              setSelectedLeftId(null);
              setMistakes(0);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#26262C] bg-[#151518] text-xs text-[#D8D3C8] hover:border-[#3D3C45] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Round tabs */}
      <div className="flex items-center justify-between gap-3 mt-4 mb-5 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {rounds.map((r, idx) => {
            const active = idx === safeRoundIdx;
            const done = progress.completedMatchRounds.includes(r.id);
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => setRoundIdx(idx)}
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

      {/* Matching Canvas with SVG Bezier Connectors */}
      <div
        ref={boardRef}
        className="relative select-none touch-none py-2"
      >
        {/* SVG Connector Overlay */}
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

        {/* Two-column layout with generous middle bridge for visible bezier curves on PC & Mobile */}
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
                cardClass = 'border-[#E5C185] bg-[#1C1A15] text-[#F4F1EA] ring-1 ring-[#E5C185]/35';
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
                  <span className="text-[11px] sm:text-[13px] leading-snug">{item.definition}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {isComplete && (
        <div className="mt-6 rounded-xl border border-[#E5C185]/45 bg-[#1A1813] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-[#F4F1EA]">
              Round complete — {totalPairs}/{totalPairs} diagrams aligned
              {mistakes === 0 ? ' with zero errors.' : ` (${mistakes} ${mistakes === 1 ? 'miss' : 'misses'}).`}
            </p>
            <p className="text-xs text-[#9B978E] mt-0.5">
              Advance to the next round or synthesize fresh concept pairs from your material.
            </p>
          </div>
          <div className="flex items-center gap-2">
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
    </section>
  );
}
