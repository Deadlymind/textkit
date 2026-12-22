import { caseList } from "./case";
import { defaultStepOptions, stepTools, type Step, type StepTool } from "./steps";

/** A chain of steps with a name, ready to run on any text. */
export interface Recipe {
  id: string;
  name: string;
  steps: Step[];
}

export const recipeEnding = ".textkit.json";
const FORMAT = "textkit-recipe";
const MOST_STEPS = 40;
const LONGEST = 20_000;

/** The recipe as a file. The ids of the steps stay out: they mean nothing elsewhere. */
export function writeRecipe(recipe: Pick<Recipe, "name" | "steps">): string {
  const steps = recipe.steps.map(({ tool, options, off }) => ({ tool, options, ...(off ? { off } : {}) }));
  return `${JSON.stringify({ format: FORMAT, version: 1, name: recipe.name, steps }, null, 2)}\n`;
}

/** The values a choice may take. Everything else in a step is a switch, a number or a text. */
const CHOICES: Record<string, readonly unknown[]> = {
  "clean.quotes": ["keep", "straight", "curly"],
  "clean.lineBreaks": ["keep", "unwrap", "remove"],
  "case.to": caseList.map((entry) => entry.id),
  "lines.trim": ["none", "both", "start", "end"],
  "lines.dedupeKeep": ["first", "last"],
  "lines.sortBy": ["none", "alpha", "natural", "length", "numeric", "shuffle"],
  "extract.kind": ["emails", "urls", "numbers", "hashtags", "mentions"],
  "slug.separator": ["-", "_"],
  "reverse.by": ["characters", "words", "lines", "each-line"],
  "truncate.unit": ["characters", "words"],
};
const RANGES: Record<string, readonly [number, number]> = {
  "lines.numberStart": [-1_000_000, 1_000_000_000],
  "lines.seed": [0, 4_294_967_295],
  "slug.maxLength": [0, 500],
  "repeat.times": [1, 100_000],
  "truncate.limit": [0, 10_000_000],
  "wrap.width": [1, 10_000],
};

/**
 * Options from outside, checked one by one against the defaults of the tool: a missing or
 * impossible value becomes the default, and anything unknown is left behind.
 */
export function checkOptions<T extends StepTool>(tool: T, given: unknown): (typeof defaultStepOptions)[T] {
  const source = typeof given === "object" && given !== null ? (given as Record<string, unknown>) : {};
  const checked: Record<string, unknown> = {};
  for (const [key, fallback] of Object.entries(defaultStepOptions[tool])) {
    const name = `${tool}.${key}`;
    const value = Object.hasOwn(source, key) ? source[key] : undefined;
    const choices = CHOICES[name];
    if (choices) checked[key] = choices.includes(value) ? value : fallback;
    else if (typeof fallback === "number") {
      const [least, most] = RANGES[name] ?? [0, Number.MAX_SAFE_INTEGER];
      checked[key] = typeof value === "number" && Number.isFinite(value) ? Math.min(most, Math.max(least, Math.round(value))) : fallback;
    } else if (typeof fallback === "string") checked[key] = typeof value === "string" ? value.slice(0, LONGEST) : fallback;
    else checked[key] = typeof value === typeof fallback ? value : fallback;
  }
  return checked as unknown as (typeof defaultStepOptions)[T];
}

/** Steps from outside. Null when one of them is for a tool this app does not have. */
export function checkSteps(given: unknown, newId: () => string): Step[] | null {
  if (!Array.isArray(given) || given.length > MOST_STEPS) return null;
  const steps: Step[] = [];
  for (const entry of given as unknown[]) {
    if (typeof entry !== "object" || entry === null) return null;
    const { tool, options, off } = entry as { tool?: unknown; options?: unknown; off?: unknown };
    if (!stepTools.includes(tool as StepTool)) return null;
    steps.push({ id: newId(), tool, options: checkOptions(tool as StepTool, options), ...(off === true ? { off: true } : {}) } as Step);
  }
  return steps;
}

export type RecipeProblem = "not-json" | "not-a-recipe" | "unknown-step" | "empty";

export function readRecipe(text: string, newId: () => string): { recipe: Recipe } | { problem: RecipeProblem } {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^\ufeff/, ""));
  } catch {
    return { problem: "not-json" };
  }
  if (typeof data !== "object" || data === null || (data as { format?: unknown }).format !== FORMAT) return { problem: "not-a-recipe" };
  const { name, steps: given } = data as { name?: unknown; steps?: unknown };
  const steps = checkSteps(given, newId);
  if (!steps) return { problem: "unknown-step" };
  if (!steps.length) return { problem: "empty" };
  return { recipe: { id: newId(), name: typeof name === "string" ? name.trim().slice(0, 80) : "", steps } };
}
