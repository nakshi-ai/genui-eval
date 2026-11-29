import { describe, expect, test } from 'bun:test';
import { createDefaultCatalog } from '@nakshi/genui-blocks';
import { buildPrompt, cases, percentile, readStrictly, runEval, scoreAnswer, summarize, timeStream, type EvalCase } from '../index';

const catalog = createDefaultCatalog();
const fence = (type: string, body: string) => `\`\`\`ui:${type}\n${body}\n\`\`\``;
const howto: EvalCase = { id: 'h', category: 'howto', prompt: 'How?', expect: [['steps']] };

describe('scoreAnswer', () => {
  test('passes a prose-first answer with the expected block', () => {
    const score = scoreAnswer(catalog, `It takes three moves.\n${fence('steps', 'steps(steps: [{title: "A"}, {title: "B"}])')}\nDone.`, howto);
    expect(score).toMatchObject({ blocks: { steps: 1 }, pass: true, clean: true, repaired: 0, opensWithBlock: false });
  });

  test('fails a missing block, a broken one, an open one, and one that opens the answer', () => {
    expect(scoreAnswer(catalog, '1. A\n2. B', howto).expectedMet).toBe(false);
    const broken = scoreAnswer(catalog, `So:\n${fence('steps', 'steps(steps: [{title: "Only"}])')}`, howto);
    expect(broken.failed).toEqual([{ type: 'steps', issue: expect.stringContaining('steps') }]);
    expect(broken.pass).toBe(false);
    expect(scoreAnswer(catalog, 'So:\n```ui:steps\nsteps(steps: [{title: "A"}', howto).unclosed).toBe(1);
    expect(scoreAnswer(catalog, `${fence('steps', 'steps(steps: [{title: "A"}, {title: "B"}])')}\nThat is it.`, howto).opensWithBlock).toBe(true);
  });

  test('counts a block that reads only after repair', () => {
    const score = scoreAnswer(catalog, `So:\n${fence('steps', 'steps(steps: [{title: "A"}, {title: "B"}]')}`, howto);
    expect(score).toMatchObject({ repaired: 1, pass: true });
    expect(readStrictly('steps(steps: [{title: "A"}]')).toBeNull();
    expect(readStrictly('{"steps":[{"title":"A"}]}')).toEqual({ steps: [{ title: 'A' }] });
  });

  test('fails a block in a prose answer, and accepts a Markdown table where one is allowed', () => {
    const prose: EvalCase = { id: 'p', category: 'prose', prompt: 'Thanks', prose: true };
    expect(scoreAnswer(catalog, `Glad it helped!\n${fence('callout', 'callout(text: "Bye")')}`, prose).blockInProse).toBe(true);
    const compare: EvalCase = { id: 'c', category: 'compare', prompt: 'A or B?', expect: [['compare', 'table']] };
    expect(scoreAnswer(catalog, 'Here:\n\n| | A | B |\n|---|---|---|\n| Price | 1 | 2 |', compare).pass).toBe(true);
  });

  test('flags figures the sources do not state', () => {
    const data: EvalCase = { id: 'd', category: 'data', prompt: 'Growth?', sources: ['2023: 9.4, 2024: 9.7'], expect: [['chart']] };
    const score = scoreAnswer(catalog, `Up:\n${fence('chart', 'chart(kind: "bar", labels: ["2023", "2024"], series: [{name: "x", values: [9.4, 12]}])')}`, data);
    expect(score.ungrounded).toEqual([{ label: 'x · 2024', value: 12, type: 'chart' }]);
    expect(score).toMatchObject({ pass: true, clean: false });
  });
});

describe('running', () => {
  async function* chunks(parts: string[]) {
    for (const p of parts) yield p;
  }

  test('times the first words and the first drawable block', async () => {
    let t = 0;
    const { text, timing } = await timeStream(catalog, chunks(['```ui:', 'steps\nsteps(steps: [{title: "A"}', ', {title: "B"}])\n```\n', 'Done.']), () => (t += 10));
    expect(text.endsWith('Done.')).toBe(true);
    expect(timing).toEqual({ firstTokenMs: 10, firstWordsMs: 40, firstBlockMs: 20, totalMs: 50 });
  });

  test('runs every case and summarises by category', async () => {
    const answers: Record<string, string> = { h: `Two moves.\n${fence('steps', 'steps(steps: [{title: "A"}, {title: "B"}])')}`, p: 'You are welcome!' };
    const { results, summary } = await runEval({
      catalog,
      cases: [howto, { id: 'p', category: 'prose', prompt: 'Thanks', prose: true }],
      generate: (_prompt, c) => chunks([answers[c.id]!]),
      repeat: 2,
    });
    expect(results).toHaveLength(4);
    expect(summary.overall).toMatchObject({ n: 4, pass: 1, clean: 1, blockInProse: 0, blocksRead: 2 });
    expect(Object.keys(summary.byCategory).sort()).toEqual(['howto', 'prose']);
  });

  test('builds the prompt from the guide, the case and its sources', () => {
    const prompt = buildPrompt(catalog, cases.find((c) => c.id === 'data-revenue')!);
    expect(prompt.system).toBe(catalog.guide());
    expect(prompt.user).toContain('2024 $41.8M');
    expect(prompt.reminder).toBe(catalog.reminder());
  });

  test('ships cases for every default block type', () => {
    const expected = new Set(cases.flatMap((c) => (c.expect ?? []).flat()));
    for (const type of ['steps', 'checklist', 'recipe', 'chart', 'stats', 'compare', 'cards', 'tabs', 'accordion', 'callout']) expect(expected.has(type)).toBe(true);
    expect(new Set(cases.map((c) => c.id)).size).toBe(cases.length);
    expect(percentile([1, 2, 3, 4], 50)).toBe(2);
    expect(summarize([]).overall.n).toBe(0);
  });
});
