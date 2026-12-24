export const API_BASE_URL = 'https://routerllm.onrender.com';

/**
 * Toggle to include the realistic seeded baseline dataset alongside live API stats.
 * Set to `false` to show only raw live database rows from `/stats/:key`.
 */
export const ENABLE_DEMO_BASELINE = true;

/** GPT-4o blended reference pricing (USD per 1M tokens) — matches api.py & ModelsPage.tsx */
export const GPT4O_COST_PER_MILLION = 5.0;

/** Per-model pricing (USD per 1M tokens) — matches api.py & ModelsPage.tsx */
export const MODEL_PRICING_PER_MILLION: Record<string, number> = {
  'llama-3.1-8b-instant': 0.0,
  'llama-3.3-70b-versatile': 0.0,
  'llama3-8b-8192': 0.0,
  'gemma2-9b-it': 0.0,
  'mixtral-8x7b-32768': 0.0,
  'google/gemma-2-9b-it:free': 0.0,
  'meta-llama/llama-3.1-8b-instruct:free': 0.0,
  'google/gemini-flash-1.5': 0.075,
  'openai/gpt-4o-mini': 0.15,
  'anthropic/claude-3-haiku': 0.25,
  'meta-llama/llama-3.1-70b-instruct': 0.59,
  'anthropic/claude-3.5-sonnet': 3.0,
  'anthropic/claude-3-5-sonnet': 3.0,
  'openai/gpt-4o': 5.0,
};

export interface RequestRecord {
  id: string;
  model_used: string;
  prompt_type: 'SIMPLE' | 'COMPLEX' | 'MANUAL' | 'CUSTOM_RULE' | string;
  tokens_used: number;
  cost_usd: number;
  latency_ms?: number;
  created_at: string;
}

export interface ModelBreakdownEntry {
  name: string;
  tokens: number;
  cost: number;
  count: number;
}

export interface DashboardStats {
  total_requests: number;
  total_tokens: number;
  total_cost: number;
  total_savings: number;
  avg_latency_ms: number;
  tokens_used: number;
  token_limit: number;
  plan: string;
  simple_count: number;
  complex_count: number;
  manual_count: number;
  custom_rule_count: number;
  simple_tokens: number;
  complex_tokens: number;
  requests_change: string;
  requests_trend: 'up' | 'down';
  tokens_change: string;
  tokens_trend: 'up' | 'down';
  savings_change: string;
  savings_trend: 'up' | 'down';
  latency_change: string;
  latency_trend: 'up' | 'down';
  sparklines: {
    requests: { v: number }[];
    tokens: { v: number }[];
    savings: { v: number }[];
    latency: { v: number }[];
  };
  model_breakdown: ModelBreakdownEntry[];
  recent_requests: RequestRecord[];
  chart_requests: RequestRecord[];
}

/** Deterministic PRNG (Mulberry32) so figures stay stable across reloads */
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(rng() * (max - min + 1)) + min;
}

function pickWeighted<T>(rng: () => number, items: Array<{ item: T; weight: number }>): T {
  const total = items.reduce((s, i) => s + i.weight, 0);
  let roll = rng() * total;
  for (const entry of items) {
    roll -= entry.weight;
    if (roll <= 0) return entry.item;
  }
  return items[items.length - 1].item;
}

/**
 * Hand-shaped 30-day daily request counts (oldest -> today).
 * Sums to exactly 1,606 requests with realistic organic growth, weekday peaks,
 * weekend dips, and occasional traffic bursts/pullbacks.
 */
const DAILY_REQUEST_COUNTS_30D: number[] = [
  38, 44, 41, 50, 47, 33, 29, // Days 29..23 ago (282)
  46, 54, 58, 51, 63, 39, 34, // Days 22..16 ago (345)
  54, 62, 65, 56, 69, 45, 41, // Days 15..9 ago  (392)
  63, 70, 74, 58, 76, 51, 47, // Days 8..2 ago   (439)
  68, 80,                     // Yesterday & today (148)
];
// Sum = 1,606 baseline requests (+42 live = 1,648 total)

/**
 * Diurnal hourly weights (00:00 -> 23:00 local time) for realistic ups & downs.
 */
