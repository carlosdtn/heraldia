import "server-only";

import OpenAI from "openai";

import { getImageKey } from "@/lib/config/env";

let client: OpenAI | undefined;

export function getOpenAIImageClient() {
  client ??= new OpenAI({
    apiKey: getImageKey(),
    timeout: 90_000,
    maxRetries: 1,
  });
  return client;
}
