import { tool } from "ai";
import { z } from "zod";
import { API_BACKEND_URL } from "@/config";

type Tick = {
    id: string;
    createdAt: string;
    status: string;
    latency: number;
};

type Website = {
    id: string;
    url: string;
    ticks: Tick[];
};

type ListResponse = { websites: Website[] };

async function fetchWebsites(authToken: string): Promise<Website[]> {
    const res = await fetch(`${API_BACKEND_URL}/api/v1/websites`, {
        headers: { Authorization: authToken },
        cache: "no-store",
    });
    if (!res.ok) {
        throw new Error(`Uptime API returned ${res.status}`);
    }
    const data = (await res.json()) as ListResponse;
    return data.websites ?? [];
}

function computeStats(ticks: Tick[], windowMs?: number) {
    const relevant = windowMs
        ? ticks.filter((t) => Date.now() - new Date(t.createdAt).getTime() <= windowMs)
        : ticks;

    const total = relevant.length;
    const good = relevant.filter((t) => t.status === "Good").length;
    const bad = total - good;
    const uptimePct = total === 0 ? 100 : (good / total) * 100;
    const latencies = relevant.map((t) => t.latency).filter((n) => Number.isFinite(n));
    const avgLatency =
        latencies.length === 0 ? 0 : latencies.reduce((a, b) => a + b, 0) / latencies.length;
    const p95Latency =
        latencies.length === 0
            ? 0
            : [...latencies].sort((a, b) => a - b)[Math.floor(latencies.length * 0.95)] ?? 0;

    return {
        totalChecks: total,
        goodChecks: good,
        badChecks: bad,
        uptimePercentage: Number(uptimePct.toFixed(2)),
        avgLatencyMs: Math.round(avgLatency),
        p95LatencyMs: Math.round(p95Latency),
    };
}

/**
 * Build the full tool set. We pass the Clerk JWT in at request-time so every
 * tool call is scoped to the authenticated user.
 */
export function buildAiTools(authToken: string) {
    return {
        listWebsites: tool({
            description:
                "List every website the current user is monitoring, with basic health stats (uptime %, last check, total checks).",
            inputSchema: z.object({}),
            execute: async () => {
                const sites = await fetchWebsites(authToken);
                return sites.map((s) => {
                    const stats = computeStats(s.ticks);
                    const latest = [...s.ticks].sort(
                        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
                    )[0];
                    return {
                        id: s.id,
                        url: s.url,
                        uptimePercentage: stats.uptimePercentage,
                        totalChecks: stats.totalChecks,
                        lastStatus: latest?.status ?? "unknown",
                        lastCheckedAt: latest?.createdAt ?? null,
                    };
                });
            },
        }),

        getWebsiteStats: tool({
            description:
                "Get detailed uptime/latency stats for one website over a chosen time window. Use when the user asks about a specific site, downtime, slowness, or 'how is X doing'.",
            inputSchema: z.object({
                url: z
                    .string()
                    .describe("The exact URL (or fragment) of the site to look up, as listed in the user's monitors."),
                windowHours: z
                    .number()
                    .int()
                    .positive()
                    .max(24 * 30)
                    .default(24)
                    .describe("Time window in hours. Default 24."),
            }),
            execute: async ({ url, windowHours }) => {
                const sites = await fetchWebsites(authToken);
                const site =
                    sites.find((s) => s.url === url) ??
                    sites.find((s) => s.url.toLowerCase().includes(url.toLowerCase()));
                if (!site) {
                    return { error: `No monitor found matching "${url}".`, availableUrls: sites.map((s) => s.url) };
                }

                const windowMs = windowHours * 60 * 60 * 1000;
                const stats = computeStats(site.ticks, windowMs);
                const downEvents = site.ticks
                    .filter((t) => t.status !== "Good")
                    .filter((t) => Date.now() - new Date(t.createdAt).getTime() <= windowMs)
                    .slice(-10)
                    .map((t) => ({ at: t.createdAt, latencyMs: t.latency }));

                return {
                    url: site.url,
                    windowHours,
                    ...stats,
                    recentDownEvents: downEvents,
                };
            },
        }),

        summarizeUptime: tool({
            description:
                "Produce a structured summary across ALL of the user's monitored websites. Use when the user asks for an overview, health report, or 'how is everything'.",
            inputSchema: z.object({
                windowHours: z.number().int().positive().max(24 * 30).default(24),
            }),
            execute: async ({ windowHours }) => {
                const sites = await fetchWebsites(authToken);
                const windowMs = windowHours * 60 * 60 * 1000;

                const perSite = sites.map((s) => {
                    const stats = computeStats(s.ticks, windowMs);
                    return { url: s.url, ...stats };
                });

                const down = perSite.filter((s) => s.uptimePercentage < 99);
                const slow = perSite.filter((s) => s.avgLatencyMs > 1000);
                const totalChecks = perSite.reduce((a, s) => a + s.totalChecks, 0);
                const totalGood = perSite.reduce((a, s) => a + s.goodChecks, 0);
                const overallUptime = totalChecks === 0 ? 100 : (totalGood / totalChecks) * 100;

                return {
                    windowHours,
                    totalMonitors: sites.length,
                    overallUptimePercentage: Number(overallUptime.toFixed(2)),
                    perSite,
                    sitesWithIncidents: down.map((s) => ({ url: s.url, uptimePercentage: s.uptimePercentage })),
                    slowSites: slow.map((s) => ({ url: s.url, avgLatencyMs: s.avgLatencyMs })),
                };
            },
        }),
    };
}