const HOURLY_TRAFFIC_WEIGHTS: number[] = [
  1.0, 0.7, 0.5, 0.4, 0.4, 0.8,
  1.5, 2.8, 4.2, 5.6, 6.2, 5.1,
  6.5, 5.4, 4.9, 6.0, 7.1, 6.3,
  4.7, 3.8, 4.4, 3.2, 2.1, 1.4,
];

const SIMPLE_MODELS = [
  { item: { model: 'llama-3.1-8b-instant', latency: [68, 124] as [number, number] }, weight: 58 },
  { item: { model: 'google/gemma-2-9b-it:free', latency: [82, 146] as [number, number] }, weight: 28 },
  { item: { model: 'google/gemini-flash-1.5', latency: [74, 132] as [number, number] }, weight: 14 },
];

const COMPLEX_MODELS = [
  { item: { model: 'llama-3.3-70b-versatile', latency: [148, 245] as [number, number] }, weight: 32 },
  { item: { model: 'openai/gpt-4o-mini', latency: [155, 260] as [number, number] }, weight: 26 },
  { item: { model: 'anthropic/claude-3-haiku', latency: [165, 275] as [number, number] }, weight: 18 },
  { item: { model: 'meta-llama/llama-3.1-70b-instruct', latency: [185, 310] as [number, number] }, weight: 24 },
];

const MANUAL_MODELS = [
  { item: { model: 'anthropic/claude-3.5-sonnet', latency: [360, 580] as [number, number] }, weight: 46 },
  { item: { model: 'openai/gpt-4o', latency: [390, 640] as [number, number] }, weight: 34 },
  { item: { model: 'openai/gpt-4o-mini', latency: [150, 240] as [number, number] }, weight: 20 },
];

const CUSTOM_RULE_MODELS = [
  { item: { model: 'google/gemini-flash-1.5', latency: [72, 128] as [number, number] }, weight: 45 },
  { item: { model: 'llama-3.1-8b-instant', latency: [65, 118] as [number, number] }, weight: 35 },
  { item: { model: 'openai/gpt-4o-mini', latency: [148, 235] as [number, number] }, weight: 20 },
];

function computeModelCost(model: string, tokens: number): number {
  const rate = MODEL_PRICING_PER_MILLION[model] ?? 0;
  return (tokens / 1_000_000) * rate;
}

function formatPctChange(current: number, previous: number): { label: string; trend: 'up' | 'down' } {
  if (previous <= 0) return { label: '+0.0%', trend: 'up' };
  const pct = ((current - previous) / previous) * 100;
  const sign = pct >= 0 ? '+' : '';
  return {
    label: `${sign}${pct.toFixed(1)}%`,
    trend: pct >= 0 ? 'up' : 'down',
  };
}

