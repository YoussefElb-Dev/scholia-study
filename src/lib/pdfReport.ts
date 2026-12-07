import type {
  DeckProgress,
  LineMatchPair,
  StudyDeck,
  TestAttemptReport,
  TestReportQuestionItem,
} from '../types/study';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function createMcqTestReport(
  deck: StudyDeck,
  progress: DeckProgress,
  mode: 'practice' | 'timed',
  durationSeconds?: number
): TestAttemptReport {
  const existingCount = (progress.testReports ?? []).length;
  const confidenceMap = progress.mcqConfidence ?? {};

  const items: TestReportQuestionItem[] = deck.mcqs.map((q, idx) => {
    const selectedIndex = progress.mcqAnswers[q.id];
    const hasAnswer = selectedIndex !== undefined;
    const isCorrect = hasAnswer && selectedIndex === q.correctIndex;
    const status: 'correct' | 'wrong' | 'unanswered' = !hasAnswer
      ? 'unanswered'
      : isCorrect
        ? 'correct'
        : 'wrong';

    return {
      questionNumber: idx + 1,
      questionId: q.id,
      question: q.question,
      options: [...q.options],
      selectedIndex,
      correctIndex: q.correctIndex,
      selectedLabel:
        hasAnswer && selectedIndex !== undefined
          ? `${OPTION_LETTERS[selectedIndex] ?? String(selectedIndex + 1)}. ${q.options[selectedIndex] ?? ''}`
          : undefined,
      correctLabel: `${OPTION_LETTERS[q.correctIndex] ?? 'A'}. ${q.options[q.correctIndex] ?? ''}`,
      isCorrect,
      status,
      topicTag: q.topicTag || deck.subject,
      difficulty: q.difficulty || 'Core',
      confidence: confidenceMap[q.id],
      explanation: q.explanation,
    };
  });

  const totalQuestions = items.length;
  const answeredCount = items.filter((i) => i.status !== 'unanswered').length;
  const correctCount = items.filter((i) => i.status === 'correct').length;
  const wrongCount = items.filter((i) => i.status === 'wrong').length;
  const unansweredCount = items.filter((i) => i.status === 'unanswered').length;
  const scorePct = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  return {
    id: `report_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    attemptNumber: existingCount + 1,
    deckId: deck.id,
    deckTitle: deck.title,
    subject: deck.subject,
    takenAt: new Date().toISOString(),
    mode,
    totalQuestions,
    answeredCount,
    correctCount,
    wrongCount,
    unansweredCount,
    scorePct,
    durationSeconds,
    items,
  };
}

export function createPaperMatchTestReport(
  deck: StudyDeck,
  roundTitle: string,
  leftItems: LineMatchPair[],
  rightItems: LineMatchPair[],
  paperAnswers: Record<string, string>,
  letterByPairId: Record<string, string>,
  attemptNumber: number
): TestAttemptReport {
  const defByLetter: Record<string, string> = {};
  rightItems.forEach((item) => {
    const ltr = letterByPairId[item.id];
    if (ltr) defByLetter[ltr] = item.definition;
  });

  const items: TestReportQuestionItem[] = leftItems.map((item, idx) => {
    const selectedLetter = paperAnswers[item.id]?.trim().toUpperCase() || undefined;
    const correctLetter = letterByPairId[item.id] ?? 'A';
    const isCorrect = Boolean(selectedLetter && selectedLetter === correctLetter);
    const status: 'correct' | 'wrong' | 'unanswered' = !selectedLetter
      ? 'unanswered'
      : isCorrect
        ? 'correct'
        : 'wrong';

    const selectedDef = selectedLetter ? defByLetter[selectedLetter] : undefined;
    const options = [
      `${correctLetter}. ${item.definition}`,
      ...(selectedLetter && !isCorrect && selectedDef
        ? [`${selectedLetter}. ${selectedDef}`]
        : []),
    ];

    return {
      questionNumber: idx + 1,
      questionId: item.id,
      question: `Match Term: ${item.term}`,
      options,
      selectedIndex: selectedLetter ? (isCorrect ? 0 : 1) : undefined,
      correctIndex: 0,
      selectedLabel: selectedLetter
        ? `[${selectedLetter}] ${selectedDef ?? 'Selected letter'}`
        : undefined,
      correctLabel: `[${correctLetter}] ${item.definition}`,
      isCorrect,
      status,
      topicTag: roundTitle,
      difficulty: 'Matching',
      explanation: `“${item.term}” matches [${correctLetter}]: ${item.definition}`,
    };
  });

  const totalQuestions = items.length;
  const answeredCount = items.filter((i) => i.status !== 'unanswered').length;
  const correctCount = items.filter((i) => i.status === 'correct').length;
  const wrongCount = items.filter((i) => i.status === 'wrong').length;
  const unansweredCount = items.filter((i) => i.status === 'unanswered').length;
  const scorePct = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

  return {
    id: `report_match_${Date.now().toString(36)}`,
    attemptNumber,
    deckId: deck.id,
    deckTitle: `${deck.title} (${roundTitle})`,
    subject: deck.subject,
    takenAt: new Date().toISOString(),
    mode: 'matching-paper',
    totalQuestions,
    answeredCount,
    correctCount,
    wrongCount,
    unansweredCount,
    scorePct,
    items,
  };
}

function sanitizePdfText(input: string): string {
  return input
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[—–]/g, '-')
    .replace(/•/g, '*')
    .replace(/…/g, '...')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapText(text: string, maxChars: number): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [''];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ' ' + word;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates a genuine multi-page vector PDF 1.4 binary document with right answers
 * highlighted in Emerald Green and wrong answers highlighted in Coral Red, and downloads it.
 */
export function exportTestReportPdf(report: TestAttemptReport): void {
  const pageWidth = 612; // 8.5 in * 72 pt
  const pageHeight = 792; // 11 in * 72 pt
  const marginX = 40;
  const contentWidth = pageWidth - marginX * 2;

  const pages: string[][] = [];
  let currentOps: string[] = [];
  let cursorY = pageHeight - 44;

  const startNewPage = () => {
    if (currentOps.length > 0) {
      pages.push(currentOps);
    }
    currentOps = [];
    cursorY = pageHeight - 44;
  };

  const ensureSpace = (neededHeight: number) => {
    if (cursorY - neededHeight < 48) {
      startNewPage();
    }
  };

  const drawRect = (
    x: number,
    topY: number,
    w: number,
    h: number,
    fillRgb: [number, number, number],
    strokeRgb?: [number, number, number]
  ) => {
    const bottomY = topY - h;
    currentOps.push(
      `q ${fillRgb[0].toFixed(3)} ${fillRgb[1].toFixed(3)} ${fillRgb[2].toFixed(3)} rg`
    );
    if (strokeRgb) {
      currentOps.push(
        `${strokeRgb[0].toFixed(3)} ${strokeRgb[1].toFixed(3)} ${strokeRgb[2].toFixed(3)} RG 0.8 w ${x.toFixed(1)} ${bottomY.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} B Q`
      );
    } else {
      currentOps.push(`${x.toFixed(1)} ${bottomY.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)} re f Q`);
    }
  };

  const drawText = (
    text: string,
    x: number,
    y: number,
    font: 'F1' | 'F2',
    size: number,
    rgb: [number, number, number]
  ) => {
    currentOps.push(
      `BT /${font} ${size} Tf ${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg ${x.toFixed(1)} ${y.toFixed(1)} Td (${sanitizePdfText(text)}) Tj ET`
    );
  };

  // Top Report Header Banner
  drawRect(marginX, cursorY, contentWidth, 74, [0.07, 0.07, 0.09], [0.898, 0.757, 0.522]);
  drawText('SCHOLIA — OFFICIAL GRADED TEST REPORT', marginX + 14, cursorY - 20, 'F2', 11, [
    0.898,
    0.757,
    0.522,
  ]);
  drawText(report.deckTitle.slice(0, 68), marginX + 14, cursorY - 40, 'F2', 15, [0.96, 0.95, 0.92]);
  const dateStr = new Date(report.takenAt).toLocaleString();
  drawText(
    `Attempt #${report.attemptNumber}  |  Subject: ${report.subject}  |  Mode: ${report.mode.toUpperCase()}  |  Taken: ${dateStr}`,
    marginX + 14,
    cursorY - 58,
    'F1',
    9,
    [0.74, 0.72, 0.68]
  );
  cursorY -= 86;

  // Score Summary Strip (Right in Emerald, Wrong in Coral)
  drawRect(marginX, cursorY, contentWidth, 42, [0.96, 0.96, 0.97], [0.82, 0.82, 0.85]);
  drawText(
    `FINAL SCORE: ${report.correctCount} / ${report.totalQuestions} (${report.scorePct}%)`,
    marginX + 14,
    cursorY - 18,
    'F2',
    12,
    [0.08, 0.08, 0.1]
  );
  drawText(
    `RIGHT: ${report.correctCount} (Highlighted Green)`,
    marginX + 225,
    cursorY - 18,
    'F2',
    10,
    [0.04, 0.47, 0.27]
  );
  drawText(
    `WRONG: ${report.wrongCount} (Highlighted Red)`,
    marginX + 385,
    cursorY - 18,
    'F2',
    10,
    [0.72, 0.11, 0.11]
  );
  drawText(
    `Answered: ${report.answeredCount}/${report.totalQuestions}   |   Unanswered: ${report.unansweredCount}`,
    marginX + 14,
    cursorY - 33,
    'F1',
    8.5,
    [0.35, 0.35, 0.4]
  );
  cursorY -= 56;

  // Render each Question with Right & Wrong Highlighted
  for (const item of report.items) {
    const stemLines = wrapText(`Q${item.questionNumber}. ${item.question}`, 84);
    const explLines = item.explanation ? wrapText(`Explanation: ${item.explanation}`, 88) : [];

    // Estimate height needed for this question block
    const estHeight =
      26 +
      stemLines.length * 13 +
      item.options.length * 22 +
      (explLines.length > 0 ? explLines.length * 11 + 10 : 0) +
      18;
    ensureSpace(Math.min(estHeight, 260));

    // Question Status Header Bar
    const isRight = item.status === 'correct';
    const isWrong = item.status === 'wrong';

    const headerFill: [number, number, number] = isRight
      ? [0.86, 0.98, 0.91] // Soft emerald fill
      : isWrong
        ? [0.99, 0.89, 0.89] // Soft coral-red fill
        : [0.95, 0.94, 0.88]; // Unanswered warm amber

    const headerStroke: [number, number, number] = isRight
      ? [0.09, 0.64, 0.36]
      : isWrong
        ? [0.86, 0.2, 0.2]
        : [0.75, 0.6, 0.25];

    const headerTextRgb: [number, number, number] = isRight
      ? [0.04, 0.44, 0.24]
      : isWrong
        ? [0.65, 0.1, 0.1]
        : [0.48, 0.36, 0.1];

    const statusBadge = isRight
      ? '[RIGHT / CORRECT]'
      : isWrong
        ? '[WRONG / INCORRECT]'
        : '[UNANSWERED]';

    drawRect(marginX, cursorY, contentWidth, 20, headerFill, headerStroke);
    drawText(
      `QUESTION ${item.questionNumber} OF ${report.totalQuestions}   ${statusBadge}`,
      marginX + 10,
      cursorY - 14,
      'F2',
      9.5,
      headerTextRgb
    );
    drawText(
      `${item.topicTag}  |  ${item.difficulty}${item.confidence ? `  |  Confidence: ${item.confidence.toUpperCase()}` : ''}`,
      marginX + 275,
      cursorY - 14,
      'F1',
      8.5,
      [0.25, 0.25, 0.3]
    );
    cursorY -= 26;

    // Question Stem
    for (const line of stemLines) {
      ensureSpace(16);
      drawText(line, marginX + 6, cursorY - 10, 'F2', 10, [0.1, 0.1, 0.12]);
      cursorY -= 13;
    }
    cursorY -= 4;

    // Options with Right (Emerald Green) & Wrong (Coral Red) Highlight Boxes
    for (let optIdx = 0; optIdx < item.options.length; optIdx++) {
      const optText = item.options[optIdx];
      const letter = OPTION_LETTERS[optIdx] ?? String(optIdx + 1);
      const isCorrectOpt = optIdx === item.correctIndex;
      const isSelectedOpt = item.selectedIndex === optIdx;

      let tag = '';
      if (isCorrectOpt && isSelectedOpt) {
        tag = '  [YOUR ANSWER - RIGHT]';
      } else if (isCorrectOpt) {
        tag = '  [CORRECT ANSWER]';
      } else if (isSelectedOpt && !isCorrectOpt) {
        tag = '  [YOUR ANSWER - WRONG]';
      }

      const prefix = report.mode === 'matching-paper' ? '' : `${letter}. `;
      const optLines = wrapText(`${prefix}${optText}${tag}`, 82);
      const boxH = optLines.length * 12 + 6;
      ensureSpace(boxH + 4);

      if (isCorrectOpt) {
        drawRect(marginX + 8, cursorY, contentWidth - 16, boxH, [0.88, 0.98, 0.92], [0.1, 0.65, 0.38]);
      } else if (isSelectedOpt && !isCorrectOpt) {
        drawRect(marginX + 8, cursorY, contentWidth - 16, boxH, [0.99, 0.89, 0.89], [0.85, 0.22, 0.22]);
      } else {
        drawRect(marginX + 8, cursorY, contentWidth - 16, boxH, [0.975, 0.975, 0.98], [0.86, 0.86, 0.88]);
      }

      const optTextColor: [number, number, number] = isCorrectOpt
        ? [0.03, 0.42, 0.22]
        : isSelectedOpt
          ? [0.65, 0.1, 0.1]
          : [0.22, 0.22, 0.26];

      const optFont: 'F1' | 'F2' = isCorrectOpt || isSelectedOpt ? 'F2' : 'F1';
      let lineY = cursorY - 11;
      for (const ol of optLines) {
        drawText(ol, marginX + 16, lineY, optFont, 9, optTextColor);
        lineY -= 12;
      }
      cursorY -= boxH + 3;
    }

    // Explanation
    if (explLines.length > 0) {
      cursorY -= 2;
      for (const el of explLines) {
        ensureSpace(14);
        drawText(el, marginX + 10, cursorY - 9, 'F1', 8.5, [0.32, 0.32, 0.36]);
        cursorY -= 11;
      }
    }

    cursorY -= 12;
  }

  if (currentOps.length > 0) {
    pages.push(currentOps);
  }

  // Assemble valid PDF 1.4 file
  const objects: string[] = [];
  const addObj = (body: string) => {
    objects.push(body);
    return objects.length;
  };

  const fontRegularId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const fontBoldId = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  const pagesTreeId = addObj(''); // placeholder
  const pageObjIds: number[] = [];

  for (let p = 0; p < pages.length; p++) {
    const footerOp = `BT /F1 8 Tf 0.45 0.45 0.48 rg ${marginX} 22 Td (SCHOLIA Graded Test Report  -  Page ${p + 1} of ${pages.length}) Tj ET`;
    const streamContent = [...pages[p], footerOp].join('\n');
    const streamId = addObj(
      `<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream`
    );
    const pageId = addObj(
      `<< /Type /Page /Parent ${pagesTreeId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontRegularId} 0 R /F2 ${fontBoldId} 0 R >> >> /Contents ${streamId} 0 R >>`
    );
    pageObjIds.push(pageId);
  }

  objects[pagesTreeId - 1] = `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>`;
  const catalogId = addObj(`<< /Type /Catalog /Pages ${pagesTreeId} 0 R >>`);

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (let i = 0; i < objects.length; i++) {
    offsets.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = report.deckTitle.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 45);
  a.href = url;
  a.download = `SCHOLIA_Test_Report_${safeName}_Attempt_${report.attemptNumber}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Opens a dedicated, print-ready Official Graded Test Report with right (emerald green)
 * and wrong (coral red) answers highlighted, and triggers the browser print / Save-as-PDF dialog.
 */
export function printTestReport(report: TestAttemptReport): void {
  const escapeHtml = (str: string) =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const questionsHtml = report.items
    .map((item) => {
      const isRight = item.status === 'correct';
      const isWrong = item.status === 'wrong';
      const statusClass = isRight ? 'status-right' : isWrong ? 'status-wrong' : 'status-unanswered';
      const statusText = isRight
        ? '✓ RIGHT / CORRECT'
        : isWrong
          ? '✗ WRONG / INCORRECT'
          : '— UNANSWERED';

      const optionsHtml = item.options
        .map((opt, idx) => {
          const letter = OPTION_LETTERS[idx] ?? String(idx + 1);
          const isCorrectOpt = idx === item.correctIndex;
          const isSelectedOpt = item.selectedIndex === idx;

          let optClass = 'opt-neutral';
          let badge = '';
          if (isCorrectOpt && isSelectedOpt) {
            optClass = 'opt-right';
            badge = '<span class="tag tag-right">✓ Your Answer (Correct)</span>';
          } else if (isCorrectOpt) {
            optClass = 'opt-right';
            badge = '<span class="tag tag-right">✓ Correct Answer</span>';
          } else if (isSelectedOpt && !isCorrectOpt) {
            optClass = 'opt-wrong';
            badge = '<span class="tag tag-wrong">✗ Your Answer (Wrong)</span>';
          }

          const prefix = report.mode === 'matching-paper' ? '' : `<strong>${letter}.</strong> `;
          return `<div class="opt ${optClass}"><div>${prefix}${escapeHtml(opt)}</div>${badge}</div>`;
        })
        .join('');

      return `
        <div class="q-card ${statusClass}">
          <div class="q-header">
            <span class="q-num">Question ${item.questionNumber} of ${report.totalQuestions}</span>
            <span class="q-meta">${escapeHtml(item.topicTag)} · ${escapeHtml(item.difficulty)}${item.confidence ? ` · Confidence: ${escapeHtml(item.confidence)}` : ''}</span>
            <span class="q-badge">${statusText}</span>
          </div>
          <div class="q-stem">${escapeHtml(item.question)}</div>
          <div class="q-options">${optionsHtml}</div>
          ${item.explanation ? `<div class="q-expl"><strong>Explanation:</strong> ${escapeHtml(item.explanation)}</div>` : ''}
        </div>
      `;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>SCHOLIA Official Graded Test Report — ${escapeHtml(report.deckTitle)}</title>
  <style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 28px; color: #111827; background: #FFFFFF; }
    .banner { background: #111113; color: #F4F1EA; padding: 20px 24px; border-radius: 12px; border: 2px solid #E5C185; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: center; }
    .eyebrow { font-family: monospace; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #E5C185; }
    .title { font-family: Georgia, serif; font-size: 24px; font-weight: 700; margin: 4px 0; }
    .meta { font-size: 12px; color: #B8B3A8; }
    .score-box { text-align: right; }
    .score-big { font-family: Georgia, serif; font-size: 30px; font-weight: 700; color: #E5C185; }
    .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 22px; }
    .stat-card { padding: 12px 14px; border-radius: 10px; border: 1px solid #E5E7EB; background: #F9FAFB; }
    .stat-right { background: #ECFDF5; border-color: #10B981; color: #065F46; }
    .stat-wrong { background: #FEF2F2; border-color: #EF4444; color: #991B1B; }
    .stat-label { font-family: monospace; font-size: 10px; text-transform: uppercase; font-weight: 700; }
    .stat-val { font-size: 20px; font-weight: 700; margin-top: 2px; }
    .q-card { border-radius: 10px; border: 1.5px solid #D1D5DB; padding: 14px 16px; margin-bottom: 14px; page-break-inside: avoid; }
    .status-right { border-color: #10B981; background: #F0FDF4; }
    .status-wrong { border-color: #EF4444; background: #FEF2F2; }
    .status-unanswered { border-color: #F59E0B; background: #FFFBEB; }
    .q-header { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; font-size: 12px; }
    .q-num { font-weight: 700; font-family: monospace; }
    .q-meta { color: #4B5563; font-size: 11px; }
    .q-badge { font-family: monospace; font-size: 11px; font-weight: 700; padding: 2px 8px; border-radius: 6px; }
    .status-right .q-badge { background: #10B981; color: #FFFFFF; }
    .status-wrong .q-badge { background: #EF4444; color: #FFFFFF; }
    .status-unanswered .q-badge { background: #F59E0B; color: #FFFFFF; }
    .q-stem { font-size: 14px; font-weight: 600; margin-bottom: 10px; line-height: 1.45; color: #111827; }
    .q-options { display: flex; flex-direction: column; gap: 6px; }
    .opt { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 8px 12px; border-radius: 8px; font-size: 13px; border: 1px solid #E5E7EB; background: #FFFFFF; }
    .opt-right { background: #D1FAE5 !important; border: 1.5px solid #059669 !important; color: #065F46 !important; font-weight: 600; }
    .opt-wrong { background: #FEE2E2 !important; border: 1.5px solid #DC2626 !important; color: #991B1B !important; font-weight: 600; }
    .tag { font-family: monospace; font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 4px; white-space: nowrap; }
    .tag-right { background: #059669; color: #FFFFFF; }
    .tag-wrong { background: #DC2626; color: #FFFFFF; }
    .q-expl { margin-top: 9px; padding-top: 8px; border-top: 1px dashed #D1D5DB; font-size: 12px; color: #374151; line-height: 1.4; }
  </style>
</head>
<body>
  <div class="banner">
    <div>
      <div class="eyebrow">SCHOLIA · Official Graded Test Report · Attempt #${report.attemptNumber}</div>
      <div class="title">${escapeHtml(report.deckTitle)}</div>
      <div class="meta">Subject: ${escapeHtml(report.subject)} · Mode: ${escapeHtml(report.mode.toUpperCase())} · Date: ${escapeHtml(new Date(report.takenAt).toLocaleString())}</div>
    </div>
    <div class="score-box">
      <div class="score-big">${report.correctCount} / ${report.totalQuestions} (${report.scorePct}%)</div>
      <div class="meta">Answered: ${report.answeredCount} of ${report.totalQuestions}</div>
    </div>
  </div>
  <div class="summary-grid">
    <div class="stat-card">
      <div class="stat-label">Total Questions</div>
      <div class="stat-val">${report.totalQuestions}</div>
    </div>
    <div class="stat-card stat-right">
      <div class="stat-label">Right (Highlighted Green)</div>
      <div class="stat-val">${report.correctCount}</div>
    </div>
    <div class="stat-card stat-wrong">
      <div class="stat-label">Wrong (Highlighted Red)</div>
      <div class="stat-val">${report.wrongCount}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Unanswered</div>
      <div class="stat-val">${report.unansweredCount}</div>
    </div>
  </div>
  ${questionsHtml}
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 250);
    };
  </script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=960,height=800');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  } else {
    exportTestReportPdf(report);
  }
}
