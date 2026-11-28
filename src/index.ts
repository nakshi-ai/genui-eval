/**
 * @nakshi/genui-eval — measure how a model writes answer blocks.
 *
 * For a catalog and a set of cases: does the model use a block where the
 * content has that shape and none where it is prose, does every block read and
 * close, how many read only thanks to repairs, are its figures in the sources,
 * and how soon do the first words and the first block arrive.
 */
export { readStrictly, scoreAnswer, type EvalCase, type ShapeScore } from './score';
export {
  buildPrompt,
  percentile,
  runEval,
  summarize,
  timeStream,
  type EvalResult,
  type EvalSummary,
  type PromptParts,
  type Rates,
  type RunOptions,
  type StreamTiming,
} from './run';
export { cases } from './cases';