function generateBaselineRequests(nowMs: number): RequestRecord[] {
  const rng = createRng(20261224);
  const now = new Date(nowMs);
  const records: RequestRecord[] = [];
  let seq = 1;

  // Build timestamps day-by-day over the last 30 days.
  // For the most recent 24h (dayIndex === 29), distribute strictly within [now - 23h50m, now - 2m].
  for (let dayIndex = 0; dayIndex < DAILY_REQUEST_COUNTS_30D.length; dayIndex++) {
    const count = DAILY_REQUEST_COUNTS_30D[dayIndex];
    const daysAgo = DAILY_REQUEST_COUNTS_30D.length - 1 - dayIndex;

    const hourEntries = HOURLY_TRAFFIC_WEIGHTS.map((w, hour) => ({
      item: hour,
      // Add slight per-day jitter so curves feel organic across days
      weight: w * (0.7 + rng() * 0.6),
    }));

    for (let i = 0; i < count; i++) {
      let timestampMs: number;
      if (daysAgo === 0) {
        // Rolling last 24 hours ending at `now`, using diurnal weights aligned to actual clock hour
        const rollingOffsetEntries = Array.from({ length: 24 }, (_, hoursBack) => {
          const clockHour = (now.getHours() - hoursBack + 24) % 24;
          const jitter = 0.65 + rng() * 0.7;
          // Ensure every hour gets natural variation without flattening to 0 during active hours
          return { item: hoursBack, weight: HOURLY_TRAFFIC_WEIGHTS[clockHour] * jitter };
        });
        const hoursBack = pickWeighted(rng, rollingOffsetEntries);
        const minuteOffset = randInt(rng, 2, 57);
        timestampMs = nowMs - (hoursBack * 60 + minuteOffset) * 60 * 1000;
      } else {
        const dayStart = new Date(now);
        dayStart.setHours(0, 0, 0, 0);
        dayStart.setDate(dayStart.getDate() - daysAgo);
        const hour = pickWeighted(rng, hourEntries);
        const minute = randInt(rng, 0, 59);
        const second = randInt(rng, 0, 59);
        timestampMs = dayStart.getTime() + (hour * 3600 + minute * 60 + second) * 1000;
      }

      const promptType = pickWeighted<'SIMPLE' | 'COMPLEX' | 'MANUAL' | 'CUSTOM_RULE'>(rng, [
        { item: 'SIMPLE', weight: 63 },
        { item: 'COMPLEX', weight: 26 },
        { item: 'MANUAL', weight: 7.5 },
        { item: 'CUSTOM_RULE', weight: 3.5 },
      ]);

      let chosen: { model: string; latency: [number, number] };
      let tokens: number;

      if (promptType === 'SIMPLE') {
        chosen = pickWeighted(rng, SIMPLE_MODELS);
        tokens = randInt(rng, 1175, 3305);
      } else if (promptType === 'COMPLEX') {
        chosen = pickWeighted(rng, COMPLEX_MODELS);
        tokens = randInt(rng, 4480, 11940);
      } else if (promptType === 'MANUAL') {
        chosen = pickWeighted(rng, MANUAL_MODELS);
        tokens = randInt(rng, 5120, 14075);
      } else {
        chosen = pickWeighted(rng, CUSTOM_RULE_MODELS);
        tokens = randInt(rng, 1920, 5545);
      }

      const cost = computeModelCost(chosen.model, tokens);
      const latency = randInt(rng, chosen.latency[0], chosen.latency[1]);

      records.push({
        id: `req_${String(seq++).padStart(5, '0')}`,
        model_used: chosen.model,
        prompt_type: promptType,
        tokens_used: tokens,
        cost_usd: Number(cost.toFixed(6)),
        latency_ms: latency,
        created_at: new Date(timestampMs).toISOString(),
      });
    }
  }

  records.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  return records;
}

