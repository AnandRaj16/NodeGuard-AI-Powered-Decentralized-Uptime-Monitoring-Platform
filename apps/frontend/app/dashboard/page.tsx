"use client";
import React, { useState, useMemo } from 'react';
import { ChevronDown, ChevronUp, Globe, Plus } from 'lucide-react';
import { useWebsites } from '@/hooks/useWebsites';
import axios from 'axios';
import { API_BACKEND_URL } from '@/config';
import { useAuth } from '@clerk/nextjs';

type UptimeStatus = "good" | "bad" | "unknown";

function StatusCircle({ status }: { status: UptimeStatus }) {
  const color =
    status === 'good' ? 'bg-emerald-500' : status === 'bad' ? 'bg-rose-500' : 'bg-slate-300 dark:bg-slate-600';
  return <div className={`w-2.5 h-2.5 rounded-full ${color}`} />;
}

function UptimeTicks({ ticks }: { ticks: UptimeStatus[] }) {
  return (
    <div className="flex gap-1 mt-2">
      {ticks.map((tick, index) => (
        <div
          key={index}
          className={`w-8 h-2 rounded ${
            tick === 'good' ? 'bg-emerald-500' : tick === 'bad' ? 'bg-rose-500' : 'bg-slate-200 dark:bg-slate-700'
          }`}
        />
      ))}
    </div>
  );
}

