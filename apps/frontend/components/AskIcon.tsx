"use client";

import * as React from "react";

type AskIconProps = {
    size?: number;
    className?: string;
};

export function AskIcon({ size = 18, className }: AskIconProps) {
    const gid = React.useId();
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={className}
            aria-hidden="true"
        >
            <defs>
                <linearGradient id={`ask-grad-${gid}`} x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
                    <stop offset="0%" stopColor="#A78BFA" />
                    <stop offset="55%" stopColor="#7C3AED" />
                    <stop offset="100%" stopColor="#4F46E5" />
                </linearGradient>
            </defs>

            <path
                d="M13 2
                   C 13 7.5, 14.5 9, 20 10
                   C 14.5 11, 13 12.5, 12 19
                   C 11 12.5, 9.5 11, 4 10
                   C 9.5 9, 11 7.5, 13 2 Z"
                fill={`url(#ask-grad-${gid})`}
            />

            <path
                d="M18.5 14
                   C 18.8 16.2, 19.4 16.8, 21.5 17.2
                   C 19.4 17.6, 18.8 18.2, 18.5 20.5
                   C 18.2 18.2, 17.6 17.6, 15.5 17.2
                   C 17.6 16.8, 18.2 16.2, 18.5 14 Z"
                fill={`url(#ask-grad-${gid})`}
                opacity="0.9"
            />
        </svg>
    );
}
