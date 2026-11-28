# `@nakshi/genui-eval`

Measure how a model writes [`@nakshi/genui`](https://www.npmjs.com/package/@nakshi/genui) answer blocks. Point it at your catalog, your guide and any model.

```bash
npm install @nakshi/genui @nakshi/genui-eval
```

```ts
import { cases, runEval } from '@nakshi/genui-eval';
import { createDefaultCatalog, defaultGuide } from '@nakshi/genui-blocks';

const catalog = createDefaultCatalog('ui');
const { summary, results } = await runEval({
  catalog,
  cases, // or your own
  guide: defaultGuide(catalog),
  repeat: 3,
  // Any model: yield the answer's text as it streams.
  generate: async function* ({ system, user, reminder }) {
    for await (const delta of myModel.stream([
      { role: 'system', content: system },
      { role: 'user', content: user },
      { role: 'system', content: reminder },
    ]))
      yield delta;
  },
});
console.log(summary.overall, summary.byCategory, summary.timing);
```

## What it scores

For each answer, against its case:

- **Expected blocks present.** Each `expect` entry lists alternatives; `table` means a Markdown table.
- **No block in a prose case:** small talk, a fact, a definition, a short why, code.
- **Every block reads and closes.** A failure reports the field and the rule, never the body.
- **Repaired.** The block reads only thanks to repairs: the body as written was not valid JSON or a well-formed call.
- **The answer does not open on a block.**
- **Within budget:** at most `maxBlocks` blocks (default 3).
- **Grounded figures.** For cases with `sources`, every chart value and stat number must be found in them, as written or rounded.

An answer passes when its expected blocks are present, every block reads and closes, no block opens the answer, and none sits in a prose answer. It is clean when it also stays within budget and every figure is grounded.

Timing per answer: the first token, the first words a person can read outside any fence, and the first block with something to draw.

## The cases

There are 32 public cases, one chat turn each, across ten categories: `howto`, `process`, `checklist`, `recipe`, `data`, `compare`, `options`, `sections`, `warning` and `prose`. Prose is the category where the right answer has no block. Data cases carry illustrative source fixtures, so a chart is checked against what it was given. Keep the set fixed while comparing runs.

License: Apache-2.0
