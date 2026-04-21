"use client";
import React, { useState, useMemo, useEffect } from 'react';
import { ChevronDown, ChevronUp, Globe, Plus } from 'lucide-react';
import { useWebsites } from '@/hooks/useWebsites';
import axios from 'axios';
import { API_BACKEND_URL } from '@/config';
import { useAuth } from '@clerk/nextjs';
import { Sparkline } from '@/components/Sparkline';
import { formatRelativeTime } from '@/lib/relativeTime';
import { toast } from 'sonner';

type UptimeStatus = "good" | "bad" | "unknown";

function StatusCircle({ status }: { status: UptimeStatus }) {
    if (status === 'good') {
        return (
            <span className="relative flex h-2.5 w-2.5 flex-shrink-0">
                <span className="absolute inline-flex h-full w-full animate-[heartbeat_2.2s_ease-in-out_infinite] rounded-full bg-emerald-500 opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
        );
    }
    const color = status === 'bad' ? 'bg-rose-500' : 'bg-zinc-300 dark:bg-zinc-600';
    return <div className={`h-2.5 w-2.5 rounded-full ${color}`} />;
}

function UptimeTicks({ ticks }: { ticks: UptimeStatus[] }) {
    return (
        <div className="mt-2 flex gap-1">
            {ticks.map((tick, index) => (
                <div
                    key={index}
                    className={`h-2 w-8 rounded-sm ${
                        tick === 'good' ? 'bg-emerald-500' : tick === 'bad' ? 'bg-rose-500' : 'bg-zinc-200 dark:bg-zinc-700'
                    }`}
                />
            ))}
        </div>
    );
}

