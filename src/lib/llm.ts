import { ExtractionSchema, type Extraction } from "./extraction";

const SYSTEM_PROMPT = `You extract structured household-operations data from messy text (WhatsApp chats, emails, CSV snippets) for a private family estate manager.
Return ONLY a JSON object with exactly these keys: properties, staff, assets, tasks, contacts.
- properties[]: {name, type: CITY_RESIDENCE|FARMHOUSE|APARTMENT|OFFICE|OTHER, address, city}
- staff[]: {name, role: DRIVER|COOK|CARETAKER|HOUSEKEEPER|GARDENER|SECURITY|OTHER, phone, offDay, salaryNote, propertyName}
- assets[]: {name, category: APPLIANCE|PROPERTY_SYSTEM|VEHICLE|OTHER, brand, vendorName, vendorPhone, nextServiceDate (YYYY-MM-DD), propertyName, notes}
- tasks[]: {title, category: HOUSEHOLD|VEHICLE|KITCHEN|MAINTENANCE|GARDEN|SECURITY|FAMILY|GIFTING|OTHER, dueDate (YYYY-MM-DD), recurrence: NONE|DAILY|WEEKLY|MONTHLY|QUARTERLY|YEARLY, staffName, propertyName, notes}
- contacts[]: {name, relation, eventType: BIRTHDAY|ANNIVERSARY|OTHER, eventDate (YYYY-MM-DD), allergies, giftingPreferences, notes}
Rules: never invent data; use null for unknown fields; use [] for empty groups; resolve relative dates against today's date given by the user; put any pay/salary info ONLY in staff.salaryNote.`;

/** Calls an OpenAI-compatible endpoint with strict JSON output and validates the result with zod. */
async function extractWithLLM(rawText: string, apiKey: string): Promise<Extraction> {
  const base = process.env.LLM_BASE_URL ?? "https://api.openai.com/v1";
  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: process.env.LLM_MODEL ?? "gpt-4o-mini",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: `Today's date: ${new Date().toISOString().slice(0, 10)}\n\n---\n${rawText}` },
      ],
    }),
  });
  if (!res.ok) throw new Error(`LLM request failed (${res.status})`);
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = json.choices?.[0]?.message?.content;
  if (!content) throw new Error("LLM returned empty content");
  return ExtractionSchema.parse(JSON.parse(content));
}

/** Tiny offline fallback so demos work without an API key: one task per non-empty line. */
function extractHeuristic(rawText: string): Extraction {
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const tasks = lines.slice(0, 20).map((line) => {
    const lower = line.toLowerCase();
    const category = /car|drive|pickup|airport/.test(lower)
      ? "VEHICLE"
      : /cook|dinner|lunch|grocer/.test(lower)
        ? "KITCHEN"
        : /gift|hamper/.test(lower)
          ? "GIFTING"
          : /service|repair|ac |pump|plumb/.test(lower)
            ? "MAINTENANCE"
            : "OTHER";
    return { title: line.slice(0, 200), category, dueDate: null, recurrence: "NONE", staffName: null, propertyName: null, notes: null };
  });
  return ExtractionSchema.parse({ tasks });
}

export async function extractStructured(rawText: string): Promise<{ data: Extraction; engine: "llm" | "heuristic" }> {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) return { data: extractHeuristic(rawText), engine: "heuristic" };
  return { data: await extractWithLLM(rawText, apiKey), engine: "llm" };
}
