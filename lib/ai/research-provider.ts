import "server-only";

import { createOpenAI } from "@ai-sdk/openai";
import type { LanguageModel, ToolSet } from "ai";

import { getEnv, getResearchKey } from "@/lib/config/env";

// The single seam between Heraldia and whichever vendor answers the prompt.
// Everything else in the research pipeline — the Zod schemas, `generateText`,
// `Output.object`, the system prompts, the evidence normalization — is already
// provider-neutral AI SDK surface, so a swap should touch only this file.
//
// Two things are genuinely not portable and therefore live here:
//
//   1. Provider-executed web search. Each vendor ships its own tool
//      (`openai.tools.webSearch`, `anthropic.tools.webSearch_*`,
//      `google.tools.googleSearch`) with its own options. There is no shared
//      interface, so the adapter hides it behind one stable local name.
//   2. Model construction. OpenAI needs `.responses()` to expose search at all.
//
// To add a provider: install its `@ai-sdk/*` package, add an entry to
// `adapters`, and add the id to `RESEARCH_PROVIDERS` in lib/config/env.ts.
// Nothing outside this file changes.

// The name the rest of the codebase uses for search, independent of what the
// provider calls it. `toolChoice` in research-surname.ts refers to this.
export const WEB_SEARCH_TOOL_NAME = "web_search";

type ProviderAdapter = {
  model: (modelId: string) => LanguageModel;
  webSearchTools: () => ToolSet;
};

const adapters = {
  openai: {
    model: (modelId) =>
      createOpenAI({ apiKey: getResearchKey() }).responses(modelId),
    webSearchTools: () => ({
      [WEB_SEARCH_TOOL_NAME]: createOpenAI({
        apiKey: getResearchKey(),
      }).tools.webSearch({
        externalWebAccess: true,
        // Emblems need a probable origin and a few corroborating sources, not
        // an exhaustive survey. "low" is both the cheapest and the fastest
        // context size, and larger sizes did not change the fields the schema
        // actually keeps.
        searchContextSize: "low",
      }),
    }),
  },
} satisfies Record<string, ProviderAdapter>;

export type ResearchProviderId = keyof typeof adapters;

function activeAdapter(): ProviderAdapter {
  return adapters[getEnv().RESEARCH_PROVIDER];
}

/** The model used for both surname research and the visual brief. */
export function researchModel(): LanguageModel {
  return activeAdapter().model(getEnv().RESEARCH_MODEL);
}

/** Provider-executed web search, keyed by `WEB_SEARCH_TOOL_NAME`. */
export function webSearchTools(): ToolSet {
  return activeAdapter().webSearchTools();
}
