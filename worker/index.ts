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
  textStats?: Record<string, unknown>;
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

interface AnalyzeDocumentRequest {
  deckTitle: string;
  sourceText: string;
}

interface GradeFeynmanRequest {
  deckTitle: string;
  conceptPrompt: string;
  studentExplanation: string;
  sourceText: string;
}

interface StoryTimelineRequest {
  deckTitle: string;
  sourceText: string;
  vocabTerms?: string[];
  style?: 'analogy' | 'journey' | 'narrative' | 'historical';
  customTheme?: string;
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

  const tryParse = (candidate: string): Record<string, unknown> | null => {
    try {
      return JSON.parse(candidate) as Record<string, unknown>;
    } catch {
      const repaired = candidate
        .replace(/,\s*([}\]])/g, '$1')
        .replace(/[\u0000-\u0019]+/g, ' ');
      try {
        return JSON.parse(repaired) as Record<string, unknown>;
      } catch {
        return null;
      }
    }
  };

  const direct = tryParse(cleaned);
  if (direct) return direct;

  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start !== -1 && end > start) {
    const sliced = tryParse(cleaned.slice(start, end + 1));
    if (sliced) return sliced;
  }
  throw new Error('Model returned malformed JSON.');
}

function isOpenAiCompatibleBase(baseUrl: string): boolean {
  const clean = baseUrl.replace(/\/+$/, '').toLowerCase();
  if (clean.includes('generativelanguage.googleapis.com')) return false;
  return (
    clean.endsWith('/v1') ||
    clean.includes('/openai') ||
    clean.includes('127.0.0.1') ||
    clean.includes('localhost')
  );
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
        temperature: 0.3,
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
        temperature: 0.3,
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
  maxTokens = 1800,
}: {
  env: Env;
  systemPrompt: string;
  userPrompt: string;
  images?: IncomingImage[];
  expectJson: boolean;
  maxTokens?: number;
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
          max_tokens: 1200,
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
    max_tokens: maxTokens,
    temperature: 0.2,
    ...(expectJson ? { response_format: { type: 'json_object' } } : {}),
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
    maxTokens?: number;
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

const CORE_GUIDE_EXAM_PROMPT = `You are SCHOLIA, an elite academic curriculum author. Return ONLY a single valid JSON object (no markdown fences) strictly grounded in the student material:
{
  "title": "3-7 word academic title",
  "subject": "Subject discipline",
  "estimatedMinutes": 15,
  "executiveSummary": "2 crisp sentences summarizing the core material.",
  "keyTakeaways": ["4 concise exam takeaways"],
  "studyGuide": [
    {
      "id": "sec-1",
      "title": "Section title",
      "tag": "Core | Process | Mechanism",
      "summary": "1-2 sentence overview",
      "bullets": ["3 crisp bullet points"],
      "keyTerms": [{ "term": "Term", "definition": "Concise 8-15 word definition" }],
      "subtopics": [{ "id": "sub-1", "title": "Subtopic", "tag": "Detail", "detail": "1 crisp sentence" }]
    }
  ],
  "mcqs": [
    {
      "id": "q-1",
      "question": "Clear multiple-choice question",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 1,
      "explanation": "1-2 sentence explanation.",
      "topicTag": "Section title",
      "difficulty": "Core"
    }
  ]
}
Targets: 3-4 studyGuide sections, 6 mcqs (difficulty Core/Applied/Synthesis). Valid JSON only.`;

const INTERACTIVE_GAMES_PROMPT = `You are SCHOLIA, an interactive learning game designer. Return ONLY a single valid JSON object (no markdown fences) strictly grounded in the student material:
{
  "lineMatchRounds": [
    {
      "id": "match-1",
      "title": "Round 1 — Core Terminology",
      "subtitle": "Match each term to its exact definition.",
      "pairs": [
        { "id": "p-1", "term": "Short Term", "definition": "Distinct 7-14 word definition" }
      ]
    }
  ],
  "flashcards": [
    { "id": "fc-1", "front": "Recall prompt", "back": "Concise answer", "hint": "Short cue", "topicTag": "Topic" }
  ],
  "clozeItems": [
    { "id": "cz-1", "before": "Sentence before blank ", "answer": "Exact missing term", "after": " sentence after blank.", "choices": ["Exact missing term", "Distractor 1", "Distractor 2", "Distractor 3"], "hint": "Short cue" }
  ],
  "trueFalseItems": [
    { "id": "tf-1", "statement": "Unambiguous statement", "isTrue": true, "explanation": "1 sentence reason." }
  ],
  "memoryPairs": [
    { "id": "mem-1", "term": "Short Term", "clue": "3-7 word clue" }
  ]
}
Targets: 2 lineMatchRounds with 4-5 pairs each, 8 flashcards, 4 clozeItems, 6 trueFalseItems (mixed true/false), 6 memoryPairs. Valid JSON only.`;

const DEEP_ANALYSIS_AND_STRATEGIES_PROMPT = `You are SCHOLIA Deep Document Analyst & Learning Strategist. Return ONLY a single valid JSON object (no markdown fences) grounded strictly in the provided material:
{
  "analysis": {
    "complexityLevel": "Introductory | Intermediate | Advanced",
    "bloomFocus": "Short phrase describing cognitive level tested",
    "keyThemes": ["3-5 high-level themes"],
    "concepts": [
      { "name": "Key concept", "importance": 92, "category": "Category", "summary": "1 crisp sentence" }
    ],
    "referenceTable": [
      { "label": "Formula, rule, date, or process", "kind": "Formula | Process | Fact | Figure | Rule", "value": "Exact value or equation", "examTip": "1 short exam trap tip" }
    ],
    "misconceptions": [
      { "myth": "Common student mistake", "reality": "Accurate correction", "topicTag": "Topic" }
    ],
    "comparisons": [
      {
        "id": "cmp-1",
        "title": "Concept A vs. Concept B",
        "leftLabel": "Concept A",
        "rightLabel": "Concept B",
        "rows": [{ "criterion": "Dimension", "left": "Detail A", "right": "Detail B" }]
      }
    ],
    "cornellCues": [
      { "cue": "Sharp cue question for left margin", "notes": "Crisp 1-2 sentence synthesis answer" }
    ],
    "feynmanPrompts": ["2-3 plain-English explain-it-back prompts covering the hardest concepts"]
  },
  "sequenceChallenges": [
    {
      "id": "seq-1",
      "title": "Process or Timeline Sequence",
      "prompt": "Order these steps from first to last.",
      "steps": ["Step 1 in true order", "Step 2", "Step 3", "Step 4"]
    }
  ],
  "sortChallenges": [
    {
      "id": "sort-1",
      "title": "Concept Classification",
      "prompt": "Sort each item into its proper category.",
      "categories": ["Category A", "Category B"],
      "items": [{ "id": "si-1", "text": "Concept item", "category": "Category A" }]
    }
  ]
}
Targets: 4-5 concepts (importance 60-99), 3-4 referenceTable rows, 2-3 misconceptions, 1-2 comparisons (3 rows each), 4 cornellCues, 2-3 feynmanPrompts, 1-2 sequenceChallenges (4-5 steps each), 1 sortChallenge (2-3 categories, 6 items). Valid JSON only.`;

const FEYNMAN_GRADER_PROMPT = `You are SCHOLIA Feynman Coach. Grade the student's plain-English explanation against the provided academic source material. Return ONLY valid JSON:
{
  "score": 82,
  "verdict": "Strong conceptual grasp with one missing causal step",
  "strengths": ["2 concise things the student explained accurately"],
  "gaps": ["1-2 missing nuances or inaccuracies to sharpen"],
  "idealSummary": "A crisp 2-3 sentence model plain-English explanation."
}`;

const STORY_TIMELINE_PROMPT = `You are SCHOLIA Storyteller & Vocab Architect. Transform the academic lesson into a vivid, memorable, interactive multi-act STORY TIMELINE so students intuitively master the vocabulary words in context. Return ONLY a single valid JSON object (no markdown fences):
{
  "title": "Evocative 4-8 word story title",
  "premise": "1-2 sentence hook framing the whole story timeline and how it maps to the lesson.",
  "beats": [
    {
      "id": "beat-1",
      "stepNumber": 1,
      "timeLabel": "Act I · Stage Name",
      "title": "Memorable chapter title",
      "setting": "1 short line setting the scene",
      "narrative": "2-4 vivid storytelling sentences that weave the EXACT vocabulary terms naturally into the plot so the reader feels what each term does.",
      "vocabSpotlights": [
        {
          "term": "Exact vocab word used verbatim in narrative",
          "definition": "Concise accurate academic definition (8-18 words)",
          "storyRole": "1 vivid sentence explaining what role this term plays in the story/analogy"
        }
      ],
      "takeaway": "1 crisp exam takeaway linking the story beat back to the lesson.",
      "checkpoint": {
        "question": "Quick 1-sentence story-context vocab question",
        "options": ["Choice 1", "Choice 2", "Choice 3"],
        "correctIndex": 0,
        "feedback": "1 short reinforcing explanation."
      }
    }
  ]
}
Rules: Create 4-5 chronological beats covering all major vocabulary terms. Every vocabSpotlights.term MUST appear verbatim inside that beat's narrative so the UI can highlight it interactively! Keep narratives engaging, accurate, and free of emojis. Valid JSON only.`;

function normalizeStoryTimeline(
  raw: Record<string, unknown>,
  style: 'analogy' | 'journey' | 'narrative' | 'historical' = 'journey',
  customTheme?: string
) {
  const str = (v: unknown, fallback = '') => (typeof v === 'string' && v.trim() ? v.trim() : fallback);
  const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

  const beats = arr<Record<string, unknown>>(raw.beats)
    .map((b, idx) => {
      const vocabSpotlights = arr<Record<string, unknown>>(b.vocabSpotlights)
        .map((vs) => ({
          term: str(vs.term),
          definition: str(vs.definition),
          storyRole: str(vs.storyRole, 'Plays a pivotal role in this chapter of the lesson.'),
        }))
        .filter((vs) => vs.term && vs.definition)
        .slice(0, 4);

      const rawCp = b.checkpoint && typeof b.checkpoint === 'object' ? (b.checkpoint as Record<string, unknown>) : null;
      let checkpoint: {
        question: string;
        options: [string, string, string];
        correctIndex: number;
        feedback: string;
      } | undefined;
      if (rawCp && str(rawCp.question)) {
        const opts = arr<string>(rawCp.options).map((o) => str(o)).filter(Boolean);
        while (opts.length < 3) opts.push(`Option ${opts.length + 1}`);
        checkpoint = {
          question: str(rawCp.question),
          options: [opts[0], opts[1], opts[2]],
          correctIndex: Math.max(0, Math.min(2, Math.round(Number(rawCp.correctIndex) || 0))),
          feedback: str(rawCp.feedback, 'Great connection between the story and the concept.'),
        };
      }

      return {
        id: str(b.id, `beat-${idx + 1}`),
        stepNumber: idx + 1,
        timeLabel: str(b.timeLabel, `Chapter ${idx + 1}`),
        title: str(b.title, `Stage ${idx + 1}`),
        setting: str(b.setting, 'Key milestone in the lesson'),
        narrative: str(b.narrative),
        vocabSpotlights,
        takeaway: str(b.takeaway, 'Review the highlighted vocabulary above to lock in this stage.'),
        ...(checkpoint ? { checkpoint } : {}),
      };
    })
    .filter((b) => b.narrative)
    .slice(0, 6);

  if (beats.length === 0) return undefined;

  return {
    title: str(raw.title, 'Interactive Vocabulary Story Timeline'),
    premise: str(raw.premise, 'Follow this narrative timeline to connect every vocabulary term to a vivid story role.'),
    style,
    ...(customTheme?.trim() ? { customTheme: customTheme.trim() } : {}),
    beats,
  };
}

function normalizeAnalysisAndExtras(raw: Record<string, unknown>) {
  const str = (v: unknown, fallback = '') => (typeof v === 'string' && v.trim() ? v.trim() : fallback);
  const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

  const rawAnalysis = (raw.analysis && typeof raw.analysis === 'object'
    ? raw.analysis
    : raw) as Record<string, unknown>;

  const lvlRaw = str(rawAnalysis.complexityLevel, 'Intermediate');
  const complexityLevel = (['Introductory', 'Intermediate', 'Advanced'].includes(lvlRaw)
    ? lvlRaw
    : 'Intermediate') as 'Introductory' | 'Intermediate' | 'Advanced';

  const analysis = {
    complexityLevel,
    bloomFocus: str(rawAnalysis.bloomFocus, 'Conceptual Mastery & Applied Recall'),
    keyThemes: arr<string>(rawAnalysis.keyThemes).map((t) => str(t)).filter(Boolean).slice(0, 6),
    concepts: arr<Record<string, unknown>>(rawAnalysis.concepts)
      .map((c) => ({
        name: str(c.name),
        importance: Math.max(40, Math.min(100, Math.round(Number(c.importance) || 80))),
        category: str(c.category, 'Core'),
        summary: str(c.summary),
      }))
      .filter((c) => c.name)
      .slice(0, 6),
    referenceTable: arr<Record<string, unknown>>(rawAnalysis.referenceTable)
      .map((r) => {
        const kRaw = str(r.kind, 'Fact');
        const kind = (['Formula', 'Process', 'Fact', 'Figure', 'Rule'].includes(kRaw) ? kRaw : 'Fact') as
          | 'Formula'
          | 'Process'
          | 'Fact'
          | 'Figure'
          | 'Rule';
        return {
          label: str(r.label),
          kind,
          value: str(r.value),
          examTip: str(r.examTip),
        };
      })
      .filter((r) => r.label && r.value)
      .slice(0, 6),
    misconceptions: arr<Record<string, unknown>>(rawAnalysis.misconceptions)
      .map((m) => ({
        myth: str(m.myth),
        reality: str(m.reality),
        topicTag: str(m.topicTag, 'Exam Trap'),
      }))
      .filter((m) => m.myth && m.reality)
      .slice(0, 4),
    comparisons: arr<Record<string, unknown>>(rawAnalysis.comparisons)
      .map((cmp, idx) => ({
        id: str(cmp.id, `cmp-${idx + 1}`),
        title: str(cmp.title),
        leftLabel: str(cmp.leftLabel, 'Concept A'),
        rightLabel: str(cmp.rightLabel, 'Concept B'),
        rows: arr<Record<string, unknown>>(cmp.rows)
          .map((row) => ({
            criterion: str(row.criterion),
            left: str(row.left),
            right: str(row.right),
          }))
          .filter((row) => row.criterion && (row.left || row.right)),
      }))
      .filter((cmp) => cmp.title && cmp.rows.length > 0)
      .slice(0, 3),
    cornellCues: arr<Record<string, unknown>>(rawAnalysis.cornellCues)
      .map((c) => ({ cue: str(c.cue), notes: str(c.notes) }))
      .filter((c) => c.cue && c.notes)
      .slice(0, 6),
    feynmanPrompts: arr<string>(rawAnalysis.feynmanPrompts).map((p) => str(p)).filter(Boolean).slice(0, 4),
  };

  const sequenceChallenges = arr<Record<string, unknown>>(raw.sequenceChallenges)
    .map((s, idx) => ({
      id: str(s.id, `seq-${idx + 1}`),
      title: str(s.title, `Sequence ${idx + 1}`),
      prompt: str(s.prompt, 'Arrange the steps in their true order from first to last.'),
      steps: arr<string>(s.steps).map((st) => str(st)).filter(Boolean).slice(0, 6),
    }))
    .filter((s) => s.steps.length >= 3);

  const sortChallenges = arr<Record<string, unknown>>(raw.sortChallenges)
    .map((sc, idx) => {
      const categories = arr<string>(sc.categories).map((c) => str(c)).filter(Boolean).slice(0, 3);
      const items = arr<Record<string, unknown>>(sc.items)
        .map((it, iIdx) => ({
          id: str(it.id, `si-${idx + 1}-${iIdx + 1}`),
          text: str(it.text),
          category: str(it.category),
        }))
        .filter((it) => it.text && categories.includes(it.category));
      return {
        id: str(sc.id, `sort-${idx + 1}`),
        title: str(sc.title, `Category Sort ${idx + 1}`),
        prompt: str(sc.prompt, 'Assign each item to its proper category.'),
        categories,
        items,
      };
    })
    .filter((sc) => sc.categories.length >= 2 && sc.items.length >= 3);

  return { analysis, sequenceChallenges, sortChallenges };
}

function normalizeDeck(
  raw: Record<string, unknown>,
  extraRaw: Record<string, unknown> | null,
  storyRaw: Record<string, unknown> | null,
  req: GenerateStudyRequest,
  providerUsed: string
) {
  const str = (v: unknown, fallback = '') => (typeof v === 'string' && v.trim() ? v.trim() : fallback);
  const arr = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

  const studyGuide = arr<Record<string, unknown>>(raw.studyGuide)
    .map((s, idx) => ({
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
    }))
    .filter((s) => s.title);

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
      subtitle: str(r.subtitle, 'Connect each term to its matching definition.'),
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

  const extras = extraRaw ? normalizeAnalysisAndExtras(extraRaw) : null;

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
    textStats: req.textStats,
    executiveSummary: str(raw.executiveSummary, 'Structured AI study guide synthesized from your attached materials.'),
    keyTakeaways: arr<string>(raw.keyTakeaways).map((t) => str(t)).filter(Boolean),
    studyGuide,
    mcqs,
    lineMatchRounds,
    flashcards,
    clozeItems,
    trueFalseItems,
    memoryPairs,
    sequenceChallenges: extras?.sequenceChallenges ?? [],
    sortChallenges: extras?.sortChallenges ?? [],
    analysis: extras?.analysis,
    storyTimeline: storyRaw ? normalizeStoryTimeline(storyRaw, 'journey') : undefined,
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
        version: '2.0.0',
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
          sourceText
            ? `LEARNING MATERIAL TEXT:\n${sourceText.slice(0, 32000)}`
            : 'Extract all learning material directly from the attached image(s).',
        ]
          .filter(Boolean)
          .join('\n\n');

        const runJsonPart = async (
          systemPrompt: string,
          maxTokens = 2000
        ): Promise<{ data: Record<string, unknown>; providerLabel: string }> => {
          let lastErr: unknown;
          for (let attempt = 0; attempt < 2; attempt++) {
            try {
              const res = await runModel(request, env, {
                systemPrompt,
                userPrompt,
                images,
                expectJson: true,
                maxTokens,
              });
              return { data: extractJsonObject(res.text), providerLabel: res.providerLabel };
            } catch (e) {
              lastErr = e;
            }
          }
          throw lastErr;
        };

        const [coreRes, gamesRes, analysisRes, storyRes] = await Promise.all([
          runJsonPart(CORE_GUIDE_EXAM_PROMPT, 2000),
          runJsonPart(INTERACTIVE_GAMES_PROMPT, 2000),
          runJsonPart(DEEP_ANALYSIS_AND_STRATEGIES_PROMPT, 2100).catch(() => null),
          runJsonPart(STORY_TIMELINE_PROMPT, 2100).catch(() => null),
        ]);

        const merged = { ...coreRes.data, ...gamesRes.data };
        const deck = normalizeDeck(
          merged,
          analysisRes?.data ?? null,
          storyRes?.data ?? null,
          body,
          coreRes.providerLabel
        );
        return jsonResponse({ ok: true, deck });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to generate study set.';
        return jsonResponse({ error: message }, 500);
      }
    }

    if (url.pathname === '/api/analyze-document' && request.method === 'POST') {
      try {
        const body = (await request.json()) as AnalyzeDocumentRequest;
        const { text, providerLabel } = await runModel(request, env, {
          systemPrompt: DEEP_ANALYSIS_AND_STRATEGIES_PROMPT,
          userPrompt: `Study deck: ${body.deckTitle}\n\nSOURCE MATERIAL:\n${(body.sourceText ?? '').slice(0, 22000)}`,
          expectJson: true,
          maxTokens: 2100,
        });
        const parsed = extractJsonObject(text);
        const normalized = normalizeAnalysisAndExtras(parsed);
        return jsonResponse({ ok: true, providerUsed: providerLabel, ...normalized });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Document analysis failed.';
        return jsonResponse({ error: message }, 500);
      }
    }

    if (url.pathname === '/api/generate-story-timeline' && request.method === 'POST') {
      try {
        const body = (await request.json()) as StoryTimelineRequest;
        const style = body.style ?? 'analogy';
        const styleDirectives: Record<string, string> = {
          analogy:
            'Style: VIVID REAL-WORLD ANALOGY. Turn the lesson into an unforgettable real-world metaphor (e.g., a city, kitchen, orchestra, or heist) where every vocabulary word acts as a tangible character or tool.',
          journey:
            'Style: STEP-BY-STEP JOURNEY. Follow a single protagonist, molecule, signal, or dollar chronologically through every stage of the lesson from start to finish.',
          narrative:
            'Style: CINEMA NARRATIVE. Write a dramatic multi-act story with rising stakes, turning points, and resolution that weaves each vocabulary word organically into the plot.',
          historical:
            'Style: CHRONOLOGICAL CHRONICLE / CASE STUDY. Frame the lesson as a gripping real-world timeline of cause-and-effect events, discoveries, or case milestones.',
        };
        const themeLine = body.customTheme?.trim()
          ? `CUSTOM STORY THEME REQUESTED BY STUDENT: "${body.customTheme.trim()}" — set the entire story timeline inside this world while keeping every academic definition 100% accurate!`
          : '';
        const vocabLine = body.vocabTerms?.length
          ? `KEY VOCABULARY WORDS TO WEAVE INTO THE STORY: ${body.vocabTerms.slice(0, 14).join(', ')}`
          : '';

        const prompt = [
          `Lesson Title: ${body.deckTitle}`,
          styleDirectives[style] ?? styleDirectives.analogy,
          themeLine,
          vocabLine,
          `SOURCE MATERIAL:\n${(body.sourceText ?? '').slice(0, 20000)}`,
        ]
          .filter(Boolean)
          .join('\n\n');

        let lastErr: unknown;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const { text, providerLabel } = await runModel(request, env, {
              systemPrompt: STORY_TIMELINE_PROMPT,
              userPrompt: prompt,
              expectJson: true,
              maxTokens: 2200,
            });
            const parsed = extractJsonObject(text);
            const timeline = normalizeStoryTimeline(parsed, style, body.customTheme);
            if (!timeline) throw new Error('Could not parse story timeline beats.');
            return jsonResponse({ ok: true, providerUsed: providerLabel, timeline });
          } catch (e) {
            lastErr = e;
          }
        }
        throw lastErr;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Story timeline generation failed.';
        return jsonResponse({ error: message }, 500);
      }
    }

    if (url.pathname === '/api/grade-feynman' && request.method === 'POST') {
      try {
        const body = (await request.json()) as GradeFeynmanRequest;
        const { text, providerLabel } = await runModel(request, env, {
          systemPrompt: FEYNMAN_GRADER_PROMPT,
          userPrompt: `Deck: ${body.deckTitle}\nPrompt: ${body.conceptPrompt}\n\nStudent plain-English explanation:\n${body.studentExplanation}\n\nReference source material:\n${(body.sourceText ?? '').slice(0, 14000)}`,
          expectJson: true,
          maxTokens: 900,
        });
        const parsed = extractJsonObject(text);
        const feedback = {
          score: Math.max(0, Math.min(100, Math.round(Number(parsed.score) || 70))),
          verdict: typeof parsed.verdict === 'string' ? parsed.verdict : 'Solid explanation.',
          strengths: Array.isArray(parsed.strengths) ? parsed.strengths.map(String) : [],
          gaps: Array.isArray(parsed.gaps) ? parsed.gaps.map(String) : [],
          idealSummary: typeof parsed.idealSummary === 'string' ? parsed.idealSummary : '',
          providerUsed: providerLabel,
        };
        return jsonResponse({ ok: true, feedback });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Feynman grading failed.';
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
          systemPrompt:
            'You are SCHOLIA. Output ONLY valid JSON matching the requested schema, grounded strictly in the provided study text.',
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