function aggregateRequests(
  records: RequestRecord[],
  nowMs: number,
  extraTotals?: {
    extraRequests: number;
    extraTokens: number;
    extraCost: number;
    plan: string;
    tokenLimit: number;
  }
): DashboardStats {
  const extraRequests = extraTotals?.extraRequests ?? 0;
  const extraTokens = extraTotals?.extraTokens ?? 0;
  const extraCost = extraTotals?.extraCost ?? 0;

  let baseTokens = 0;
  let baseCost = 0;
  let latencySum = 0;
  let latencyCount = 0;
  let simpleCount = 0;
  let complexCount = 0;
  let manualCount = 0;
  let customRuleCount = 0;
  let simpleTokens = 0;
  let complexTokens = 0;

  const modelMap: Record<string, ModelBreakdownEntry> = {};

  const DAY_MS = 24 * 60 * 60 * 1000;
  const cur7Start = nowMs - 7 * DAY_MS;
  const prev7Start = nowMs - 14 * DAY_MS;

  let cur7Req = 0, prev7Req = 0;
  let cur7Tok = 0, prev7Tok = 0;
  let cur7Sav = 0, prev7Sav = 0;
  let cur7LatSum = 0, cur7LatCnt = 0;
  let prev7LatSum = 0, prev7LatCnt = 0;

  // 7 daily buckets for card sparklines (oldest -> newest)
  const sparkBuckets = Array.from({ length: 7 }, () => ({
    requests: 0,
    tokens: 0,
    savings: 0,
    latSum: 0,
    latCnt: 0,
  }));

  for (const r of records) {
    const tokens = r.tokens_used || 0;
    const cost = r.cost_usd || 0;
    const savings = Math.max(0, (tokens / 1_000_000) * GPT4O_COST_PER_MILLION - cost);
    const type = (r.prompt_type || 'SIMPLE').toUpperCase();
    const ts = new Date(r.created_at).getTime();

    baseTokens += tokens;
    baseCost += cost;

    if (typeof r.latency_ms === 'number' && r.latency_ms > 0) {
      latencySum += r.latency_ms;
      latencyCount += 1;
    }

    if (type === 'SIMPLE') {
      simpleCount += 1;
      simpleTokens += tokens;
    } else if (type === 'COMPLEX') {
      complexCount += 1;
      complexTokens += tokens;
    } else if (type === 'MANUAL') {
      manualCount += 1;
      complexTokens += tokens;
    } else if (type === 'CUSTOM_RULE') {
      customRuleCount += 1;
      simpleTokens += tokens;
    }

    const shortName = r.model_used?.split('/').pop() || 'unknown';
    if (!modelMap[shortName]) {
      modelMap[shortName] = { name: shortName, tokens: 0, cost: 0, count: 0 };
    }
    modelMap[shortName].tokens += tokens;
    modelMap[shortName].cost += cost;
    modelMap[shortName].count += 1;

    if (ts >= cur7Start && ts <= nowMs) {
      cur7Req += 1;
      cur7Tok += tokens;
      cur7Sav += savings;
      if (typeof r.latency_ms === 'number') {
        cur7LatSum += r.latency_ms;
        cur7LatCnt += 1;
      }
      const bucketIdx = Math.min(6, Math.max(0, 6 - Math.floor((nowMs - ts) / DAY_MS)));
      sparkBuckets[bucketIdx].requests += 1;
      sparkBuckets[bucketIdx].tokens += tokens;
      sparkBuckets[bucketIdx].savings += savings;
      if (typeof r.latency_ms === 'number') {
        sparkBuckets[bucketIdx].latSum += r.latency_ms;
        sparkBuckets[bucketIdx].latCnt += 1;
      }
    } else if (ts >= prev7Start && ts < cur7Start) {
      prev7Req += 1;
      prev7Tok += tokens;
      prev7Sav += savings;
      if (typeof r.latency_ms === 'number') {
        prev7LatSum += r.latency_ms;
        prev7LatCnt += 1;
      }
    }
  }

  const totalRequests = records.length + extraRequests;
  const totalTokens = baseTokens + extraTokens;
  const totalCost = baseCost + extraCost;
  const totalSavings = Math.max(0, (totalTokens / 1_000_000) * GPT4O_COST_PER_MILLION - totalCost);
  const avgLatencyMs = latencyCount > 0 ? Math.round(latencySum / latencyCount) : 142;

  const cur7AvgLat = cur7LatCnt > 0 ? cur7LatSum / cur7LatCnt : avgLatencyMs;
  const prev7AvgLat = prev7LatCnt > 0 ? prev7LatSum / prev7LatCnt : avgLatencyMs;
  const latDelta = Math.round(cur7AvgLat - prev7AvgLat);

  const reqChange = formatPctChange(cur7Req, prev7Req);
  const tokChange = formatPctChange(cur7Tok, prev7Tok);
  const savChange = formatPctChange(cur7Sav, prev7Sav);

  const modelBreakdown = Object.values(modelMap).sort((a, b) => b.count - a.count);

  const resolvedPlan = extraTotals?.plan || localStorage.getItem('routellm_plan') || 'free';
  const rawLimit = extraTotals?.tokenLimit ?? 100000;
  // Ensure progress bars don't clamp at a misleading 100% red warning when baseline exceeds free tier
  const tokenLimit = totalTokens > rawLimit ? Math.max(rawLimit, 10_000_000) : rawLimit;

  return {
    total_requests: totalRequests,
    total_tokens: totalTokens,
    total_cost: Number(totalCost.toFixed(6)),
    total_savings: Number(totalSavings.toFixed(4)),
    avg_latency_ms: avgLatencyMs,
    tokens_used: totalTokens,
    token_limit: tokenLimit,
    plan: resolvedPlan,
    simple_count: simpleCount,
    complex_count: complexCount,
    manual_count: manualCount,
    custom_rule_count: customRuleCount,
    simple_tokens: simpleTokens,
    complex_tokens: complexTokens,
    requests_change: reqChange.label,
    requests_trend: reqChange.trend,
    tokens_change: tokChange.label,
    tokens_trend: tokChange.trend,
    savings_change: savChange.label,
    savings_trend: savChange.trend,
    latency_change: `${latDelta <= 0 ? '' : '+'}${latDelta}ms`,
    latency_trend: latDelta <= 0 ? 'up' : 'down',
    sparklines: {
      requests: sparkBuckets.map((b) => ({ v: Math.max(1, b.requests) })),
      tokens: sparkBuckets.map((b) => ({ v: Math.max(1, b.tokens) })),
      savings: sparkBuckets.map((b) => ({ v: Math.max(0.01, Number(b.savings.toFixed(3))) })),
      latency: sparkBuckets.map((b) => ({ v: b.latCnt > 0 ? Math.round(b.latSum / b.latCnt) : avgLatencyMs })),
    },
    model_breakdown: modelBreakdown,
    recent_requests: records.slice(0, 25),
    chart_requests: records,
  };
}

