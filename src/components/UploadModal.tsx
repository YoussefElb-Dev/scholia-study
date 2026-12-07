import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  FileText,
  Image as ImageIcon,
  Loader2,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AiConfig, StudyDeck } from '../types/study';
import { extractTermsAndDefinitions, parseStudyFiles } from '../lib/parsers';
import { generateStudySetApi } from '../lib/api';

interface UploadModalProps {
  open: boolean;
  initialFiles?: File[];
  aiConfig: AiConfig;
  onClose: () => void;
  onDeckCreated: (deck: StudyDeck) => void;
}

export function UploadModal({
  open,
  initialFiles,
  aiConfig,
  onClose,
  onDeckCreated,
}: UploadModalProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [notes, setNotes] = useState('');
  const [titleHint, setTitleHint] = useState('');
  const [focusPrompt, setFocusPrompt] = useState('');
  const [difficulty, setDifficulty] = useState<'foundational' | 'standard' | 'rigorous'>('standard');
  const [customQuestionCount, setCustomQuestionCount] = useState<string>('');
  const [dragging, setDragging] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open && initialFiles && initialFiles.length > 0) {
      setFiles((prev) => [...prev, ...initialFiles]);
    }
  }, [open, initialFiles]);

  const liveExtractedFromNotes = useMemo(() => {
    if (!notes.trim()) return [];
    return extractTermsAndDefinitions(notes);
  }, [notes]);

  if (!open) return null;

  const addFiles = (incoming: FileList | File[]) => {
    const list = Array.from(incoming);
    if (list.length === 0) return;
    setFiles((prev) => [...prev, ...list]);
    setError(null);
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleGenerate = async () => {
    if (files.length === 0 && !notes.trim()) {
      setError('Attach at least one file (PDF, Word, PowerPoint, image, text) or paste study notes.');
      return;
    }
    setError(null);
    try {
      setStage('Extracting all text, terms, definitions, and slides from your files…');
      const bundle = await parseStudyFiles(files, notes);

      if (!bundle.combinedText && bundle.images.length === 0) {
        throw new Error('No readable text or images could be extracted from the attached files.');
      }

      const detectedTermsCount = bundle.extractedTerms.length;
      const parsedCustomCount = parseInt(customQuestionCount, 10);
      const targetQuestionCount =
        !Number.isNaN(parsedCustomCount) && parsedCustomCount > 0
          ? parsedCustomCount
          : detectedTermsCount > 0
            ? detectedTermsCount
            : undefined;

      setStage(
        detectedTermsCount > 0
          ? `Detected ${detectedTermsCount} terms with definitions — building ${targetQuestionCount ?? detectedTermsCount} exam questions & ${detectedTermsCount} unlimited matching pairs…`
          : 'Analyzing document structure & synthesizing study guide, exams, unlimited matching papers, and study lab…'
      );

      const deck = await generateStudySetApi(aiConfig, {
        title: titleHint.trim() || undefined,
        sourceText: bundle.combinedText,
        images: bundle.images,
        filesMeta: bundle.metas,
        textStats: bundle.textStats,
        difficulty,
        focusPrompt: focusPrompt.trim() || undefined,
        extractedTerms: bundle.extractedTerms,
        targetQuestionCount,
      });

      setFiles([]);
      setNotes('');
      setTitleHint('');
      setFocusPrompt('');
      setCustomQuestionCount('');
      setStage(null);
      onDeckCreated(deck);
      onClose();
    } catch (err) {
      setStage(null);
      setError(err instanceof Error ? err.message : 'Something went wrong while generating your study set.');
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl border border-[#2A2A31] bg-[#111113] shadow-2xl overflow-hidden my-auto">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-[#1E1E23] flex items-center justify-between">
          <div>
            <span className="font-mono-label text-[10px] uppercase tracking-widest text-[#E5C185]">
              Universal Material Intake · 1:1 Term-to-Test Coverage
            </span>
            <h2 className="font-editorial text-2xl font-semibold text-[#F4F1EA]">
              Create Interactive Study Suite
            </h2>
          </div>
          <button
            type="button"
            disabled={Boolean(stage)}
            onClick={onClose}
            className="p-2 rounded-lg text-[#8E8A82] hover:text-[#F4F1EA] hover:bg-[#1A1A1F] transition-colors cursor-pointer disabled:opacity-40"
            aria-label="Close upload modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          {/* Drag & Drop Zone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files?.length) addFiles(e.dataTransfer.files);
            }}
            className={`rounded-xl border border-dashed p-6 text-center transition-all ${
              dragging
                ? 'border-[#E5C185] bg-[#1B1813]'
                : 'border-[#34343B] bg-[#141417] hover:border-[#E5C185]/50'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.pptx,.xlsx,.odt,.epub,.txt,.md,.csv,.html,.htm,.rtf,image/*"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) addFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <Upload className="w-6 h-6 text-[#E5C185] mx-auto mb-2.5" />
            <p className="text-sm font-medium text-[#F4F1EA]">
              Drop learning materials here or browse files
            </p>
            <p className="text-xs text-[#8E8A82] mt-1">
              Supports PDF, Word (.docx), PowerPoint (.pptx), Excel (.xlsx), EPUB/ODT, Images, CSV, Markdown &amp; Text
            </p>
            <div className="mt-4 flex items-center justify-center gap-2.5 flex-wrap">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="px-4 py-2 rounded-lg bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] transition-colors cursor-pointer"
              >
                Browse Files
              </button>
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#2B2B33] bg-[#18181C] text-xs text-[#E3DFD6] hover:border-[#E5C185]/50 cursor-pointer">
                <Camera className="w-3.5 h-3.5 text-[#E5C185]" />
                Snap Photo
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files) addFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          {/* Attached Files List */}
          {files.length > 0 && (
            <div className="space-y-2">
              <div className="font-mono-label text-[10px] uppercase tracking-wider text-[#8E8A82]">
                Attached Sources ({files.length})
              </div>
              {files.map((file, idx) => {
                const isImg = file.type.startsWith('image/');
                return (
                  <div
                    key={`${file.name}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-[#232329] bg-[#151518] px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isImg ? (
                        <ImageIcon className="w-4 h-4 text-[#E5C185] shrink-0" />
                      ) : (
                        <FileText className="w-4 h-4 text-[#E5C185] shrink-0" />
                      )}
                      <span className="text-xs text-[#F4F1EA] truncate">{file.name}</span>
                      <span className="font-mono-label text-[10px] text-[#7E7A72] shrink-0">
                        {formatSize(file.size)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="text-[#7E7A72] hover:text-[#E57A6B] transition-colors cursor-pointer"
                      aria-label={`Remove ${file.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {/* Optional Paste Notes */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label className="block font-mono-label text-[10px] uppercase tracking-wider text-[#8E8A82]">
                Or Paste Lecture Notes / Term Sheet / Vocabulary List
              </label>
              {liveExtractedFromNotes.length > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#12261E] border border-[#2D5B45] text-[10px] font-mono-label text-[#6CD4A0]">
                  <CheckCircle2 className="w-3 h-3" />
                  {liveExtractedFromNotes.length} terms detected → {liveExtractedFromNotes.length} questions &amp; {liveExtractedFromNotes.length} match pairs
                </span>
              )}
            </div>
            <textarea
              rows={4}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Paste 30+ terms with definitions (e.g. '1. Term: Definition' or 'Term - Definition'), lecture excerpts, or textbook passages…"
              className="w-full rounded-xl border border-[#25252C] bg-[#141417] px-3.5 py-2.5 text-xs sm:text-sm text-[#F4F1EA] placeholder:text-[#5F5B54] focus:outline-none focus:border-[#E5C185]/60 resize-y"
            />
          </div>

          {/* Options row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-mono-label text-[10px] uppercase tracking-wider text-[#8E8A82] mb-1.5">
                Study Deck Title (Optional)
              </label>
              <input
                type="text"
                value={titleHint}
                onChange={(e) => setTitleHint(e.target.value)}
                placeholder="e.g. Organic Chemistry Midterm"
                className="w-full rounded-xl border border-[#25252C] bg-[#141417] px-3.5 py-2 text-xs text-[#F4F1EA] placeholder:text-[#5F5B54] focus:outline-none focus:border-[#E5C185]/60"
              />
            </div>

            <div>
              <label className="block font-mono-label text-[10px] uppercase tracking-wider text-[#8E8A82] mb-1.5">
                Exam Rigor
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(['foundational', 'standard', 'rigorous'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setDifficulty(lvl)}
                    className={`py-2 rounded-lg border text-[11px] capitalize transition-all cursor-pointer ${
                      difficulty === lvl
                        ? 'border-[#E5C185] bg-[#1B1914] text-[#E5C185] font-medium'
                        : 'border-[#25252C] bg-[#141417] text-[#9B978E] hover:text-[#F4F1EA]'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-mono-label text-[10px] uppercase tracking-wider text-[#8E8A82] mb-1.5">
                Test Question Count
              </label>
              <input
                type="number"
                min={1}
                max={300}
                value={customQuestionCount}
                onChange={(e) => setCustomQuestionCount(e.target.value)}
                placeholder={
                  liveExtractedFromNotes.length > 0
                    ? `Auto: ${liveExtractedFromNotes.length} (1:1 Terms)`
                    : 'Auto (1:1 with terms)'
                }
                className="w-full rounded-xl border border-[#25252C] bg-[#141417] px-3.5 py-2 text-xs text-[#F4F1EA] placeholder:text-[#5F5B54] focus:outline-none focus:border-[#E5C185]/60"
              />
            </div>
          </div>

          <div>
            <label className="block font-mono-label text-[10px] uppercase tracking-wider text-[#8E8A82] mb-1.5">
              Custom Focus Instructions (Optional)
            </label>
            <input
              type="text"
              value={focusPrompt}
              onChange={(e) => setFocusPrompt(e.target.value)}
              placeholder="e.g. Focus on enzyme kinetics formulas and diagram terminology"
              className="w-full rounded-xl border border-[#25252C] bg-[#141417] px-3.5 py-2 text-xs text-[#F4F1EA] placeholder:text-[#5F5B54] focus:outline-none focus:border-[#E5C185]/60"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-[#4D2626] bg-[#1E1313] p-3.5 flex items-start gap-2.5 text-xs text-[#E57A6B]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {stage && (
            <div className="rounded-xl border border-[#E5C185]/35 bg-[#181612] p-4 flex items-center gap-3 text-xs text-[#E5C185]">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span>{stage}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#1E1E23] bg-[#0F0F11] flex items-center justify-between gap-3">
          <span className="text-[11px] text-[#7E7A72]">
            1:1 Term-to-Question Exam · Unlimited Matching · PDF Graded Reports
          </span>
          <button
            type="button"
            disabled={Boolean(stage)}
            onClick={handleGenerate}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E5C185] text-[#0B0B0C] text-xs font-semibold hover:bg-[#edd19e] disabled:opacity-50 transition-colors cursor-pointer shrink-0"
          >
            {stage ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Sparkles className="w-3.5 h-3.5" />
            )}
            {stage ? 'Synthesizing…' : 'Generate Study Suite'}
          </button>
        </div>
      </div>
    </div>
  );
}
