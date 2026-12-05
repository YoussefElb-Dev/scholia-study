import { useEffect, useState } from 'react';
import { Check, Cpu, KeyRound, Server, X } from 'lucide-react';
import type { AiConfig } from '../types/study';
import { resolveWorkerApiBase } from '../lib/api';

interface SettingsModalProps {
  open: boolean;
  config: AiConfig;
  onSave: (cfg: AiConfig) => void;
  onClose: () => void;
}

export function SettingsModal({ open, config, onSave, onClose }: SettingsModalProps) {
  const [draft, setDraft] = useState<AiConfig>(config);
  const [healthText, setHealthText] = useState<string>('Checking backend status…');

  useEffect(() => {
    setDraft(config);
  }, [config, open]);

  useEffect(() => {
    if (!open) return;
    const base = resolveWorkerApiBase(draft);
    fetch(`${base}/api/health`)
      .then((r) => r.json())
      .then((d: { ok?: boolean; geminiServerKeyConfigured?: boolean; workersAiAvailable?: boolean }) => {
        if (d.ok) {
          if (d.geminiServerKeyConfigured) {
            setHealthText('Cloudflare API online · Server Gemini API key active');
          } else if (d.workersAiAvailable) {
            setHealthText('Cloudflare API online · Built-in Workers AI active (add Gemini key below anytime)');
          } else {
            setHealthText('Cloudflare API online · Enter a Gemini API key below');
          }
        } else {
          setHealthText('API reachable but returned unexpected status.');
        }
      })
      .catch(() => {
        setHealthText('Cloud API unreachable right now (local proxy still works if configured).');
      });
  }, [open, draft.apiEndpointOverride]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[#2A2A31] bg-[#111113] shadow-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#1E1E23] flex items-center justify-between">
          <div>
            <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
              AI Engine Configuration
            </span>
            <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
              Gemini API &amp; Endpoint Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-[#8E8A82] hover:text-[#F4F1EA] hover:bg-[#1A1A1F] cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="rounded-xl border border-[#25241F] bg-[#161512] px-3.5 py-2.5 flex items-center gap-2.5 text-xs text-[#D8D3C8]">
            <Server className="w-4 h-4 text-[#E5C185] shrink-0" />
            <span>{healthText}</span>
          </div>

          <div>
            <label className="flex items-center gap-1.5 font-mono-label text-[10px] uppercase tracking-wider text-[#8E8A82] mb-1.5">
              <KeyRound className="w-3 h-3 text-[#E5C185]" />
              Google Gemini API Key (Optional Override)
            </label>
            <input
              type="password"
              value={draft.apiKey}
              onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
              placeholder="AIza... or local proxy token (leave blank to use server AI)"
              className="w-full rounded-xl border border-[#25252C] bg-[#141417] px-3.5 py-2.5 text-xs text-[#F4F1EA] placeholder:text-[#5F5B54] focus:outline-none focus:border-[#E5C185]/60"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 font-mono-label text-[10px] uppercase tracking-wider text-[#8E8A82] mb-1.5">
              <Cpu className="w-3 h-3 text-[#E5C185]" />
              Gemini API Base URL
            </label>
            <input
              type="text"
              value={draft.baseUrl}
              onChange={(e) => setDraft({ ...draft, baseUrl: e.target.value })}
              placeholder="https://generativelanguage.googleapis.com/v1beta"
              className="w-full rounded-xl border border-[#25252C] bg-[#141417] px-3.5 py-2.5 text-xs font-mono-label text-[#F4F1EA] focus:outline-none focus:border-[#E5C185]/60"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
                    model: 'gemini-2.5-flash',
                  })
                }
                className="text-[10px] font-mono-label px-2 py-1 rounded bg-[#18181D] border border-[#26262E] text-[#9B978E] hover:text-[#E5C185] cursor-pointer"
              >
                Google Gemini Official
              </button>
              <button
                type="button"
                onClick={() =>
                  setDraft({
                    ...draft,
                    baseUrl: 'http://127.0.0.1:10100/v1',
                    model: 'Gemini2API/gemini-3.8-flash',
                  })
                }
                className="text-[10px] font-mono-label px-2 py-1 rounded bg-[#18181D] border border-[#26262E] text-[#9B978E] hover:text-[#E5C185] cursor-pointer"
              >
                Local AIStudio2API Proxy
              </button>
            </div>
          </div>

          <div>
            <label className="block font-mono-label text-[10px] uppercase tracking-wider text-[#8E8A82] mb-1.5">
              Gemini Model
            </label>
            <input
              type="text"
              value={draft.model}
              onChange={(e) => setDraft({ ...draft, model: e.target.value })}
              placeholder="gemini-2.5-flash"
              className="w-full rounded-xl border border-[#25252C] bg-[#141417] px-3.5 py-2.5 text-xs font-mono-label text-[#F4F1EA] focus:outline-none focus:border-[#E5C185]/60"
            />
          </div>

          <p className="text-[11px] text-[#7E7A72] leading-relaxed">
            Keys stay strictly in local device storage and are forwarded only on your generation requests. Without a custom key, Scholia runs seamlessly through our deployed Cloudflare AI backend.
          </p>
        </div>

        <div className="px-6 py-4 border-t border-[#1E1E23] bg-[#0F0F11] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[#25252C] text-xs text-[#B5B0A6] hover:text-[#F4F1EA] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Save Settings
          </button>
        </div>
      </div>
    </div>
  );
}