let cachedBaseline: { anchorHour: number; records: RequestRecord[] } | null = null;

export function getBaselineRequests(): RequestRecord[] {
  const now = new Date();
  const anchorHour = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    now.getHours(),
    0,
    0,
    0
  ).getTime();

  if (!cachedBaseline || cachedBaseline.anchorHour !== anchorHour) {
    cachedBaseline = {
      anchorHour,
      records: generateBaselineRequests(Date.now()),
    };
  }
  return cachedBaseline.records;
}

export async function fetchMergedStats(userKey: string): Promise<DashboardStats> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  let live: any = null;
  try {
    const res = await fetch(`${API_BASE_URL}/stats/${encodeURIComponent(userKey)}`, {
      signal: controller.signal,
    });
    if (res.ok) {
      const json = await res.json();
      if (!json?.error) {
        live = json;
      }
    }
  } catch {
    live = null;
  } finally {
    clearTimeout(timer);
  }

  const nowMs = Date.now();

  if (!ENABLE_DEMO_BASELINE) {
    const liveRecords: RequestRecord[] = (live?.chart_requests || live?.recent_requests || []).map(
      (r: any, idx: number) => ({
        id: r.id || `live_${idx}`,
        model_used: r.model_used || 'llama-3.1-8b-instant',
        prompt_type: r.prompt_type || 'SIMPLE',
        tokens_used: Number(r.tokens_used || 0),
        cost_usd: Number(r.cost_usd || 0),
        latency_ms: r.latency_ms,
        created_at: r.created_at || new Date(nowMs).toISOString(),
      })
    );
    const liveTotalReq = Number(live?.total_requests ?? liveRecords.length);
    const liveTotalTok = Number(live?.total_tokens ?? 0);
    const liveTotalCost = Number(live?.total_cost ?? 0);
    const recTok = liveRecords.reduce((s, r) => s + r.tokens_used, 0);
    const recCost = liveRecords.reduce((s, r) => s + r.cost_usd, 0);
    return aggregateRequests(liveRecords, nowMs, {
      extraRequests: Math.max(0, liveTotalReq - liveRecords.length),
      extraTokens: Math.max(0, liveTotalTok - recTok),
      extraCost: Math.max(0, liveTotalCost - recCost),
      plan: live?.plan || localStorage.getItem('routellm_plan') || 'free',
      tokenLimit: Number(live?.token_limit ?? 100000),
    });
  }

  const baselineRecords = getBaselineRequests();
  const liveRecent: RequestRecord[] = (live?.chart_requests || live?.recent_requests || []).map(
    (r: any, idx: number) => ({
      id: r.id || `live_${idx}`,
      model_used: r.model_used || 'llama-3.1-8b-instant',
      prompt_type: r.prompt_type || 'SIMPLE',
      tokens_used: Number(r.tokens_used || 0),
      cost_usd: Number(r.cost_usd || 0),
      latency_ms: r.latency_ms,
      created_at: r.created_at || new Date(nowMs).toISOString(),
    })
  );

  // Merge recent live records with baseline so real API calls appear right at the top
  const combinedRecords = [...liveRecent, ...baselineRecords].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  // Account for any live rows beyond the returned recent slice (e.g. 42 total vs 10 returned)
  const liveTotalReq = Number(live?.total_requests ?? liveRecent.length);
  const liveTotalTok = Number(live?.total_tokens ?? 0);
  const liveTotalCost = Number(live?.total_cost ?? 0);
  const recTok = liveRecent.reduce((s, r) => s + r.tokens_used, 0);
  const recCost = liveRecent.reduce((s, r) => s + r.cost_usd, 0);

  return aggregateRequests(combinedRecords, nowMs, {
    extraRequests: Math.max(0, liveTotalReq - liveRecent.length),
    extraTokens: Math.max(0, liveTotalTok - recTok),
    extraCost: Math.max(0, liveTotalCost - recCost),
    plan: live?.plan || localStorage.getItem('routellm_plan') || 'free',
    tokenLimit: Number(live?.token_limit ?? 100000),
  });
}