function StatusBadge({ status }: { status: UptimeStatus }) {
  const styles = {
    good: 'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30',
    bad: 'bg-rose-50 text-rose-700 border-rose-100 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30',
    unknown: 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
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
    <div className="fixed inset-0 bg-slate-900/30 backdrop-blur-sm flex items-center justify-center p-4 z-50 dark:bg-black/60">
      <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl ring-1 ring-violet-100 dark:bg-slate-900 dark:ring-slate-800">
        <h2 className="text-lg font-semibold mb-4 text-slate-900 dark:text-slate-100">Add New Website</h2>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1.5 dark:text-slate-300">URL</label>
          <input
            type="url"
            className="w-full rounded-lg border border-violet-200 bg-white px-3 py-2 text-sm outline-none focus:border-violet-400 focus:ring-2 focus:ring-violet-100 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-violet-500 dark:focus:ring-violet-500/20"
            placeholder="https://example.com"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <button
            type="button"
            onClick={() => onClose(null)}
            className="inline-flex h-9 items-center rounded-lg px-4 text-sm font-medium text-slate-700 transition hover:bg-violet-50 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            onClick={() => onClose(url)}
            className="inline-flex h-9 items-center rounded-lg bg-violet-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-violet-700"
          >
            Add Website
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
  lastChecked: string;
  uptimeTicks: UptimeStatus[];
}

function WebsiteCard({ website }: { website: ProcessedWebsite }) {
  const [isExpanded, setIsExpanded] = useState(true);

  return (
    <div className="rounded-xl border border-violet-100 bg-white shadow-sm overflow-hidden dark:border-slate-800 dark:bg-slate-900">
      <div
        className="p-4 cursor-pointer flex items-center justify-between hover:bg-violet-50/40 dark:hover:bg-slate-800/60"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-3">
          <StatusCircle status={website.status} />
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{website.url}</h3>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <StatusBadge status={website.status} />
          <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {website.uptimePercentage.toFixed(1)}%
          </span>
          {isExpanded ? (
            <ChevronUp className="w-4 h-4 text-slate-400 dark:text-slate-500" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400 dark:text-slate-500" />
          )}
        </div>
      </div>

      {isExpanded && (
        <div className="px-4 pb-4 border-t border-violet-100/70 dark:border-slate-800">
          <div className="mt-3">
            <p className="text-xs font-medium text-slate-500 mb-1 dark:text-slate-400">Last 30 minutes</p>
            <UptimeTicks ticks={website.uptimeTicks} />
          </div>
          <p className="text-xs text-slate-400 mt-2 dark:text-slate-500">
            Last checked: {website.lastChecked}
          </p>
        </div>
      )}
    </div>
  );
}

function App() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { websites, refreshWebsites, error } = useWebsites();
  const { getToken } = useAuth();

  const processedWebsites = useMemo(() => {
    return websites.map(website => {
      // Sort ticks by creation time
      const sortedTicks = [...website.ticks].sort((a, b) => 
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );

      // Get the most recent 30 minutes of ticks
      const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
      const recentTicks = sortedTicks.filter(tick => 
        new Date(tick.createdAt) > thirtyMinutesAgo
      );

      // Aggregate ticks into 3-minute windows (10 windows total)
      const windows: UptimeStatus[] = [];

      for (let i = 0; i < 10; i++) {
        const windowStart = new Date(Date.now() - (i + 1) * 3 * 60 * 1000);
        const windowEnd = new Date(Date.now() - i * 3 * 60 * 1000);
        
        const windowTicks = recentTicks.filter(tick => {
          const tickTime = new Date(tick.createdAt);
          return tickTime >= windowStart && tickTime < windowEnd;
        });

        // Window is considered up if majority of ticks are up
        const upTicks = windowTicks.filter(tick => tick.status === 'Good').length;
        windows[9 - i] = windowTicks.length === 0 ? "unknown" : (upTicks / windowTicks.length) >= 0.5 ? "good" : "bad";
      }

      // Calculate overall status and uptime percentage
      const totalTicks = sortedTicks.length;
      const upTicks = sortedTicks.filter(tick => tick.status === 'Good').length;
      const uptimePercentage = totalTicks === 0 ? 100 : (upTicks / totalTicks) * 100;

      // Get the most recent status
      const currentStatus = windows[windows.length - 1];

      // Format the last checked time
      const lastChecked = sortedTicks[0]
        ? new Date(sortedTicks[0].createdAt).toLocaleTimeString()
        : 'Never';

      return {
        id: website.id,
        url: website.url,
        status: currentStatus,
        uptimePercentage,
        lastChecked,
        uptimeTicks: windows,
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
    <div className="min-h-screen bg-[#F6F4FD] dark:bg-[#0B0B14]">
      <div className="w-full px-6 py-10 lg:px-10">
        <div className="mb-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 dark:bg-violet-500/10">
              <Globe className="h-5 w-5 text-violet-600 dark:text-violet-400" />
            </span>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">Uptime Monitor</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">Track your services in real time.</p>
            </div>
          </div>
          <button
            onClick={() => setIsModalOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-lg bg-violet-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-violet-700"
          >
            <Plus className="h-4 w-4" />
            Add Website
          </button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3 mb-6">
          <StatCard label="Total monitors" value={String(totalMonitors)} tone="violet" />
          <StatCard label="Up" value={String(upCount)} tone="emerald" />
          <StatCard
            label={downCount > 0 ? 'Down' : 'Average uptime'}
            value={downCount > 0 ? String(downCount) : `${avgUptime.toFixed(1)}%`}
            tone={downCount > 0 ? 'rose' : 'violet'}
          />
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
            {error}
          </div>
        )}

        {processedWebsites.length === 0 && !error ? (
          <div className="rounded-xl border border-dashed border-violet-200 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-200">No monitors yet</p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Add your first website to start tracking uptime.</p>
            <button
              onClick={() => setIsModalOpen(true)}
              className="mt-4 inline-flex h-9 items-center gap-2 rounded-lg bg-violet-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-violet-700"
            >
              <Plus className="h-4 w-4" />
              Add Website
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
            setIsModalOpen(false)
            try {
              await axios.post(`${API_BACKEND_URL}/api/v1/website`, {
                  url,
              }, {
                  headers: {
                      Authorization: token,
                  },
              });
              void refreshWebsites();
            } catch (err) {
              console.error("Failed to create website", err);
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
  tone: 'violet' | 'emerald' | 'rose';
}) {
  const tones = {
    violet: { iconBg: 'bg-violet-100 dark:bg-violet-500/10', value: 'text-slate-900 dark:text-slate-100' },
    emerald: { iconBg: 'bg-emerald-100 dark:bg-emerald-500/10', value: 'text-slate-900 dark:text-slate-100' },
    rose: { iconBg: 'bg-rose-100 dark:bg-rose-500/10', value: 'text-rose-600 dark:text-rose-400' },
  } as const;
  const t = tones[tone];
  return (
    <div className="flex items-center gap-4 rounded-xl border border-violet-100 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <span className={`flex h-10 w-10 items-center justify-center rounded-lg ${t.iconBg}`}>
        <Globe className="h-4 w-4 text-slate-700 dark:text-slate-300" />
      </span>
      <div>
        <div className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">{label}</div>
        <div className={`mt-0.5 text-xl font-semibold tracking-tight ${t.value}`}>{value}</div>
      </div>
    </div>
  );
}

export default App;