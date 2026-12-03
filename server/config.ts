import { GoogleGenAI } from "@google/genai";

export const GEMINI_MODEL = "gemini-2.5-flash";
// Optional non-chat tools must not use the credential supplied for Nox.
const toolsApiKey = (process.env.CAREEROS_TOOLS_GEMINI_API_KEY ?? "").trim();
export const gemini = toolsApiKey
  ? new GoogleGenAI({ apiKey: toolsApiKey })
  : null;

export function providerFallbackNotice(): string {
  return gemini
    ? "Live AI couldn’t complete this request. Try again shortly; your saved work is unchanged."
    : "Live AI isn’t connected. Your saved work and built-in suggestions are still available.";
}
