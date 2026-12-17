import { runStudentReply, studentHistory, buildCardMessages } from '../web/student-engine.mjs';
import { buildAnalysisMessages } from '../web/student-analysis.mjs';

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

function configuredModel(payload) {
  const cfg = getConfig();
  if (!cfg.apiKey) throw new Error('Set OPENAI_API_KEY before starting npm run dev to enable local server proxy');
  const model = cfg.models.some(m => m.id === payload?.model) ? payload.model : cfg.defaultModel;
  return { baseUrl: cfg.baseUrl, apiKey: cfg.apiKey, model };
}

export async function generateStudentReply(payload) {
  const cfg = configuredModel(payload);
  return runStudentReply({ ...payload, model: cfg.model }, (messages, temperature, maxTokens) =>
    callChat({ ...cfg, messages, temperature, maxTokens }));
}

// Validate the small shortlist separately from dialogue. Browser supplied
// candidate metadata is data, never extra chat turns or a change of provider.
function analysisCandidates(value) {
  if (value == null) return undefined;
  if (!Array.isArray(value) || value.length > 4) throw new Error('Invalid candidate groups');
  return value.map(group => {
    if (!Array.isArray(group) || group.length > 6) throw new Error('Invalid candidate group size');
    return group.map(c => {
      if (!Number.isSafeInteger(c?.id) || c.id < 0 || typeof c.name !== 'string') throw new Error('Invalid candidate');
      return {
        id: c.id, name: c.name.slice(0, 120),
        subject: String(c.subject ?? '').slice(0, 64), stage: String(c.stage ?? '').slice(0, 64),
        path: String(c.path ?? '').slice(0, 240),
      };
    });
  });
}

export async function analyzeStudentQuestion(payload) {
  const cfg = configuredModel(payload);
  if (payload?.cardMaterial) {
    const messages=buildCardMessages(payload.cardMaterial);
    const content=await callChat({...cfg,messages,temperature:0,maxTokens:220});
    return {ok:true,content,model:cfg.model};
  }
  const question = String(payload?.question ?? '').trim().slice(0, 1200);
  if (!question) throw new Error('Question cannot be empty');
  const history = studentHistory(payload.history);
  const candidates = analysisCandidates(payload.candidates);
  const messages = buildAnalysisMessages({ question, history, candidates });
  const content = await callChat({ ...cfg, messages, temperature: 0, maxTokens: 650 });
  return { ok: true, content, model: cfg.model };
}
