export interface Env {
  ASSETS: Fetcher;
  AI?: {
    run: (model: string, input: Record<string, unknown>) => Promise<unknown>;
  };
  GEMINI_API_KEY?: string;
  GEMINI_API_BASE?: string;
  DEFAULT_GEMINI_MODEL?: string;
}

interface IncomingImage {
  name: string;
  mimeType: string;
  base64: string;
}

interface GenerateStudyRequest {
  title?: string;
  sourceText?: string;
  images?: IncomingImage[];
  filesMeta?: Array<{ id?: string; name: string; kind: string; sizeBytes: number; detail: string }>;
  difficulty?: 'foundational' | 'standard' | 'rigorous';
  focusPrompt?: string;
}

interface TutorRequest {
  question: string;
  deckTitle: string;
  contextSnippet: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}

interface GenerateMoreRequest {
  deckTitle: string;
  sourceText: string;
  kind: 'mcqs' | 'lineMatch' | 'flashcards';
  existingQuestions?: string[];
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-Gemini-Api-Key, X-Gemini-Base-Url, X-Gemini-Model',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  });
}

function extractJsonObject(raw: string): Record<string, unknown> {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1)) as Record<string, unknown>;
    }
    throw new Error('Model returned malformed JSON.');
  }
}

function isOpenAiCompatibleBase(baseUrl: string): boolean {
  const clean = baseUrl.replace(/\/+$/, '').toLowerCase();
  if (clean.includes('generativelanguage.googleapis.com')) return false;
  return clean.endsWith('/v1') || clean.includes('/openai') || clean.includes('127.0.0.1') || clean.includes('localhost');
}

