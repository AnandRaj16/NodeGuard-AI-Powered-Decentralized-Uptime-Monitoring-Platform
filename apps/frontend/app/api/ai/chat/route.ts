import { groq } from "@ai-sdk/groq";
import { convertToModelMessages, stepCountIs, streamText, type UIMessage } from "ai";
import { auth } from "@clerk/nextjs/server";
import { buildAiTools } from "@/lib/ai/tools";

export const runtime = "nodejs";
export const maxDuration = 60;

const SYSTEM_PROMPT = `You are the in-app AI assistant for an uptime monitoring product called UptimeGuard.

Your job is to help the signed-in user understand and operate their monitors. You can:
- Answer questions about their websites, uptime, latency, and incidents.
- Summarize the health of all their monitors.
- Explain trends, likely causes, and what to check next.
- Answer general questions about how the app works (monitors, ticks, validators, payouts).

Rules:
- When a question is about the user's own data, ALWAYS call a tool first. Do not guess uptime numbers.
- Prefer concise, scannable answers. Use short bullet lists and bold the key numbers.
- If no monitors exist, tell the user how to add one (Dashboard → Add Website).
- If a tool errors or returns no data, say so plainly — never invent results.
- Never expose internal IDs unless the user explicitly asks for them.
- Keep responses under ~200 words unless the user asks for detail.`;

export async function POST(req: Request) {
    const { userId, getToken } = await auth();
    if (!userId) {
        return new Response("Unauthorized", { status: 401 });
    }

    const token = await getToken();
    if (!token) {
        return new Response("Missing auth token", { status: 401 });
    }

    const { messages }: { messages: UIMessage[] } = await req.json();

    const result = streamText({
        model: groq(process.env.GROQ_MODEL ?? "llama-3.3-70b-versatile"),
        system: SYSTEM_PROMPT,
        messages: await convertToModelMessages(messages),
        tools: buildAiTools(token),
        stopWhen: stepCountIs(5),
    });

    return result.toUIMessageStreamResponse();
}
