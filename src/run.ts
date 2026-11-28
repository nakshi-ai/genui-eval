/**
 * Running cases against a model and summarising: each case is asked with the
 * catalog's guide, its stream is timed (first token, first words, first block
 * that can be drawn), and its answer scored. `generate` is yours: any model,
 * any provider, a recorded fixture.
 */
import type { BlockDefinition, BlockSchema, Catalog } from '@nakshi/genui';
import { scoreAnswer, type EvalCase, type ShapeScore } from './score';

type AnyBlocks = readonly BlockDefinition<string, BlockSchema>[];

export interface PromptParts {
  /** The system prompt: the catalog's guide (or yours). */
  readonly system: string;
  /** The person's message, with the case's sources when it has any. */
  readonly user: string;
  /** To say last in the turn, after the message. */
  readonly reminder: string;
}

export interface StreamTiming {
  readonly firstTokenMs: number | null;
  /** The first words a person can read outside any fence. */
  readonly firstWordsMs: number | null;
  /** The first block with something to draw (finished items, or the finished block). */
  readonly firstBlockMs: number | null;
  readonly totalMs: number;
}

export interface EvalResult {
  readonly case: EvalCase;
  readonly run: number;
  readonly text: string;
  readonly score: ShapeScore;
  readonly timing: StreamTiming;
  /** Set when generate threw: the case counts as failed. */
  readonly error?: string;
}

export function buildPrompt<Blocks extends AnyBlocks>(catalog: Catalog<Blocks>, c: EvalCase, guide?: string): PromptParts {
  const sources = c.sources?.length
    ? `\n\nWhat a search returned for this (use these figures, and no others):\n${c.sources.map((s) => `- ${s}`).join('\n')}`
    : '';
  return { system: guide ?? catalog.guide(), user: `${c.prompt}${sources}`, reminder: catalog.reminder() };
}

function visibleWords<Blocks extends AnyBlocks>(catalog: Catalog<Blocks>, text: string): boolean {
  return catalog.split(text).some((p) => p.kind === 'markdown' && /\p{L}{2,}/u.test(p.text.replace(/```[\s\S]*?(```|$)/g, '')));
}

function drawableBlock<Blocks extends AnyBlocks>(catalog: Catalog<Blocks>, text: string): boolean {
  return catalog.split(text).some((p) => p.kind === 'block' && (p.open ? catalog.parsePartial(p.type, p.body) : catalog.parse(p.type, p.body)) !== null);
}

/** Reads a stream of text deltas, noting when each milestone arrives. */
export async function timeStream<Blocks extends AnyBlocks>(
  catalog: Catalog<Blocks>,
  stream: AsyncIterable<string>,
  now: () => number = () => performance.now(),
): Promise<{ text: string; timing: StreamTiming }> {
  const started = now();
  let text = '';
  let firstTokenMs: number | null = null;
  let firstWordsMs: number | null = null;
  let firstBlockMs: number | null = null;
  for await (const chunk of stream) {
    if (!chunk) continue;
    const t = now() - started;
    firstTokenMs ??= t;
    text += chunk;
    if (firstWordsMs === null && visibleWords(catalog, text)) firstWordsMs = t;
    if (firstBlockMs === null && drawableBlock(catalog, text)) firstBlockMs = t;
  }
  return { text, timing: { firstTokenMs, firstWordsMs, firstBlockMs, totalMs: now() - started } };
}

export interface RunOptions<Blocks extends AnyBlocks> {
  readonly catalog: Catalog<Blocks>;
  readonly cases: readonly EvalCase[];
  readonly generate: (prompt: PromptParts, c: EvalCase) => AsyncIterable<string>;
  /** Replaces the catalog's default guide. */
  readonly guide?: string;
  readonly repeat?: number;
  readonly concurrency?: number;
  readonly onResult?: (result: EvalResult) => void;
}

