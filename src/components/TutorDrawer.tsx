import { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Sparkles, X } from 'lucide-react';
import type { AiConfig, StudyDeck } from '../types/study';
import { askTutorApi } from '../lib/api';

interface TutorMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface TutorDrawerProps {
  open: boolean;
  deck: StudyDeck;
  aiConfig: AiConfig;
  seedPrompt: string | null;
  onClearSeedPrompt: () => void;
  onClose: () => void;
}

export function TutorDrawer({
  open,
  deck,
  aiConfig,
  seedPrompt,
  onClearSeedPrompt,
  onClose,
}: TutorDrawerProps) {
  const [messages, setMessages] = useState<TutorMessage[]>([
    {
      role: 'assistant',
      text: `Ready to walk through ${deck.title}. Ask for an intuition check, mnemonic, worked example, or rapid oral quiz.`,
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages([
      {
        role: 'assistant',
        text: `Ready to walk through ${deck.title}. Ask for an intuition check, mnemonic, worked example, or rapid oral quiz.`,
      },
    ]);
  }, [deck.id, deck.title]);

  const sendQuestion = async (questionText: string) => {
    const clean = questionText.trim();
    if (!clean || busy) return;
    const nextHistory: TutorMessage[] = [...messages, { role: 'user', text: clean }];
    setMessages(nextHistory);
    setInput('');
    setBusy(true);
    try {
      const contextSnippet = [
        deck.executiveSummary,
        ...deck.studyGuide.map((s) => `${s.title}: ${s.summary} ${s.bullets.join(' ')}`),
        deck.sourceTextSnippet,
      ]
        .filter(Boolean)
        .join('\n\n');
      const res = await askTutorApi(aiConfig, {
        question: clean,
        deckTitle: deck.title,
        contextSnippet,
        history: nextHistory,
      });
      setMessages((prev) => [...prev, { role: 'assistant', text: res.answer }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: err instanceof Error ? `Could not reach tutor: ${err.message}` : 'Tutor request failed.',
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (open && seedPrompt) {
      const p = seedPrompt;
      onClearSeedPrompt();
      void sendQuestion(p);
    }
  }, [open, seedPrompt]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, busy]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex justify-end">
      <aside className="w-full max-w-md h-full bg-[#111113] border-l border-[#24242B] flex flex-col safe-top safe-bottom">
        <div className="px-5 py-4 border-b border-[#1E1E23] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#E5C185]" />
            <div>
              <h2 className="text-sm font-medium text-[#F4F1EA]">Scholia Socratic Tutor</h2>
              <p className="text-[11px] text-[#8E8A82] truncate max-w-[240px]">{deck.title}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#8E8A82] hover:text-[#F4F1EA] hover:bg-[#1A1A1F] cursor-pointer"
            aria-label="Close tutor"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`rounded-xl px-4 py-3 text-xs sm:text-[13px] leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'ml-8 bg-[#1C1A15] border border-[#E5C185]/35 text-[#F4F1EA]'
                  : 'mr-4 bg-[#151518] border border-[#232329] text-[#D8D3C8]'
              }`}
            >
              {m.text}
            </div>
          ))}
          {busy && (
            <div className="mr-8 rounded-xl px-4 py-3 bg-[#151518] border border-[#232329] text-xs text-[#9B978E] inline-flex items-center gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E5C185]" />
              Thinking…
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendQuestion(input);
          }}
          className="p-4 border-t border-[#1E1E23] flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about any concept in your materials…"
            className="flex-1 rounded-xl border border-[#26262D] bg-[#151518] px-3.5 py-2.5 text-xs text-[#F4F1EA] placeholder:text-[#65615A] focus:outline-none focus:border-[#E5C185]/60"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="p-2.5 rounded-xl bg-[#E5C185] text-[#0B0B0C] hover:bg-[#edd19e] disabled:opacity-40 cursor-pointer"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </aside>
    </div>
  );
}
