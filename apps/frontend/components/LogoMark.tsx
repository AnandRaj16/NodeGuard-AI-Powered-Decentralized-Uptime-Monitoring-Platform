type LogoMarkProps = {
    className?: string;
};

export function LogoMark({ className = "h-7 w-7" }: LogoMarkProps) {
    return (
        <svg
            viewBox="0 0 28 28"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className={className}
            aria-hidden="true"
        >
            <path
                d="M14 2.5 L4.5 6 V14 C4.5 19.5 9 23.5 14 24.5 C19 23.5 23.5 19.5 23.5 14 V6 L14 2.5 Z"
                fill="currentColor"
                fillOpacity="0.08"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
            />
            <path
                d="M7.5 14 L10.25 14 L11.75 10.75 L14 17.5 L15.75 12.75 L17 14 L20.5 14"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
}
