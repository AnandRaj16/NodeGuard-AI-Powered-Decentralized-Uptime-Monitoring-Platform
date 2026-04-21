"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useState } from "react";
import { ArrowUp, Loader2, Sparkles, Wrench } from "lucide-react";
import { AskIcon } from "@/components/AskIcon";
import { SignedIn, SignedOut, SignInButton } from "@clerk/nextjs";

const SUGGESTIONS: { label: string; prompt: string }[] = [
    {
        label: "Summarize my uptime",
        prompt: "Give me a concise health summary of all my monitored websites over the last 24 hours.",
    },
    {
        label: "Any incidents?",
        prompt: "Are any of my websites having incidents or elevated error rates right now? Be specific.",
    },
    {
        label: "Slowest sites",
        prompt: "Which of my websites have the highest average latency in the last 24 hours?",
    },
    {
        label: "How does this app work?",
        prompt: "Explain how UptimeGuard works — monitors, validators, ticks, and payouts — in 5 bullets.",
    },
];

export default function AskPage() {
    const { messages, sendMessage, status, error } = useChat({
        transport: new DefaultChatTransport({ api: "/api/ai/chat" }),
    });
    const [input, setInput] = useState("");
    const isStreaming = status === "streaming" || status === "submitted";

    function submit(text: string) {
        const trimmed = text.trim();
        if (!trimmed || isStreaming) return;
        void sendMessage({ text: trimmed });
        setInput("");
    }

    return (
        <>
            <SignedOut>
                <div className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-6 text-center">
                    <AskIcon size={40} />
                    <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Sign in to use Ask</h1>
                    <p className="max-w-md text-sm text-slate-500 dark:text-slate-400">
                        The AI assistant needs to know which monitors belong to you before it can answer.
                    </p>
                    <SignInButton mode="modal" forceRedirectUrl="/ask" signUpForceRedirectUrl="/ask">
                        <button className="rounded-lg bg-violet-600 px-5 py-2 text-sm font-medium text-white shadow-sm hover:bg-violet-700">
                            Sign in
                        </button>
                    </SignInButton>
                </div>
            </SignedOut>

            <SignedIn>
                <div className="mx-auto flex min-h-[calc(100vh-64px)] max-w-3xl flex-col px-4 pb-40 pt-6">
                    <header className="mb-6 flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white shadow-sm ring-1 ring-violet-100 dark:bg-slate-900 dark:ring-slate-800">
                            <AskIcon size={22} />
                        </span>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Ask</h1>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                                Chat with your uptime data. Summarize, diagnose, and ask anything about the app.
                            </p>
                        </div>
                    </header>

                    {messages.length === 0 && (
                        <div className="mb-8 grid gap-2 sm:grid-cols-2">
                            {SUGGESTIONS.map((s) => (
                                <button
                                    key={s.label}
                                    onClick={() => submit(s.prompt)}
                                    className="group flex items-start gap-3 rounded-xl border border-violet-100 bg-white p-4 text-left shadow-sm transition hover:border-violet-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-600"
                                >
                                    <Sparkles className="mt-0.5 h-4 w-4 flex-shrink-0 text-violet-500 transition group-hover:text-violet-600 dark:text-violet-400 dark:group-hover:text-violet-300" />
                                    <div>
                                        <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{s.label}</div>
                                        <div className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{s.prompt}</div>
                                    </div>
                                </button>
                            ))}
                        </div>
                    )}

                    <div className="flex flex-1 flex-col gap-5">
                        {messages.map((m) => (
                            <MessageBubble key={m.id} message={m} />
                        ))}

                        {isStreaming && messages[messages.length - 1]?.role !== "assistant" && (
                            <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Thinking…
                            </div>
                        )}

                        {error && (
                            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                                <div className="font-medium">Something went wrong.</div>
                                <div className="mt-1 text-xs opacity-90">
                                    {error.message || "Check that GROQ_API_KEY is set and the server is running."}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Composer */}
                    <div className="fixed inset-x-0 bottom-0 border-t border-violet-100 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                submit(input);
                            }}
                            className="mx-auto flex max-w-3xl items-end gap-2 px-4 py-4"
                        >
                            <textarea
                                value={input}
                                onChange={(e) => setInput(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === "Enter" && !e.shiftKey) {
                                        e.preventDefault();
                                        submit(input);
                                    }
                                }}
                                rows={1}
                                placeholder="Ask about your monitors, incidents, or anything about the app…"
                                className="max-h-48 min-h-[44px] flex-1 resize-none rounded-xl border border-violet-200 bg-white px-4 py-3 text-sm text-slate-900 placeholder-slate-400 outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-violet-500 dark:focus:ring-violet-500/20"
                            />
                            <button
                                type="submit"
                                disabled={isStreaming || !input.trim()}
                                aria-label="Send"
                                className="flex h-11 w-11 items-center justify-center rounded-xl bg-violet-600 text-white shadow-sm transition hover:bg-violet-700 disabled:cursor-not-allowed disabled:bg-slate-300 dark:disabled:bg-slate-700"
                            >
                                {isStreaming ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowUp className="h-4 w-4" />}
                            </button>
                        </form>
                    </div>
                </div>
            </SignedIn>
        </>
    );
}

type UIMessage = ReturnType<typeof useChat>["messages"][number];

function MessageBubble({ message }: { message: UIMessage }) {
    const isUser = message.role === "user";

    return (
        <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
            <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    isUser
                        ? "bg-violet-600 text-white"
                        : "border border-violet-100 bg-white text-slate-800 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                }`}
            >
                {message.parts.map((part, i) => {
                    if (part.type === "text") {
                        return (
                            <div key={i} className="whitespace-pre-wrap">
                                {part.text}
                            </div>
                        );
                    }
                    if (part.type.startsWith("tool-")) {
                        const toolName = part.type.replace(/^tool-/, "");
                        const state = "state" in part ? (part as { state: string }).state : "";
                        return (
                            <div
                                key={i}
                                className="my-2 flex items-center gap-2 rounded-md border border-violet-100 bg-violet-50/70 px-2.5 py-1.5 text-xs text-violet-700 dark:border-violet-500/20 dark:bg-violet-500/10 dark:text-violet-300"
                            >
                                <Wrench className="h-3 w-3" />
                                <span>
                                    Called <code className="font-mono text-violet-900 dark:text-violet-200">{toolName}</code>
                                    {state && state !== "output-available" ? ` · ${state}` : ""}
                                </span>
                            </div>
                        );
                    }
                    return null;
                })}
            </div>
        </div>
    );
}
