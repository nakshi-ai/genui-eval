/**
 * Scoring one answer's shape against what its case expects: the blocks it
 * should have, a prose answer with none, every block reading and closing, not
 * opening on a block, staying within a block budget, and figures found in the
 * sources. Pure, so the rules are testable apart from any model.
 */
import {
  compactToJson,
  looksLikeCompactBlock,
  ungroundedFigures,
  type BlockDefinition,
  type BlockSchema,
  type Catalog,
  type Figure,
} from '@nakshi/genui';

type AnyBlocks = readonly BlockDefinition<string, BlockSchema>[];

export interface EvalCase {
  readonly id: string;
  readonly category: string;
  readonly prompt: string;
  /** What a search returned, given to the model; figures are checked against these. */
  readonly sources?: readonly string[];
  /** Each entry lists alternatives; the answer needs one of every entry. `table` is a Markdown table. */
  readonly expect?: ReadonlyArray<readonly string[]>;
  /** The right answer has no block at all. */
  readonly prose?: boolean;
  /** At most this many blocks for a clean answer. Default 3. */
  readonly maxBlocks?: number;
}

export interface ShapeScore {
  /** Finished blocks that read, by type. */
  readonly blocks: Readonly<Record<string, number>>;
  /** Finished blocks that do not read: their type and the issue (never the body). */
  readonly failed: ReadonlyArray<{ type: string; issue: string }>;
  /** Blocks whose fence never closed. */
  readonly unclosed: number;
  /** Blocks that read only after repairs: the body as written was not valid JSON or a well-formed call. */
  readonly repaired: number;
  readonly opensWithBlock: boolean;
  readonly markdownTable: boolean;
  readonly expectedMet: boolean;
  /** A prose case that got a block. */
  readonly blockInProse: boolean;
  readonly overBudget: boolean;
  /** Figures no source states, with their block's type (only when the case has sources). */
  readonly ungrounded: ReadonlyArray<Figure & { readonly type: string }>;
  /** Expected blocks present; every block reads and closes; no block opens the answer or sits in a prose answer. */
  readonly pass: boolean;
  /** Pass, within budget, and every figure grounded. */
  readonly clean: boolean;
}

/** Brackets outside strings closed in the order they opened, none left open. */
function bracketsWellFormed(body: string): boolean {
  const open: string[] = [];
  let quote: string | null = null;
  let escaped = false;
  const pairs: Record<string, string> = { '(': ')', '[': ']', '{': '}' };
  for (const ch of body) {
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (pairs[ch]) open.push(pairs[ch]!);
    else if (ch === ')' || ch === ']' || ch === '}') {
      if (open.pop() !== ch) return false;
    }
  }
  return open.length === 0 && quote === null;
}

/**
 * A body read with no repair: JSON that JSON.parse takes as written, or a
 * call whose brackets close in order and whose JSON form parses as is.
 * Null when it does not read that way.
 */
export function readStrictly(body: string): unknown | null {
  const trimmed = body.trim();
  try {
    if (trimmed[0] === '{' || trimmed[0] === '[') return JSON.parse(trimmed);
    if (!looksLikeCompactBlock(trimmed) || !bracketsWellFormed(trimmed)) return null;
    const json = compactToJson(trimmed, { finish: false });
    return json == null ? null : JSON.parse(json);
  } catch {
    return null;
  }
}

const TABLE = /^\s*\|.*\|\s*\n\s*\|?\s*:?-{3,}/m;

export function scoreAnswer<Blocks extends AnyBlocks>(catalog: Catalog<Blocks>, answer: string, expected: EvalCase): ShapeScore {
  const parts = catalog.split(answer);
  const blocks: Record<string, number> = {};
  const failed: Array<{ type: string; issue: string }> = [];
  let unclosed = 0;
  let repaired = 0;
  for (const part of parts) {
    if (part.kind !== 'block') continue;
    if (part.open) {
      unclosed += 1;
      continue;
    }
    const block = catalog.parse(part.type, part.body);
    if (!block) {
      failed.push({ type: part.type, issue: catalog.issue(part.type, part.body) ?? 'does not read' });
      continue;
    }
    blocks[part.type] = (blocks[part.type] ?? 0) + 1;
    const strict = readStrictly(part.body);
    const fits = strict !== null && (catalog.parse(part.type, JSON.stringify(strict)) !== null);
    if (!fits) repaired += 1;
  }
  const firstContent = parts.find((p) => p.kind !== 'markdown' || p.text.trim() !== '');
  const opensWithBlock = firstContent?.kind === 'block';
  const markdownTable = parts.some((p) => p.kind === 'markdown' && TABLE.test(p.text));
  const has = (type: string) => (type === 'table' ? markdownTable : (blocks[type] ?? 0) > 0);
  const expectedMet = (expected.expect ?? []).every((alternatives) => alternatives.some(has));
  const count = Object.values(blocks).reduce((n, k) => n + k, 0) + failed.length + unclosed;
  const blockInProse = Boolean(expected.prose) && count > 0;
  const overBudget = count > (expected.maxBlocks ?? 3);
  const ungrounded = expected.sources?.length ? ungroundedFigures(catalog.figures(answer), expected.sources) : [];
  const pass = expectedMet && failed.length === 0 && unclosed === 0 && !opensWithBlock && !blockInProse;
  return {
    blocks,
    failed,
    unclosed,
    repaired,
    opensWithBlock,
    markdownTable,
    expectedMet,
    blockInProse,
    overBudget,
    ungrounded,
    pass,
    clean: pass && !overBudget && ungrounded.length === 0,
  };
}
