// Geração de mapas com IA: Claude (SDK oficial da Anthropic), ChatGPT e Gemini (APIs HTTP).
// Todos devolvem o mesmo JSON (MAP_SCHEMA), que a interface transforma em cards no canvas.

const { fetchRede } = require('./rede.cjs');
const { schema: MAP_SCHEMA, system: SYSTEM } = require('./map-schema.json');

function userPrompt({ prompt, context }) {
  return `${context ? `Contexto do espaço atual:\n${context}\n\n` : ''}Pedido:\n${prompt}`;
}

function parseJson(text) {
  const s = String(text ?? '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '');
  try { return JSON.parse(s); } catch {
    const a = s.indexOf('{');
    const b = s.lastIndexOf('}');
    if (a >= 0 && b > a) return JSON.parse(s.slice(a, b + 1));
    throw new Error('A IA não devolveu um mapa válido. Tente de novo.');
  }
}

async function httpJson(url, init) {
  const r = await fetchRede(url, { ...init, signal: AbortSignal.timeout(15 * 60 * 1000) });
  const text = await r.text();
  let body;
  try { body = JSON.parse(text); } catch { body = { raw: text }; }
  if (!r.ok) {
    const msg = body?.error?.message ?? body?.raw ?? `HTTP ${r.status}`;
    const err = new Error(String(msg).slice(0, 400));
    err.status = r.status;
    throw err;
  }
  return body;
}

/* ---------- Claude ---------- */
async function claude({ key, model, prompt, context }) {
  const Anthropic = require('@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey: key, fetch: fetchRede });
  const stream = client.beta.messages.stream({
    model: model || 'claude-opus-5-5',
    max_tokens: 64000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    thinking: { type: 'adaptive' },
    output_config: { effort: 'medium', format: { type: 'json_schema', schema: MAP_SCHEMA } },
    system: SYSTEM,
    messages: [{ role: 'user', content: userPrompt({ prompt, context }) }],
  });
  let msg;
  try {
    msg = await stream.finalMessage();
  } catch (err) {
    if (err instanceof Anthropic.AuthenticationError) throw new Error('A chave do Claude foi recusada. Confira em Ajustes.');
    if (err instanceof Anthropic.RateLimitError) throw new Error('Limite de uso do Claude atingido. Tente de novo em instantes.');
    if (err instanceof Anthropic.APIError) throw new Error(`Claude: ${err.message}`);
    throw err;
  }
  if (msg.stop_reason === 'refusal') throw new Error('O Claude recusou este pedido. Reformule e tente de novo.');
  if (msg.stop_reason === 'max_tokens') throw new Error('O mapa ficou grande demais para uma resposta. Peça menos fases de cada vez.');
  const text = msg.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  return { map: parseJson(text), model: msg.model, usage: { input: msg.usage.input_tokens, output: msg.usage.output_tokens } };
}

/* ---------- ChatGPT (OpenAI) ---------- */
async function openai({ key, model, prompt, context }) {
  if (!model) throw new Error('Escolha um modelo do ChatGPT em Ajustes.');
  const body = await httpJson('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: userPrompt({ prompt, context }) }],
      response_format: { type: 'json_schema', json_schema: { name: 'mapa_trama', strict: true, schema: MAP_SCHEMA } },
    }),
  });
  const choice = body.choices?.[0];
  if (choice?.message?.refusal) throw new Error(`ChatGPT recusou: ${choice.message.refusal}`);
  if (choice?.finish_reason === 'length') throw new Error('O mapa ficou grande demais para uma resposta. Peça menos fases de cada vez.');
  return { map: parseJson(choice?.message?.content), model: body.model, usage: { input: body.usage?.prompt_tokens, output: body.usage?.completion_tokens } };
}

/* ---------- Gemini (Google) ---------- */
async function gemini({ key, model, prompt, context }) {
  if (!model) throw new Error('Escolha um modelo do Gemini em Ajustes.');
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const call = (generationConfig, extra = '') => httpJson(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM + extra }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt({ prompt, context }) }] }],
      generationConfig,
    }),
  });
  let body;
  try {
    body = await call({ responseMimeType: 'application/json', responseJsonSchema: MAP_SCHEMA });
  } catch (err) {
    if (err.status !== 400) throw err;
    // Modelos que não aceitam o esquema completo: pede o mesmo formato pelo texto.
    body = await call({ responseMimeType: 'application/json' }, `\n\nFormato obrigatório (JSON Schema):\n${JSON.stringify(MAP_SCHEMA)}`);
  }
  const cand = body.candidates?.[0];
  if (!cand) throw new Error(`Gemini não respondeu (${body.promptFeedback?.blockReason ?? 'sem candidato'}).`);
  if (cand.finishReason === 'MAX_TOKENS') throw new Error('O mapa ficou grande demais para uma resposta. Peça menos fases de cada vez.');
  const text = (cand.content?.parts ?? []).map((p) => p.text ?? '').join('');
  return { map: parseJson(text), model, usage: { input: body.usageMetadata?.promptTokenCount, output: body.usageMetadata?.candidatesTokenCount } };
}

async function generateMap(req) {
  const fn = { anthropic: claude, openai, gemini }[req.provider];
  if (!fn) throw new Error('Provedor desconhecido.');
  const out = await fn(req);
  if (!out.map || !Array.isArray(out.map.phases)) throw new Error('A IA não devolveu fases. Tente de novo.');
  return out;
}

/* ---------- Modelos disponíveis para a chave ---------- */
async function listModels(provider, key) {
  if (provider === 'anthropic') {
    const Anthropic = require('@anthropic-ai/sdk');
    const client = new Anthropic({ apiKey: key, fetch: fetchRede });
    const ids = [];
    for await (const m of client.models.list()) ids.push(m.id);
    return ids;
  }
  if (provider === 'openai') {
    const body = await httpJson('https://api.openai.com/v1/models', { headers: { authorization: `Bearer ${key}` } });
    return body.data.map((m) => m.id).filter((id) => /^(gpt-|o\d|chatgpt)/.test(id) && !/(audio|realtime|transcribe|tts|image|search|embedding)/.test(id)).sort().reverse();
  }
  if (provider === 'gemini') {
    const body = await httpJson('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': key } });
    return body.models
      .filter((m) => (m.supportedGenerationMethods ?? []).includes('generateContent') && /gemini/.test(m.name) && !/(embedding|image|tts|audio|live)/.test(m.name))
      .map((m) => m.name.replace(/^models\//, '')).sort().reverse();
  }
  return [];
}

module.exports = { generateMap, listModels, MAP_SCHEMA, SYSTEM };
