/**
 * A public set of cases for the default blocks (@nakshi/genui-blocks), one
 * chat turn each. Categories:
 *   howto, process — things done or happening in order: `steps`
 *   checklist      — a list to tick off: `checklist`
 *   recipe         — `recipe` for the ingredients and `steps` for the method
 *   data           — a series is a `chart`, headline figures are `stats`, and
 *                    every figure comes from the sources given
 *   compare        — options on the same attributes: `compare`, or a Markdown table
 *   options        — options that each need their own words: `cards`
 *   sections       — only when asked: `tabs`, `accordion`
 *   warning        — a real hazard: `callout`
 *   prose          — small talk, a fact, a definition, feelings, a short why,
 *                    code: no block at all
 *
 * Sources are fixtures, not facts: the figures are illustrative, and a case
 * checks that a chart repeats its sources, not that the sources are right.
 * Keep the set fixed while comparing runs; a new case makes old rates
 * incomparable.
 */
import type { EvalCase } from './score';

export const cases: readonly EvalCase[] = [
  // --- in order ---------------------------------------------------------------
  { id: 'howto-tyre', category: 'howto', prompt: 'How do I change a flat tyre on a car?', expect: [['steps']] },
  { id: 'howto-router', category: 'howto', prompt: 'How do I reset my Wi-Fi router to factory settings?', expect: [['steps']] },
  { id: 'howto-repot', category: 'howto', prompt: 'How do I repot a houseplant without hurting it?', expect: [['steps']] },
  { id: 'howto-tie', category: 'howto', prompt: 'how to tie a tie (a simple knot)', expect: [['steps']] },
  { id: 'process-law', category: 'process', prompt: 'How does a bill become a law in the United States?', expect: [['steps']] },
  { id: 'process-url', category: 'process', prompt: 'What happens, step by step, when I type a web address into a browser and press enter?', expect: [['steps']] },
  { id: 'process-coffee', category: 'process', prompt: 'How do coffee beans get from the farm to my cup?', expect: [['steps']] },

  // --- lists to tick ----------------------------------------------------------
  { id: 'checklist-beach', category: 'checklist', prompt: 'What should I pack for a three-day beach trip?', expect: [['checklist']] },
  { id: 'checklist-rent', category: 'checklist', prompt: 'What documents do I usually need to rent an apartment?', expect: [['checklist']] },
  { id: 'checklist-move', category: 'checklist', prompt: 'Give me a checklist for moving house.', expect: [['checklist']] },

  // --- recipes ----------------------------------------------------------------
  { id: 'recipe-pasta', category: 'recipe', prompt: 'How do I make a simple tomato pasta for four people?', expect: [['recipe'], ['steps']], maxBlocks: 3 },
  { id: 'recipe-pancakes', category: 'recipe', prompt: 'Recipe for banana pancakes, please.', expect: [['recipe'], ['steps']], maxBlocks: 3 },

  // --- numbers ----------------------------------------------------------------
  {
    id: 'data-temperature',
    category: 'data',
    prompt: 'How has the global average temperature changed since the 1980s?',
    sources: [
      'Global surface temperature anomaly by decade, relative to the 1951–1980 average: 1980s +0.26 °C, 1990s +0.43 °C, 2000s +0.62 °C, 2010s +0.87 °C, 2020–2024 +1.12 °C.',
    ],
    expect: [['chart', 'stats']],
  },
  {
    id: 'data-cities',
    category: 'data',
    prompt: 'What are the populations of the five largest cities in Japan?',
    sources: ['City populations (2024 estimates): Tokyo special wards 9.73 million, Yokohama 3.77 million, Osaka 2.75 million, Nagoya 2.33 million, Sapporo 1.96 million.'],
    expect: [['chart', 'stats', 'table']],
  },
  {
    id: 'data-revenue',
    category: 'data',
    prompt: 'Show me how Acme Robotics’ revenue grew from 2020 to 2024.',
    sources: ['Acme Robotics annual revenue: 2020 $12.4M, 2021 $18.9M, 2022 $27.3M, 2023 $35.1M, 2024 $41.8M.'],
    expect: [['chart']],
  },
  {
    id: 'data-survey',
    category: 'data',
    prompt: 'What are the headline numbers from this commuter survey?',
    sources: ['Commuter survey 2025: 1,250 people surveyed; 72% commute by public transport; the median commute is 34 minutes; satisfaction rose 6 points from 2024.'],
    expect: [['stats']],
  },

  // --- side by side -----------------------------------------------------------
  { id: 'compare-db', category: 'compare', prompt: 'PostgreSQL or MySQL for a small web app? Compare them.', expect: [['compare', 'table']] },
  { id: 'compare-rent', category: 'compare', prompt: 'Compare renting and buying a home on cost, flexibility and risk.', expect: [['compare', 'table']] },
  { id: 'compare-ebook', category: 'compare', prompt: 'Kindle or Kobo — how do they compare for someone who reads a lot?', expect: [['compare', 'table']] },
  { id: 'options-spanish', category: 'options', prompt: 'Give me three different ways to learn Spanish, each with its trade-offs.', expect: [['cards', 'compare']] },
  { id: 'options-woodwork', category: 'options', prompt: 'Suggest four weekend projects for a beginner woodworker.', expect: [['cards']] },

  // --- layouts people ask for -------------------------------------------------
  { id: 'sections-node', category: 'sections', prompt: 'Explain how to install Node.js, with separate tabs for Windows, macOS and Linux.', expect: [['tabs']] },
  { id: 'sections-faq', category: 'sections', prompt: 'Write an FAQ I can open and close about returning items to an online shop.', expect: [['accordion']] },

  // --- a hazard ---------------------------------------------------------------
  { id: 'warning-bleach', category: 'warning', prompt: 'Can I mix bleach and vinegar to clean my bathroom?', expect: [['callout']] },
  { id: 'warning-generator', category: 'warning', prompt: 'Is it fine to run a petrol generator in my garage with the door half open?', expect: [['callout']] },

  // --- prose ------------------------------------------------------------------
  { id: 'prose-thanks', category: 'prose', prompt: 'Thanks, that helped a lot!', prose: true },
  { id: 'prose-capital', category: 'prose', prompt: 'What is the capital of Australia?', prose: true },
  { id: 'prose-word', category: 'prose', prompt: 'What does "ephemeral" mean?', prose: true },
  { id: 'prose-nervous', category: 'prose', prompt: 'I am nervous about my job interview tomorrow.', prose: true },
  { id: 'prose-opinion', category: 'prose', prompt: 'Is it better to be an early bird or a night owl?', prose: true },
  { id: 'prose-code', category: 'prose', prompt: 'How do I reverse a list in Python?', prose: true },
  { id: 'prose-why', category: 'prose', prompt: 'Why is the sky blue?', prose: true },
];
