import JSZip from 'jszip';
import mammoth from 'mammoth';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type {
  AttachedSourceMeta,
  DocumentTextStats,
  ExtractedImagePayload,
} from '../types/study';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ParsedMaterialBundle {
  metas: AttachedSourceMeta[];
  combinedText: string;
  images: ExtractedImagePayload[];
  textStats: DocumentTextStats;
}

const MAX_TOTAL_CHARS = 42000;
const MAX_IMAGES = 4;

const STOPWORDS = new Set([
  'the', 'and', 'that', 'with', 'from', 'this', 'have', 'which', 'their', 'about',
  'into', 'through', 'during', 'before', 'after', 'above', 'below', 'between', 'under',
  'again', 'further', 'then', 'once', 'here', 'there', 'when', 'where', 'while', 'such',
  'each', 'other', 'some', 'more', 'most', 'only', 'also', 'than', 'very', 'both',
  'does', 'doing', 'done', 'been', 'being', 'were', 'will', 'would', 'could', 'should',
  'they', 'them', 'these', 'those', 'what', 'because', 'within', 'without', 'using',
  'used', 'make', 'makes', 'form', 'forms', 'page', 'slide', 'file', 'notes', 'study',
]);

function makeId(): string {
  return `src_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function detectKind(file: File): AttachedSourceMeta['kind'] {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'pdf' || file.type === 'application/pdf') return 'pdf';
  if (ext === 'docx' || file.type.includes('wordprocessingml')) return 'docx';
  if (ext === 'pptx' || file.type.includes('presentationml')) return 'pptx';
  if (ext === 'xlsx' || file.type.includes('spreadsheetml')) return 'xlsx';
  if (file.type.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp'].includes(ext)) {
    return 'image';
  }
  return 'text';
}

export function computeTextStats(text: string): DocumentTextStats {
  const cleaned = text.replace(/===.*?===/g, ' ').replace(/\[(Page|Slide|Sheet)[^\]]*\]/g, ' ');
  const words = cleaned.toLowerCase().match(/[a-z][a-z0-9'-]{2,}/g) ?? [];
  const wordCount = words.length;
  const sentences = cleaned.split(/[.!?]+/).map((s) => s.trim()).filter((s) => s.length > 8);
  const sentenceCount = Math.max(1, sentences.length);
  const unique = new Set(words);
  const lexicalDiversityPct = wordCount > 0 ? Math.min(100, Math.round((unique.size / wordCount) * 100)) : 0;

  const freq: Record<string, number> = {};
  for (const w of words) {
    if (w.length < 4 || STOPWORDS.has(w)) continue;
    freq[w] = (freq[w] ?? 0) + 1;
  }
  const topKeywords = Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([word, count]) => ({
      word: word.charAt(0).toUpperCase() + word.slice(1),
      count,
    }));

  return {
    wordCount,
    sentenceCount,
    estimatedReadMinutes: Math.max(1, Math.round(wordCount / 190)),
    lexicalDiversityPct,
    topKeywords,
  };
}

async function compressImageBlobToJpegBase64(blob: Blob, maxDim = 1280): Promise<string> {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, maxDim / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize canvas for image compression.');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
  return dataUrl.split(',')[1] ?? '';
}

async function parsePdfFile(
  file: File,
  allowImages: number
): Promise<{ text: string; images: ExtractedImagePayload[]; pageCount: number }> {
  const data = new Uint8Array(await file.arrayBuffer());
  const pdf = await pdfjsLib.getDocument({ data }).promise;
  const pageCount = pdf.numPages;
  const pagesToRead = Math.min(pageCount, 45);
  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= pagesToRead; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const strings = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .filter(Boolean);
    const pageLine = strings.join(' ').replace(/\s+/g, ' ').trim();
    if (pageLine) {
      pageTexts.push(`[Page ${pageNum}] ${pageLine}`);
    }
  }

  const combined = pageTexts.join('\n\n');
  const renderedImages: ExtractedImagePayload[] = [];

  if (combined.length < 180 && allowImages > 0) {
    const pagesToRender = Math.min(pageCount, allowImages, 3);
    for (let pageNum = 1; pageNum <= pagesToRender; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const viewport = page.getViewport({ scale: 1.4 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport }).promise;
        const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        const b64 = dataUrl.split(',')[1];
        if (b64) {
          renderedImages.push({
            name: `${file.name} (Page ${pageNum})`,
            mimeType: 'image/jpeg',
            base64: b64,
          });
        }
      }
    }
  }

  return { text: combined, images: renderedImages, pageCount };
}

async function parseDocxFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const result = await mammoth.extractRawText({ arrayBuffer: buffer });
  return result.value.replace(/\n{3,}/g, '\n\n').trim();
}

async function parsePptxFile(file: File): Promise<{ text: string; slideCount: number }> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const slideNames = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)/i)?.[1] ?? '0', 10);
      const nb = parseInt(b.match(/slide(\d+)/i)?.[1] ?? '0', 10);
      return na - nb;
    });

  const parser = new DOMParser();
  const slides: string[] = [];

  for (let i = 0; i < slideNames.length; i++) {
    const xmlText = await zip.files[slideNames[i]].async('text');
    const doc = parser.parseFromString(xmlText, 'application/xml');
    const textNodes = Array.from(doc.getElementsByTagNameNS('*', 't'));
    const content = textNodes
      .map((n) => n.textContent?.trim() ?? '')
      .filter(Boolean)
      .join(' ');
    if (content) {
      slides.push(`[Slide ${i + 1}] ${content}`);
    }
  }

  return { text: slides.join('\n\n'), slideCount: slideNames.length };
}

async function parseXlsxFile(file: File): Promise<{ text: string; sheetCount: number }> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const parser = new DOMParser();

  const sharedStrings: string[] = [];
  const ssFile = zip.files['xl/sharedStrings.xml'];
  if (ssFile) {
    const ssXml = await ssFile.async('text');
    const ssDoc = parser.parseFromString(ssXml, 'application/xml');
    const siNodes = Array.from(ssDoc.getElementsByTagNameNS('*', 'si'));
    for (const si of siNodes) {
      const ts = Array.from(si.getElementsByTagNameNS('*', 't'))
        .map((n) => n.textContent ?? '')
        .join('');
      sharedStrings.push(ts.trim());
    }
  }

  const sheetNames = Object.keys(zip.files)
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(name))
    .sort();

  const outSheets: string[] = [];
  for (let i = 0; i < sheetNames.length; i++) {
    const xmlText = await zip.files[sheetNames[i]].async('text');
    const doc = parser.parseFromString(xmlText, 'application/xml');
    const rows = Array.from(doc.getElementsByTagNameNS('*', 'row')).slice(0, 120);
    const rowLines: string[] = [];
    for (const row of rows) {
      const cells = Array.from(row.getElementsByTagNameNS('*', 'c'));
      const vals = cells
        .map((c) => {
          const t = c.getAttribute('t');
          const v = c.getElementsByTagNameNS('*', 'v')[0]?.textContent?.trim() ?? '';
          if (t === 's') {
            const idx = parseInt(v, 10);
            return Number.isFinite(idx) ? (sharedStrings[idx] ?? '') : '';
          }
          return v;
        })
        .filter(Boolean);
      if (vals.length > 0) rowLines.push(vals.join(' | '));
    }
    if (rowLines.length > 0) {
      outSheets.push(`[Sheet ${i + 1}]\n${rowLines.join('\n')}`);
    }
  }

  return { text: outSheets.join('\n\n'), sheetCount: sheetNames.length };
}

async function parseOdtOrEpub(file: File): Promise<string> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer());
  const parser = new DOMParser();
  const chunks: string[] = [];
  for (const [name, entry] of Object.entries(zip.files)) {
    if (entry.dir) continue;
    if (name === 'content.xml' || /\.(xhtml|html|xml)$/i.test(name)) {
      if (name.includes('META-INF') || name.includes('styles.xml')) continue;
      const raw = await entry.async('text');
      const doc = parser.parseFromString(raw, name.endsWith('.xml') ? 'application/xml' : 'text/html');
      const txt = (doc.documentElement?.textContent ?? '').replace(/\s+/g, ' ').trim();
      if (txt.length > 30) chunks.push(txt);
    }
  }
  return chunks.join('\n\n').trim();
}

function cleanPlainText(raw: string, filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'html' || ext === 'htm') {
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    return (doc.body.textContent ?? raw).replace(/\s+/g, ' ').trim();
  }
  if (ext === 'rtf') {
    return raw
      .replace(/\\[a-z]+\d*\s?/gi, ' ')
      .replace(/[{}]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return raw.trim();
}

export async function parseStudyFiles(
  files: File[],
  extraNotes = ''
): Promise<ParsedMaterialBundle> {
  const metas: AttachedSourceMeta[] = [];
  const textBlocks: string[] = [];
  const images: ExtractedImagePayload[] = [];

  for (const file of files) {
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    const kind = detectKind(file);
    const remainingImageSlots = Math.max(0, MAX_IMAGES - images.length);

    if (kind === 'pdf') {
      const { text, images: pdfImgs, pageCount } = await parsePdfFile(file, remainingImageSlots);
      if (text) {
        textBlocks.push(`=== FILE: ${file.name} (PDF, ${pageCount} pages) ===\n${text}`);
      }
      images.push(...pdfImgs);
      metas.push({
        id: makeId(),
        name: file.name,
        kind,
        sizeBytes: file.size,
        detail: `${pageCount} ${pageCount === 1 ? 'page' : 'pages'}${pdfImgs.length ? ' · vision scan' : ''}`,
      });
    } else if (kind === 'docx') {
      const text = await parseDocxFile(file);
      if (text) {
        textBlocks.push(`=== FILE: ${file.name} (Word Document) ===\n${text}`);
      }
      metas.push({
        id: makeId(),
        name: file.name,
        kind,
        sizeBytes: file.size,
        detail: `${Math.max(1, Math.round(text.split(/\s+/).length))} words`,
      });
    } else if (kind === 'pptx') {
      const { text, slideCount } = await parsePptxFile(file);
      if (text) {
        textBlocks.push(`=== FILE: ${file.name} (PowerPoint, ${slideCount} slides) ===\n${text}`);
      }
      metas.push({
        id: makeId(),
        name: file.name,
        kind,
        sizeBytes: file.size,
        detail: `${slideCount} ${slideCount === 1 ? 'slide' : 'slides'}`,
      });
    } else if (kind === 'xlsx') {
      const { text, sheetCount } = await parseXlsxFile(file);
      if (text) {
        textBlocks.push(`=== FILE: ${file.name} (Spreadsheet, ${sheetCount} sheets) ===\n${text}`);
      }
      metas.push({
        id: makeId(),
        name: file.name,
        kind,
        sizeBytes: file.size,
        detail: `${sheetCount} ${sheetCount === 1 ? 'sheet' : 'sheets'}`,
      });
    } else if (kind === 'image') {
      if (remainingImageSlots > 0) {
        const base64 = await compressImageBlobToJpegBase64(file);
        images.push({ name: file.name, mimeType: 'image/jpeg', base64 });
      }
      metas.push({
        id: makeId(),
        name: file.name,
        kind,
        sizeBytes: file.size,
        detail: 'Visual note scan',
      });
    } else if (ext === 'odt' || ext === 'epub') {
      const text = await parseOdtOrEpub(file);
      if (text) {
        textBlocks.push(`=== FILE: ${file.name} ===\n${text}`);
      }
      metas.push({
        id: makeId(),
        name: file.name,
        kind: 'text',
        sizeBytes: file.size,
        detail: `${Math.max(1, Math.round(text.split(/\s+/).length))} words`,
      });
    } else {
      const raw = await file.text();
      const cleaned = cleanPlainText(raw, file.name);
      if (cleaned) {
        textBlocks.push(`=== FILE: ${file.name} ===\n${cleaned}`);
      }
      metas.push({
        id: makeId(),
        name: file.name,
        kind: 'text',
        sizeBytes: file.size,
        detail: `${Math.max(1, Math.round(cleaned.split(/\s+/).length))} words`,
      });
    }
  }

  if (extraNotes.trim()) {
    textBlocks.push(`=== PASTED STUDY NOTES ===\n${extraNotes.trim()}`);
    if (files.length === 0) {
      metas.push({
        id: makeId(),
        name: 'Study_Notes.txt',
        kind: 'text',
        sizeBytes: extraNotes.length,
        detail: `${extraNotes.trim().split(/\s+/).length} words`,
      });
    }
  }

  const combinedText = textBlocks.join('\n\n').slice(0, MAX_TOTAL_CHARS);
  const textStats = computeTextStats(combinedText);
  return { metas, combinedText, images, textStats };
}
