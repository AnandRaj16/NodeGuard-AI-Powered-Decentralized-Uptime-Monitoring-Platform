"use client";

import {
    SignInButton,
    SignUpButton,
    SignedIn,
    SignedOut,
    UserButton,
  } from '@clerk/nextjs'
import { useRouter } from 'next/navigation';
import { Activity } from 'lucide-react';
import { AskIcon } from './AskIcon';
import { ThemeToggle } from './ThemeToggle';

export function Appbar() {
    const router = useRouter();

    return (
        <header className="sticky top-3 z-40 mt-3 px-4 lg:px-8">
            <div className="flex w-full items-center justify-between rounded-2xl border border-violet-100/80 bg-white/85 px-5 py-2.5 shadow-[0_8px_30px_-12px_rgba(124,58,237,0.18)] backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-900/75 dark:shadow-[0_8px_30px_-12px_rgba(0,0,0,0.55)]">
                <button
                    onClick={() => router.push('/')}
                    className="flex items-center gap-2 text-slate-900 dark:text-slate-100"
                >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600 text-white shadow-sm">
                        <Activity className="h-4 w-4" />
                    </span>
                    <span className="text-sm font-semibold tracking-tight">UptimeGuard</span>
                </button>

                <div className="flex items-center gap-2">
                    <ThemeToggle />
                    <SignedOut>
                        <SignInButton>
                            <button className="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-slate-700 transition hover:bg-violet-50 dark:text-slate-300 dark:hover:bg-slate-800">
                                Sign in
                            </button>
                        </SignInButton>
                        <SignUpButton>
                            <button className="inline-flex h-9 items-center rounded-lg bg-violet-600 px-4 text-sm font-medium text-white shadow-sm transition hover:bg-violet-700">
                                Sign up
                            </button>
                        </SignUpButton>
                    </SignedOut>
                    <SignedIn>
                        <button
                            onClick={() => router.push('/ask')}
                            aria-label="Ask AI"
                            className="group relative inline-flex h-9 items-center gap-1.5 rounded-full border border-violet-200 bg-white px-3.5 text-sm font-medium text-violet-700 shadow-sm transition hover:border-violet-300 hover:bg-violet-50 dark:border-slate-700 dark:bg-slate-900 dark:text-violet-300 dark:hover:border-slate-600 dark:hover:bg-slate-800"
                        >
                            <AskIcon size={16} className="transition-transform duration-300 group-hover:rotate-[18deg] group-hover:scale-110" />
                            <span className="tracking-tight">Ask</span>
                        </button>
                        <UserButton />
                    </SignedIn>
                </div>
            </div>
        </header>
    );
}