export async function runEval<Blocks extends AnyBlocks>(options: RunOptions<Blocks>): Promise<{ results: EvalResult[]; summary: EvalSummary }> {
  const jobs: Array<{ c: EvalCase; run: number }> = [];
  for (let run = 0; run < (options.repeat ?? 1); run += 1) for (const c of options.cases) jobs.push({ c, run });
  const results: EvalResult[] = [];
  let next = 0;
  const worker = async () => {
    while (next < jobs.length) {
      const { c, run } = jobs[next++]!;
      let result: EvalResult;
      try {
        const { text, timing } = await timeStream(options.catalog, options.generate(buildPrompt(options.catalog, c, options.guide), c));
        result = { case: c, run, text, timing, score: scoreAnswer(options.catalog, text, c) };
      } catch (err) {
        const score = scoreAnswer(options.catalog, '', c);
        result = {
          case: c,
          run,
          text: '',
          timing: { firstTokenMs: null, firstWordsMs: null, firstBlockMs: null, totalMs: 0 },
          score: { ...score, pass: false, clean: false },
          error: err instanceof Error ? err.message : String(err),
        };
      }
      results.push(result);
      options.onResult?.(result);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, options.concurrency ?? 4) }, worker));
  return { results, summary: summarize(results) };
}

export interface Rates {
  readonly n: number;
  readonly pass: number;
  readonly clean: number;
  /** Replies with a block that did not read or close. */
  readonly brokenBlock: number;
  /** Blocks read only thanks to repairs, out of all blocks that read. */
  readonly repairedShare: number;
  readonly blocksRead: number;
  readonly blockInProse: number;
  readonly opensWithBlock: number;
  readonly ungroundedReplies: number;
  readonly errors: number;
}

export interface EvalSummary {
  readonly overall: Rates;
  readonly byCategory: Readonly<Record<string, Rates>>;
  readonly timing: {
    readonly firstWordsMs: { p50: number | null; p90: number | null };
    readonly firstBlockMs: { p50: number | null; p90: number | null };
    readonly totalMs: { p50: number | null; p90: number | null };
  };
}

export function percentile(values: readonly number[], p: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[rank]!;
}

function rates(results: readonly EvalResult[]): Rates {
  const n = results.length || 1;
  const share = (count: number) => count / n;
  const blocksRead = results.reduce((s, r) => s + Object.values(r.score.blocks).reduce((a, b) => a + b, 0), 0);
  const repaired = results.reduce((s, r) => s + r.score.repaired, 0);
  return {
    n: results.length,
    pass: share(results.filter((r) => r.score.pass).length),
    clean: share(results.filter((r) => r.score.clean).length),
    brokenBlock: share(results.filter((r) => r.score.failed.length > 0 || r.score.unclosed > 0).length),
    repairedShare: blocksRead ? repaired / blocksRead : 0,
    blocksRead,
    blockInProse: share(results.filter((r) => r.score.blockInProse).length),
    opensWithBlock: share(results.filter((r) => r.score.opensWithBlock).length),
    ungroundedReplies: share(results.filter((r) => r.score.ungrounded.length > 0).length),
    errors: results.filter((r) => r.error).length,
  };
}

export function summarize(results: readonly EvalResult[]): EvalSummary {
  const byCategory: Record<string, Rates> = {};
  for (const category of [...new Set(results.map((r) => r.case.category))]) {
    byCategory[category] = rates(results.filter((r) => r.case.category === category));
  }
  const pick = (key: keyof StreamTiming) => results.map((r) => r.timing[key]).filter((v): v is number => typeof v === 'number');
  const p = (key: keyof StreamTiming) => ({ p50: percentile(pick(key), 50), p90: percentile(pick(key), 90) });
  return { overall: rates(results), byCategory, timing: { firstWordsMs: p('firstWordsMs'), firstBlockMs: p('firstBlockMs'), totalMs: p('totalMs') } };
}
