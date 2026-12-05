import { useState } from 'react';
import { Check, ChevronDown, ChevronRight } from 'lucide-react';
import type { DeckProgress, StudyDeck } from '../types/study';
import { computeDeckMastery } from '../lib/storage';

interface MasteryOutlineProps {
  deck: StudyDeck;
  progress: DeckProgress;
  activeTopicTag?: string;
  onToggleSectionMastery: (sectionId: string) => void;
  onOpenFullGuide?: () => void;
}

export function MasteryOutline({
  deck,
  progress,
  activeTopicTag,
  onToggleSectionMastery,
  onOpenFullGuide,
}: MasteryOutlineProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    deck.studyGuide.forEach((sec, idx) => {
      initial[sec.id] = idx < 2;
    });
    return initial;
  });

  const masteryPct = computeDeckMastery(deck, progress);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section className="rounded-2xl border border-[#232327] bg-[#111113] p-5 sm:p-6 flex flex-col h-full">
      <div className="flex items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-[15px] font-medium text-[#F4F1EA] tracking-tight">
            Structured Study Guide &amp; Mastery Outline
          </h2>
        </div>
        {onOpenFullGuide && (
          <button
            type="button"
            onClick={onOpenFullGuide}
            className="text-xs text-[#9B978E] hover:text-[#E5C185] transition-colors cursor-pointer"
          >
            Full Guide
          </button>
        )}
      </div>

      {/* Root deck progress row */}
      <div className="pb-3 mb-3 border-b border-[#1E1E22]">
        <div className="flex items-center justify-between gap-3 text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <ChevronDown className="w-3.5 h-3.5 text-[#9B978E] shrink-0" />
            <span className="text-[#F4F1EA] font-medium truncate">{deck.title}</span>
          </div>
          <span className="font-mono-label text-[11px] text-[#9B978E] shrink-0">
            {masteryPct}% Progress
          </span>
        </div>
        <div className="mt-2.5 ml-5 flex items-center gap-3">
          <div className="h-1.5 flex-1 rounded-full bg-[#1F1F24] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#E5C185] transition-all duration-500"
              style={{ width: `${Math.max(4, masteryPct)}%` }}
            />
          </div>
          <span className="font-mono-label text-[10px] text-[#E5C185]">
            {progress.masteredSectionIds.length}/{deck.studyGuide.length} units
          </span>
        </div>
      </div>

      {/* Collapsible outline tree */}
      <div className="space-y-1.5 flex-1 overflow-y-auto pr-1">
        {deck.studyGuide.map((section) => {
          const isExpanded = Boolean(expandedIds[section.id]);
          const isMastered = progress.masteredSectionIds.includes(section.id);
          const isHighlighted =
            Boolean(activeTopicTag) &&
            section.title.toLowerCase().includes(activeTopicTag!.toLowerCase().slice(0, 12));

          return (
            <div key={section.id} className="rounded-xl transition-colors">
              <div
                className={`group flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg transition-colors ${
                  isHighlighted
                    ? 'bg-[#1D1C19] border border-[#E5C185]/35'
                    : 'hover:bg-[#17171A] border border-transparent'
                }`}
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(section.id)}
                  className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                >
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 text-[#9B978E] shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-[#6E6A63] shrink-0" />
                  )}
                  <span
                    className={`text-[13px] truncate ${
                      isMastered ? 'text-[#9B978E]' : 'text-[#F4F1EA]'
                    }`}
                  >
                    {section.title}
                  </span>
                  <span className="hidden sm:inline-flex text-[10px] font-mono-label px-1.5 py-0.5 rounded bg-[#1E1E22] text-[#9B978E] shrink-0">
                    {section.tag}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleSectionMastery(section.id)}
                  title={isMastered ? 'Mark unit unmastered' : 'Mark unit mastered'}
                  className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-all cursor-pointer ${
                    isMastered
                      ? 'bg-[#E5C185] border-[#E5C185] text-[#0B0B0C]'
                      : 'border-[#2E2E35] text-transparent hover:border-[#E5C185]/60'
                  }`}
                >
                  <Check className="w-3 h-3 stroke-[2.5]" />
                </button>
              </div>

              {isExpanded && (
                <div className="ml-6 pl-3 border-l border-[#232327] mt-1 mb-2 space-y-2">
                  <p className="text-xs leading-relaxed text-[#9B978E]">{section.summary}</p>

                  {section.subtopics && section.subtopics.length > 0 && (
                    <div className="space-y-1.5">
                      {section.subtopics.map((sub) => (
                        <div
                          key={sub.id}
                          className="rounded-lg bg-[#151518] border border-[#1E1E23] px-3 py-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-[#E8E4DC]">{sub.title}</span>
                            <span className="text-[10px] font-mono-label px-1.5 py-0.5 rounded bg-[#1F1F24] text-[#9B978E]">
                              {sub.tag}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#8E8A82] mt-1 leading-relaxed">
                            {sub.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {section.keyTerms.length > 0 && (
                    <div className="space-y-1 pt-0.5">
                      {section.keyTerms.map((kt) => (
                        <div key={kt.term} className="text-[11px] text-[#9B978E] leading-relaxed">
                          <span className="text-[#E5C185] font-medium">{kt.term}:</span>{' '}
                          {kt.definition}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
