// Anthropic Messages API: translation.
import { providerFailure } from "../errors.mjs";
import { postJson, translationOps } from "./llm.mjs";

export function createAnthropic({ apiKey, baseUrl, model }, fetchImpl = fetch) {
  const configured = Boolean(apiKey);

  async function complete(system, user) {
    const response = await postJson("anthropic", fetchImpl, `${baseUrl}/messages`, {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
    }, {
      model,
      max_tokens: 1024,
      temperature: 0.1,
      system,
      messages: [{ role: "user", content: user }],
    });
    if (!response.ok) throw await providerFailure("anthropic", response);
    const data = await response.json();
    return (data?.content || []).filter((block) => block.type === "text").map((block) => block.text).join("");
  }

  return Object.freeze({ name: "anthropic", configured, ...translationOps("anthropic", complete) });
}