function StatusBadge({ status }: { status: UptimeStatus }) {
    const styles = {
        good: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30',
        bad: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30',
        unknown: 'bg-zinc-50 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700',
    } as const;
    const label = status === 'good' ? 'Up' : status === 'bad' ? 'Down' : 'Unknown';
    return (
        <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${styles[status]}`}>
            {label}
        </span>
    );
}

function CreateWebsiteModal({ isOpen, onClose }: { isOpen: boolean; onClose: (url: string | null) => void }) {
    const [url, setUrl] = useState('');
    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-900/40 p-4 backdrop-blur-sm dark:bg-black/60">
            <div className="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-[#17171C]">
                <h2 className="mb-4 text-lg font-semibold text-zinc-900 dark:text-zinc-50">Add new monitor</h2>
                <div>
                    <label className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">URL</label>
                    <input
                        type="url"
                        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 outline-none transition focus:border-violet-400 focus:ring-2 focus:ring-violet-100 dark:border-zinc-700 dark:bg-[#0E0E11] dark:text-zinc-100 dark:placeholder-zinc-500 dark:focus:border-violet-500 dark:focus:ring-violet-500/20"
                        placeholder="https://example.com"
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                        autoFocus
                    />
                </div>
                <div className="mt-6 flex justify-end gap-2">
                    <button
                        type="button"
                        onClick={() => onClose(null)}
                        className="inline-flex h-9 items-center rounded-lg px-4 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        onClick={() => onClose(url)}
                        className="inline-flex h-9 items-center rounded-lg bg-violet-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-violet-700"
                    >
                        Add monitor
                    </button>
                </div>
            </div>
        </div>
    );
}

interface ProcessedWebsite {
    id: string;
    url: string;
    status: UptimeStatus;
    uptimePercentage: number;
    lastCheckedAt: Date | null;
    uptimeTicks: UptimeStatus[];
    latencySeries: number[];
    avgLatency: number | null;
}

function useRelativeTime(date: Date | null): string {
    const [, setTick] = useState(0);
    useEffect(() => {
        if (!date) return;
        const interval = setInterval(() => setTick((t) => t + 1), 30 * 1000);
        return () => clearInterval(interval);
    }, [date]);
    if (!date) return 'never';
    return formatRelativeTime(date);
}

function WebsiteCard({ website }: { website: ProcessedWebsite }) {
    const [isExpanded, setIsExpanded] = useState(true);
    const lastChecked = useRelativeTime(website.lastCheckedAt);

    const sparkColor =
        website.status === 'bad'
            ? 'text-rose-500 dark:text-rose-400'
            : website.status === 'unknown'
            ? 'text-zinc-400 dark:text-zinc-600'
            : 'text-emerald-500 dark:text-emerald-400';

    return (
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-[#17171C] dark:hover:border-zinc-700">
            <div
                className="flex cursor-pointer items-center justify-between gap-3 p-4 transition hover:bg-zinc-50 dark:hover:bg-zinc-900/60"
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="flex min-w-0 items-center gap-3">
                    <StatusCircle status={website.status} />
                    <h3 className="truncate font-mono text-sm text-zinc-800 dark:text-zinc-200">{website.url}</h3>
                </div>
                <div className="flex items-center gap-4">
                    <div className={`hidden sm:block ${sparkColor}`}>
                        <Sparkline values={website.latencySeries} width={96} height={28} />
                    </div>
                    <StatusBadge status={website.status} />
                    <span className="hidden font-mono text-sm tabular-nums text-zinc-700 sm:inline dark:text-zinc-300">
                        {website.uptimePercentage.toFixed(1)}%
                    </span>
                    {isExpanded ? (
                        <ChevronUp className="h-4 w-4 text-zinc-400 dark:text-zinc-500" />
                    ) : (
                        <ChevronDown className="h-4 w-4 text-zinc-400 dark:text-zinc-500" />
                    )}
                </div>
            </div>

            {isExpanded && (
                <div className="border-t border-zinc-200 px-4 pb-4 dark:border-zinc-800">
                    <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                        <div>
                            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-500">Last 30 minutes</p>
                            <UptimeTicks ticks={website.uptimeTicks} />
                        </div>
                        {website.avgLatency !== null && (
                            <div className="text-right">
                                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-500">Avg latency</p>
                                <p className="font-mono text-sm tabular-nums text-zinc-700 dark:text-zinc-300">
                                    {Math.round(website.avgLatency)}ms
                                </p>
                            </div>
                        )}
                    </div>
                    <p className="mt-3 text-xs text-zinc-400 dark:text-zinc-500">
                        Last checked {lastChecked}
                    </p>
                </div>
            )}
        </div>
    );
}

function WebsiteCardSkeleton() {
    return (
        <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-[#17171C]">
            <div className="flex items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 items-center gap-3">
                    <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-zinc-200 dark:bg-zinc-800" />
                    <span className="h-4 w-48 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
                </div>
                <div className="flex items-center gap-4">
                    <span className="hidden h-4 w-24 animate-pulse rounded bg-zinc-200 sm:block dark:bg-zinc-800" />
                    <span className="h-5 w-12 animate-pulse rounded-full bg-zinc-200 dark:bg-zinc-800" />
                    <span className="hidden h-4 w-12 animate-pulse rounded bg-zinc-200 sm:block dark:bg-zinc-800" />
                </div>
            </div>
        </div>
    );
}

function App() {
    const [isModalOpen, setIsModalOpen] = useState(false);
    const { websites, refreshWebsites, error, isInitialLoading } = useWebsites();
    const { getToken } = useAuth();

    const processedWebsites: ProcessedWebsite[] = useMemo(() => {
        return websites.map(website => {
            const sortedTicks = [...website.ticks].sort((a, b) =>
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
            );

            const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
            const recentTicks = sortedTicks.filter(tick =>
                new Date(tick.createdAt) > thirtyMinutesAgo
            );

            const windows: UptimeStatus[] = [];

            for (let i = 0; i < 10; i++) {
                const windowStart = new Date(Date.now() - (i + 1) * 3 * 60 * 1000);
                const windowEnd = new Date(Date.now() - i * 3 * 60 * 1000);

                const windowTicks = recentTicks.filter(tick => {
                    const tickTime = new Date(tick.createdAt);
                    return tickTime >= windowStart && tickTime < windowEnd;
                });

                const upTicks = windowTicks.filter(tick => tick.status === 'Good').length;
                windows[9 - i] = windowTicks.length === 0 ? "unknown" : (upTicks / windowTicks.length) >= 0.5 ? "good" : "bad";
            }

            const totalTicks = sortedTicks.length;
            const upTicks = sortedTicks.filter(tick => tick.status === 'Good').length;
            const uptimePercentage = totalTicks === 0 ? 100 : (upTicks / totalTicks) * 100;

            const currentStatus = windows[windows.length - 1];

            const lastCheckedAt = sortedTicks[0] ? new Date(sortedTicks[0].createdAt) : null;

            // Sparkline: latest 20 latency samples, left-to-right oldest-to-newest.
            // Normalize against this series' own range for visual contrast.
            const latencyWindow = sortedTicks
                .slice(0, 20)
                .map((t) => t.latency)
                .reverse();
            const avgLatency =
                latencyWindow.length > 0
                    ? latencyWindow.reduce((a, b) => a + b, 0) / latencyWindow.length
                    : null;
            const maxLatency = Math.max(...latencyWindow, 1);
            const minLatency = Math.min(...latencyWindow, 0);
            const range = Math.max(maxLatency - minLatency, 1);
            const latencySeries = latencyWindow.map((l) => (l - minLatency) / range);

            return {
                id: website.id,
                url: website.url,
                status: currentStatus,
                uptimePercentage,
                lastCheckedAt,
                uptimeTicks: windows,
                latencySeries,
                avgLatency,
            };
        });
    }, [websites]);

    const totalMonitors = processedWebsites.length;
    const upCount = processedWebsites.filter((w) => w.status === 'good').length;
    const downCount = processedWebsites.filter((w) => w.status === 'bad').length;
    const avgUptime =
        totalMonitors === 0
            ? 100
            : processedWebsites.reduce((a, w) => a + w.uptimePercentage, 0) / totalMonitors;

    return (
        <div className="min-h-screen bg-[#FAFAF9] dark:bg-[#0A0A0B]">
            <div className="w-full px-6 py-10 lg:px-10">
                <div className="mb-8 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 dark:bg-violet-500/10">
                            <Globe className="h-5 w-5 text-violet-600 dark:text-violet-400" />
                        </span>
                        <div>
                            <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">Uptime Monitor</h1>
                            <p className="text-sm text-zinc-500 dark:text-zinc-400">Track your services in real time.</p>
                        </div>
                    </div>
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="inline-flex h-9 items-center gap-2 rounded-lg bg-violet-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-violet-700"
                    >
                        <Plus className="h-4 w-4" />
                        Add monitor
                    </button>
                </div>

                <div className="mb-6 grid gap-4 sm:grid-cols-3">
                    <StatCard label="Total monitors" value={String(totalMonitors)} tone="neutral" />
                    <StatCard label="Up" value={String(upCount)} tone="emerald" />
                    <StatCard
                        label={downCount > 0 ? 'Down' : 'Average uptime'}
                        value={downCount > 0 ? String(downCount) : `${avgUptime.toFixed(1)}%`}
                        tone={downCount > 0 ? 'rose' : 'neutral'}
                    />
                </div>

                {error && (
                    <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                        {error}
                    </div>
                )}

                {isInitialLoading ? (
                    <div className="space-y-3">
                        <WebsiteCardSkeleton />
                        <WebsiteCardSkeleton />
                        <WebsiteCardSkeleton />
                    </div>
                ) : processedWebsites.length === 0 && !error ? (
                    <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-10 text-center dark:border-zinc-700 dark:bg-[#17171C]">
                        <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">No monitors yet</p>
                        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">Add your first website to start tracking uptime.</p>
                        <button
                            onClick={() => setIsModalOpen(true)}
                            className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-violet-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-violet-700"
                        >
                            <Plus className="h-4 w-4" />
                            Add monitor
                        </button>
                    </div>
                ) : (
                    <div className="space-y-3">
                        {processedWebsites.map((website) => (
                            <WebsiteCard key={website.id} website={website} />
                        ))}
                    </div>
                )}
            </div>

            <CreateWebsiteModal
                isOpen={isModalOpen}
                onClose={async (url) => {
                    if (url === null) {
                        setIsModalOpen(false);
                        return;
                    }

                    const token = await getToken();
                    setIsModalOpen(false);
                    try {
                        await axios.post(`${API_BACKEND_URL}/api/v1/website`, {
                            url,
                        }, {
                            headers: {
                                Authorization: token,
                            },
                        });
                        toast.success("Monitor added", {
                            description: `First check in ~30s for ${url}`,
                        });
                        void refreshWebsites();
                    } catch (err) {
                        console.error("Failed to create website", err);
                        toast.error("Couldn't add monitor", {
                            description: "Check the URL and that the API is running.",
                        });
                    }
                }}
            />
        </div>
    );
}

function StatCard({
    label,
    value,
    tone,
}: {
    label: string;
    value: string;
    tone: 'neutral' | 'emerald' | 'rose';
}) {
    const tones = {
        neutral: { iconBg: 'bg-zinc-100 dark:bg-zinc-800', iconColor: 'text-zinc-700 dark:text-zinc-300', value: 'text-zinc-900 dark:text-zinc-50' },
        emerald: { iconBg: 'bg-emerald-50 dark:bg-emerald-500/10', iconColor: 'text-emerald-600 dark:text-emerald-400', value: 'text-zinc-900 dark:text-zinc-50' },
        rose: { iconBg: 'bg-rose-50 dark:bg-rose-500/10', iconColor: 'text-rose-600 dark:text-rose-400', value: 'text-rose-600 dark:text-rose-400' },
    } as const;
    const t = tones[tone];
    return (
        <div className="flex items-center gap-4 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-[#17171C]">
            <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${t.iconBg}`}>
                <Globe className={`h-4 w-4 ${t.iconColor}`} />
            </span>
            <div>
                <div className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-500">{label}</div>
                <div className={`mt-0.5 text-xl font-semibold tracking-tight tabular-nums ${t.value}`}>{value}</div>
            </div>
        </div>
    );
}

export default App;
