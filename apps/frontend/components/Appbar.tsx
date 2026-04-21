"use client";

import {
    SignInButton,
    SignUpButton,
    SignedIn,
    SignedOut,
    UserButton,
  } from '@clerk/nextjs'
import { useRouter } from 'next/navigation';
import { CircleUser, UserPlus } from 'lucide-react';
import { AskIcon } from './AskIcon';
import { ThemeToggle } from './ThemeToggle';
import { LogoMark } from './LogoMark';

export function Appbar() {
    const router = useRouter();

    return (
        <header className="relative z-40 mt-3 px-4 lg:px-8">
            <div className="flex w-full items-center justify-between rounded-xl border border-zinc-200 bg-white/90 px-5 py-2.5 shadow-[0_1px_2px_rgba(0,0,0,0.04)] backdrop-blur-md dark:border-zinc-800 dark:bg-[#17171C]/85 dark:shadow-[0_1px_2px_rgba(0,0,0,0.5)]">
                <button
                    onClick={() => router.push('/')}
                    className="group flex items-center gap-1.5"
                    aria-label="UptimeGuard home"
                >
                    <LogoMark className="h-7 w-7 text-violet-600 transition-transform duration-300 group-hover:scale-105 dark:text-violet-400" />
                    <span className="text-[15px] font-semibold tracking-[-0.01em] text-zinc-900 dark:text-zinc-50">
                        Uptime<span className="text-violet-600 dark:text-violet-400">Guard</span>
                    </span>
                </button>

                <div className="flex items-center gap-2">
                    <ThemeToggle />
                    <SignedOut>
                        <SignInButton>
                            <button className="inline-flex h-9 items-center gap-2 rounded-full border border-zinc-200 bg-white px-4 text-sm font-medium text-blue-500 transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-transparent dark:text-blue-400 dark:hover:border-zinc-600 dark:hover:bg-zinc-900/60">
                                <CircleUser className="h-4 w-4" />
                                Sign in
                            </button>
                        </SignInButton>
                        <SignUpButton>
                            <button className="inline-flex h-9 items-center gap-2 rounded-full bg-violet-600 px-4 text-sm font-medium text-white shadow-[0_1px_2px_rgba(0,0,0,0.04),0_4px_12px_-4px_rgba(124,58,237,0.5)] transition hover:bg-violet-700">
                                <UserPlus className="h-4 w-4" />
                                Sign up
                            </button>
                        </SignUpButton>
                    </SignedOut>
                    <SignedIn>
                        <button
                            onClick={() => router.push('/ask')}
                            aria-label="Ask AI"
                            className="group relative inline-flex h-9 items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3.5 text-sm font-medium text-violet-700 transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-[#1C1C22] dark:text-violet-300 dark:hover:border-zinc-600 dark:hover:bg-zinc-800"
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