async function callGeminiOrProxy({
  apiKey,
  baseUrl,
  model,
  systemPrompt,
  userPrompt,
  images,
  expectJson,
}: {
  apiKey: string;
  baseUrl: string;
  model: string;
  systemPrompt: string;
  userPrompt: string;
  images?: IncomingImage[];
  expectJson: boolean;
}): Promise<{ text: string; providerLabel: string }> {
  const normalizedBase = (baseUrl || 'https://generativelanguage.googleapis.com/v1beta').replace(/\/+$/, '');

  if (isOpenAiCompatibleBase(normalizedBase)) {
    const contentParts: Array<Record<string, unknown>> = [{ type: 'text', text: userPrompt }];
    for (const img of images ?? []) {
      contentParts.push({
        type: 'image_url',
        image_url: { url: `data:${img.mimeType};base64,${img.base64}` },
      });
    }

    const resp = await fetch(`${normalizedBase}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.35,
        ...(expectJson ? { response_format: { type: 'json_object' } } : {}),
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: images && images.length > 0 ? contentParts : userPrompt },
        ],
      }),
    });

    if (!resp.ok) {
      const errText = await resp.text();
      throw new Error(`Gemini Proxy HTTP ${resp.status}: ${errText.slice(0, 260)}`);
    }
    const data = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim() ?? '';
    if (!text) throw new Error('Gemini proxy returned empty content.');
    return { text, providerLabel: `Gemini Proxy (${model})` };
  }

  const parts: Array<Record<string, unknown>> = [{ text: userPrompt }];
  for (const img of images ?? []) {
    parts.push({
      inline_data: {
        mime_type: img.mimeType,
        data: img.base64,
      },
    });
  }

  const cleanModel = model.replace(/^models\//, '');
  const url = `${normalizedBase}/models/${encodeURIComponent(cleanModel)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const resp = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts }],
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 8192,
        ...(expectJson ? { responseMimeType: 'application/json' } : {}),
      },
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Gemini API HTTP ${resp.status}: ${errText.slice(0, 260)}`);
  }

  const data = (await resp.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('').trim() ?? '';
  if (!text) throw new Error('Gemini API returned empty content.');
  return { text, providerLabel: `Google Gemini (${cleanModel})` };
}

async function callWorkersAi({
  env,
  systemPrompt,
  userPrompt,
  images,
  expectJson,
}: {
  env: Env;
  systemPrompt: string;
  userPrompt: string;
  images?: IncomingImage[];
  expectJson: boolean;
}): Promise<{ text: string; providerLabel: string }> {
  if (!env.AI) {
    throw new Error('No Gemini API key configured and Cloudflare Workers AI binding is unavailable.');
  }

  let enrichedPrompt = userPrompt;

  if (images && images.length > 0) {
    const visionNotes: string[] = [];
    for (const img of images.slice(0, 2)) {
      try {
        const visionOut = (await env.AI.run('@cf/meta/llama-3.2-11b-vision-instruct', {
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: 'Transcribe all visible text, headings, equations, labels, and diagram concepts from this study material image accurately.',
                },
                {
                  type: 'image_url',
                  image_url: { url: `data:${img.mimeType};base64,${img.base64}` },
                },
              ],
            },
          ],
          max_tokens: 1400,
        })) as { response?: string; choices?: Array<{ message?: { content?: string } }> };
        const extracted = visionOut.response || visionOut.choices?.[0]?.message?.content || '';
        if (extracted.trim()) {
          visionNotes.push(`[Image ${img.name}]\n${extracted.trim()}`);
        }
      } catch {
        // Continue if vision model fails on an image
      }
    }
    if (visionNotes.length > 0) {
      enrichedPrompt = `${userPrompt}\n\nTRANSCRIBED IMAGE CONTENT:\n${visionNotes.join('\n\n')}`;
    }
  }

  const result = (await env.AI.run('@cf/meta/llama-3.1-8b-instruct-fast', {
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: enrichedPrompt },
    ],
    max_tokens: 3400,
    temperature: 0.25,
  })) as { response?: string | Record<string, unknown>; choices?: Array<{ message?: { content?: string } }> };

  let text = '';
  if (typeof result.response === 'string') {
    text = result.response;
  } else if (result.response && typeof result.response === 'object') {
    text = JSON.stringify(result.response);
  } else if (result.choices?.[0]?.message?.content) {
    text = result.choices[0].message.content;
  }

  if (!text.trim()) {
    throw new Error('Workers AI returned empty response.');
  }
  return { text, providerLabel: 'Cloudflare Workers AI (Llama 3.1 Fast)' };
}

async function runModel(
  request: Request,
  env: Env,
  params: {
    systemPrompt: string;
    userPrompt: string;
    images?: IncomingImage[];
    expectJson: boolean;
  }
): Promise<{ text: string; providerLabel: string }> {
  const headerKey = request.headers.get('X-Gemini-Api-Key')?.trim() ?? '';
  const serverKey = env.GEMINI_API_KEY?.trim() ?? '';
  const apiKey = headerKey || serverKey;
  const baseUrl =
    request.headers.get('X-Gemini-Base-Url')?.trim() ||
    env.GEMINI_API_BASE?.trim() ||
    'https://generativelanguage.googleapis.com/v1beta';
  const model =
    request.headers.get('X-Gemini-Model')?.trim() ||
    env.DEFAULT_GEMINI_MODEL ||
    'gemini-2.5-flash';

  if (apiKey) {
    try {
      return await callGeminiOrProxy({
        apiKey,
        baseUrl,
        model,
        ...params,
      });
    } catch (err) {
      if (headerKey || !env.AI) {
        throw err;
      }
    }
  }

  return callWorkersAi({ env, ...params });
}

const STUDY_DECK_SYSTEM_PROMPT = `You are SCHOLIA, an elite academic curriculum designer and exam author.
Given any student learning material (notes, PDFs, Word docs, PowerPoint slides, or images), synthesize an extraordinary, accurate, deeply educational JSON study suite strictly grounded in the provided material.

Return ONLY valid JSON matching this exact schema (no markdown fences, no extra prose):
{
  "title": "Concise academic title (3-7 words)",
  "subject": "Subject discipline (e.g., Biology, Physics, History, Computer Science)",
  "estimatedMinutes": 18,
  "executiveSummary": "2-3 sharp sentences summarizing the core thesis and structure of the material.",
  "keyTakeaways": ["5 concise, high-signal exam takeaways"],
  "studyGuide": [
    {
      "id": "sec-1",
      "title": "Section heading",
      "tag": "Core Concept | Mechanism | Process | Analysis",
      "summary": "Clear 2-sentence conceptual overview",
      "bullets": ["3-5 crisp, exam-ready bullet points"],
      "keyTerms": [{ "term": "Term", "definition": "Clear 8-18 word definition" }],
      "subtopics": [
        { "id": "sub-1a", "title": "Subtopic name", "tag": "Detail", "detail": "1-2 crisp sentences" }
      ]
    }
  ],
  "mcqs": [
    {
      "id": "q-1",
      "question": "Thoughtful multiple-choice question testing real understanding",
      "options": ["Option A text", "Option B text", "Option C text", "Option D text"],
      "correctIndex": 1,
      "explanation": "2 concise sentences explaining why the correct answer is right and why key distractors are wrong.",
      "topicTag": "Matching section title",
      "difficulty": "Core | Applied | Synthesis"
    }
  ],
  "lineMatchRounds": [
    {
      "id": "match-1",
      "title": "Round 1 — Core Terminology",
      "subtitle": "Connect each term on the left to its exact definition on the right.",
      "pairs": [
        { "id": "p-1", "term": "Concise Term (1-4 words)", "definition": "Crisp distinct definition (7-16 words)" }
      ]
    }
  ],
  "flashcards": [
    {
      "id": "fc-1",
      "front": "Sharp recall prompt or term",
      "back": "Clear, complete answer",
      "hint": "Brief memory cue",
      "topicTag": "Section tag"
    }
  ],
  "clozeItems": [
    {
      "id": "cz-1",
      "before": "Sentence text immediately before the blank ",
      "answer": "Exact missing keyword or short phrase",
      "after": " sentence text after the blank.",
      "choices": ["Exact missing keyword or short phrase", "Plausible distractor 1", "Plausible distractor 2", "Plausible distractor 3"],
      "hint": "Conceptual cue"
    }
  ],
  "trueFalseItems": [
    {
      "id": "tf-1",
      "statement": "Clear declarative statement that is unambiguously true or false",
      "isTrue": true,
      "explanation": "1-2 sentence explanation."
    }
  ],
  "memoryPairs": [
    {
      "id": "mem-1",
      "term": "Short Term (1-3 words)",
      "clue": "Short crisp clue (4-9 words)"
    }
  ]
}

Quantity targets (keep strings crisp and exam-focused so JSON is complete and never truncated):
- studyGuide: 3-4 concise sections
- mcqs: 6 varied, high-craft questions
- lineMatchRounds: 2 rounds with 4-5 distinct pairs each
- flashcards: 8 active-recall cards
- clozeItems: 4 sentence-completion items (answer must appear verbatim inside choices, shuffled)
- trueFalseItems: 6 rapid statements (balanced true & false)
- memoryPairs: 6 compact term-to-clue pairs
Output strictly valid JSON starting with { and ending with }.`;

function normalizeDeck(raw: Record<string, unknown>, req: GenerateStudyRequest, providerUsed: string) {
  const str = (v: unknown, fallback = '') => (typeof v === 'string' && v.trim() ? v.trim() : fallback);
  const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

  const studyGuide = arr<Record<string, unknown>>(raw.studyGuide).map((s, idx) => ({
    id: str(s.id, `sec-${idx + 1}`),
    title: str(s.title, `Topic ${idx + 1}`),
    tag: str(s.tag, 'Core'),
    summary: str(s.summary, ''),
    bullets: arr<string>(s.bullets).map((b) => str(b)).filter(Boolean),
    keyTerms: arr<Record<string, unknown>>(s.keyTerms)
      .map((kt) => ({ term: str(kt.term), definition: str(kt.definition) }))
      .filter((kt) => kt.term && kt.definition),
    subtopics: arr<Record<string, unknown>>(s.subtopics)
      .map((st, sIdx) => ({
        id: str(st.id, `sub-${idx + 1}-${sIdx + 1}`),
        title: str(st.title),
        tag: str(st.tag, 'Concept'),
        detail: str(st.detail),
      }))
      .filter((st) => st.title),
  })).filter((s) => s.title);

  const mcqs = arr<Record<string, unknown>>(raw.mcqs)
    .map((q, idx) => {
      const opts = arr<string>(q.options).map((o) => str(o)).filter(Boolean);
      while (opts.length < 4) opts.push(`Option ${opts.length + 1}`);
      const rawIdx = typeof q.correctIndex === 'number' ? q.correctIndex : 0;
      const correctIndex = Math.max(0, Math.min(3, Math.round(rawIdx)));
      const diffRaw = str(q.difficulty, 'Core');
      const difficulty = (['Core', 'Applied', 'Synthesis'].includes(diffRaw) ? diffRaw : 'Core') as
        | 'Core'
        | 'Applied'
        | 'Synthesis';
      return {
        id: str(q.id, `q-${idx + 1}`),
        question: str(q.question),
        options: [opts[0], opts[1], opts[2], opts[3]] as [string, string, string, string],
        correctIndex,
        explanation: str(q.explanation, 'Review the matching topic in the Study Guide for full context.'),
        topicTag: str(q.topicTag, studyGuide[0]?.title ?? 'Core Concept'),
        difficulty,
      };
    })
    .filter((q) => q.question);

  const lineMatchRounds = arr<Record<string, unknown>>(raw.lineMatchRounds)
    .map((r, rIdx) => ({
      id: str(r.id, `match-${rIdx + 1}`),
      title: str(r.title, `Round ${rIdx + 1} — Concept Matching`),
      subtitle: str(r.subtitle, 'Draw or tap lines connecting each term to its matching definition.'),
      pairs: arr<Record<string, unknown>>(r.pairs)
        .map((p, pIdx) => ({
          id: str(p.id, `p-${rIdx + 1}-${pIdx + 1}`),
          term: str(p.term),
          definition: str(p.definition),
        }))
        .filter((p) => p.term && p.definition)
        .slice(0, 6),
    }))
    .filter((r) => r.pairs.length >= 3);

  const flashcards = arr<Record<string, unknown>>(raw.flashcards)
    .map((fc, idx) => ({
      id: str(fc.id, `fc-${idx + 1}`),
      front: str(fc.front),
      back: str(fc.back),
      hint: str(fc.hint, 'Recall the core mechanism or definition.'),
      topicTag: str(fc.topicTag, 'Review'),
    }))
    .filter((fc) => fc.front && fc.back);

  const clozeItems = arr<Record<string, unknown>>(raw.clozeItems)
    .map((cz, idx) => {
      const answer = str(cz.answer);
      const rawChoices = arr<string>(cz.choices).map((c) => str(c)).filter(Boolean);
      if (answer && !rawChoices.some((c) => c.toLowerCase() === answer.toLowerCase())) {
        rawChoices.unshift(answer);
      }
      while (rawChoices.length < 4) rawChoices.push(`Term ${rawChoices.length + 1}`);
      return {
        id: str(cz.id, `cz-${idx + 1}`),
        before: str(cz.before),
        answer,
        after: str(cz.after),
        choices: [rawChoices[0], rawChoices[1], rawChoices[2], rawChoices[3]] as [
          string,
          string,
          string,
          string,
        ],
        hint: str(cz.hint, 'Use context from the sentence.'),
      };
    })
    .filter((cz) => cz.answer && (cz.before || cz.after));

  const trueFalseItems = arr<Record<string, unknown>>(raw.trueFalseItems)
    .map((tf, idx) => ({
      id: str(tf.id, `tf-${idx + 1}`),
      statement: str(tf.statement),
      isTrue: Boolean(tf.isTrue),
      explanation: str(tf.explanation, ''),
    }))
    .filter((tf) => tf.statement);

  const memoryPairs = arr<Record<string, unknown>>(raw.memoryPairs)
    .map((m, idx) => ({
      id: str(m.id, `mem-${idx + 1}`),
      term: str(m.term),
      clue: str(m.clue),
    }))
    .filter((m) => m.term && m.clue)
    .slice(0, 6);

  const defaultTitle =
    req.title?.trim() ||
    req.filesMeta?.[0]?.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ') ||
    'Untitled Study Set';

  return {
    id: `deck_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    title: str(raw.title, defaultTitle),
    subject: str(raw.subject, 'Academic Study'),
    createdAt: new Date().toISOString(),
    estimatedMinutes: typeof raw.estimatedMinutes === 'number' ? raw.estimatedMinutes : 15,
    providerUsed,
    sources: (req.filesMeta ?? []).map((f, idx) => ({
      id: f.id || `src_${idx}`,
      name: f.name,
      kind: f.kind,
      sizeBytes: f.sizeBytes,
      detail: f.detail,
    })),
    sourceTextSnippet: (req.sourceText ?? '').slice(0, 14000),
    executiveSummary: str(raw.executiveSummary, 'Structured AI study guide synthesized from your attached materials.'),
    keyTakeaways: arr<string>(raw.keyTakeaways).map((t) => str(t)).filter(Boolean),
    studyGuide,
    mcqs,
    lineMatchRounds,
    flashcards,
    clozeItems,
    trueFalseItems,
    memoryPairs,
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === '/api/health') {
      return jsonResponse({
        ok: true,
        service: 'scholia-study',
        geminiServerKeyConfigured: Boolean(env.GEMINI_API_KEY),
        workersAiAvailable: Boolean(env.AI),
        defaultModel: env.DEFAULT_GEMINI_MODEL || 'gemini-2.5-flash',
      });
    }

    if (url.pathname === '/api/generate-study-set' && request.method === 'POST') {
      try {
        const body = (await request.json()) as GenerateStudyRequest;
        const sourceText = (body.sourceText ?? '').trim();
        const images = Array.isArray(body.images) ? body.images.slice(0, 4) : [];

        if (!sourceText && images.length === 0) {
          return jsonResponse(
            { error: 'Please attach at least one readable document, image, or pasted study note.' },
            400
          );
        }

        const difficultyNote = body.difficulty
          ? `Target difficulty level: ${body.difficulty}.`
          : 'Target difficulty level: university exam-ready standard.';
        const focusNote = body.focusPrompt?.trim()
          ? `Special student focus instructions: ${body.focusPrompt.trim()}`
          : '';

        const userPrompt = [
          `Create a complete SCHOLIA interactive study suite from the attached learning materials.`,
          difficultyNote,
          focusNote,
          body.title ? `Preferred title hint: ${body.title}` : '',
          sourceText ? `LEARNING MATERIAL TEXT:\n${sourceText.slice(0, 32000)}` : 'Extract all learning material directly from the attached image(s).',
        ]
          .filter(Boolean)
          .join('\n\n');

        const { text, providerLabel } = await runModel(request, env, {
          systemPrompt: STUDY_DECK_SYSTEM_PROMPT,
          userPrompt,
          images,
          expectJson: true,
        });

        const parsed = extractJsonObject(text);
        const deck = normalizeDeck(parsed, body, providerLabel);
        return jsonResponse({ ok: true, deck });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to generate study set.';
        return jsonResponse({ error: message }, 500);
      }
    }

    if (url.pathname === '/api/generate-more' && request.method === 'POST') {
      try {
        const body = (await request.json()) as GenerateMoreRequest;
        const kind = body.kind;
        const existing = (body.existingQuestions ?? []).slice(0, 20).join(' | ');

        let schemaHint = '';
        if (kind === 'mcqs') {
          schemaHint = `Return JSON: {"mcqs": [{"id":"q-new-1","question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"...","topicTag":"...","difficulty":"Core|Applied|Synthesis"}]} with 5 brand-new non-duplicate questions.`;
        } else if (kind === 'lineMatch') {
          schemaHint = `Return JSON: {"round": {"id":"match-new","title":"Bonus Round — Deep Connections","subtitle":"Match each concept to its precise meaning.","pairs":[{"id":"pn-1","term":"...","definition":"..."}]}} with 5 fresh distinct pairs.`;
        } else {
          schemaHint = `Return JSON: {"flashcards": [{"id":"fc-new-1","front":"...","back":"...","hint":"...","topicTag":"..."}]} with 6 fresh active-recall flashcards.`;
        }

        const { text, providerLabel } = await runModel(request, env, {
          systemPrompt: 'You are SCHOLIA. Output ONLY valid JSON matching the requested schema, grounded strictly in the provided study text.',
          userPrompt: `Study deck: ${body.deckTitle}\n${schemaHint}\nAvoid repeating: ${existing}\n\nSOURCE MATERIAL:\n${(body.sourceText ?? '').slice(0, 18000)}`,
          expectJson: true,
        });

        const parsed = extractJsonObject(text);
        return jsonResponse({ ok: true, providerUsed: providerLabel, data: parsed });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to generate additional items.';
        return jsonResponse({ error: message }, 500);
      }
    }

    if (url.pathname === '/api/ask-tutor' && request.method === 'POST') {
      try {
        const body = (await request.json()) as TutorRequest;
        const historyText = (body.history ?? [])
          .slice(-6)
          .map((m) => `${m.role === 'user' ? 'Student' : 'Tutor'}: ${m.text}`)
          .join('\n');

        const { text, providerLabel } = await runModel(request, env, {
          systemPrompt:
            'You are SCHOLIA Tutor, a concise, calm, Socratic academic mentor. Answer clearly in 2-5 crisp sentences (or short bullets when helpful), grounded in the student material. Never use fluff or emojis.',
          userPrompt: `Deck: ${body.deckTitle}\nSource context:\n${(body.contextSnippet ?? '').slice(0, 12000)}\n\n${historyText ? `Recent conversation:\n${historyText}\n\n` : ''}Student question: ${body.question}`,
          expectJson: false,
        });

        return jsonResponse({ ok: true, answer: text.trim(), providerUsed: providerLabel });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Tutor request failed.';
        return jsonResponse({ error: message }, 500);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
