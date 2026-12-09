import { buildStudentSystemPrompt, lintStudentReply } from '../web/student-engine.mjs';

function getConfig() {
  const apiKey = (process.env.OPENAI_API_KEY || '').trim();
  const baseUrl = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const defaultModel = (process.env.OPENAI_MODEL || 'gpt-4o-mini').trim();
  const rawList = (process.env.OPENAI_MODELS || defaultModel)
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  const models = [...new Set([defaultModel, ...rawList])].map(id => ({ id, label: id }));
  return { apiKey, baseUrl, defaultModel, models };
}

export function getApiStatus() {
  const cfg = getConfig();
  return {
    ready: Boolean(cfg.apiKey),
    defaultModel: cfg.defaultModel,
    models: cfg.models,
  };
}

async function callChat({ baseUrl, apiKey, model, messages, maxTokens = 360, temperature = 0.55 }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const resp = await fetch(`${baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({ model, messages, max_tokens: maxTokens, temperature }),
      signal: controller.signal,
    });
    const text = await resp.text();
    if (!resp.ok) throw new Error(`Upstream model API returned HTTP ${resp.status}`);
    const data = JSON.parse(text);
    const content = String(data?.choices?.[0]?.message?.content ?? '').trim();
    if (!content) throw new Error('Model returned empty content');
    return content;
  } catch (err) {
    if (err?.name === 'AbortError') throw new Error('Model request timed out (45s)');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateStudentReply(payload) {
  const cfg = getConfig();
  if (!cfg.apiKey) throw new Error('Set OPENAI_API_KEY before starting npm run dev to enable local server proxy');
  const t0 = Date.now();
  const allowed = new Set(cfg.models.map(m => m.id));
  const model = allowed.has(payload?.model) ? payload.model : cfg.defaultModel;
  const question = String(payload?.question ?? '').trim().slice(0, 1200);
  if (!question) throw new Error('Question cannot be empty');

  const systemPrompt = buildStudentSystemPrompt(payload);
  const history = Array.isArray(payload?.history) ? payload.history.slice(-6) : [];
  const messages = [{ role: 'system', content: systemPrompt }];
  for (const turn of history) {
    if (!turn || typeof turn !== 'object') continue;
    const role = turn.role === 'assistant' ? 'assistant' : 'user';
    const content = String(turn.content ?? '').trim().slice(0, 800);
    if (content) messages.push({ role, content });
  }
  messages.push({ role: 'user', content: question });

  const raw = await callChat({ baseUrl: cfg.baseUrl, apiKey: cfg.apiKey, model, messages, maxTokens: 360, temperature: 0.55 });
  let reply = raw.replace(/^["“「]|["”」]$/g, '').trim();
  const caughtPhrases = lintStudentReply(reply);
  let rewritten = false;
  let draftBeforeRewrite = null;

  if (caughtPhrases.length > 0) {
    draftBeforeRewrite = reply;
    try {
      const fixMsgs = [
        {
          role: 'system',
          content: '你是学生口语润色器。只修改语气和措辞，严格保留原回答的最终结论、数学步骤或“没学过不会做”的立场。禁止出现“这题考的是”“我们学过”“知识点：”“老师，这道题”开头、Markdown 加粗、括号动作描写和“掌握度/概率/工具/门控/错因卡/扮演/模拟/AI/MBTI”等元词。直接输出改写后的自然口语，不要解释。',
        },
        {
          role: 'user',
          content: `待改写回答命中了【${caughtPhrases.join('、')}】，请改成更像真实学生的自然短句（保留原结论）：\n${reply}`,
        },
      ];
      const cleaned = (await callChat({ baseUrl: cfg.baseUrl, apiKey: cfg.apiKey, model, messages: fixMsgs, maxTokens: 320, temperature: 0.35 })).replace(/^["“「]|["”」]$/g, '').trim();
      if (cleaned) {
        reply = cleaned;
        rewritten = true;
      }
    } catch {
      // keep initial reply
    }
  }

  return {
    ok: true,
    model,
    reply,
    rewritten,
    caughtPhrases,
    remainingHits: lintStudentReply(reply),
    draftBeforeRewrite,
    latencyMs: Date.now() - t0,
    systemPrompt,
  };
}
