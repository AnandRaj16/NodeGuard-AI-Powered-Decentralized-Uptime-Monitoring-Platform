type SparklineProps = {
    /** Values in [0, 1]. One entry per sample, left-to-right oldest-to-newest. */
    values: number[];
    width?: number;
    height?: number;
    className?: string;
    /** Color of the line. Uses currentColor by default. */
    strokeClassName?: string;
    /** Color of the fill beneath the line. Uses currentColor at low opacity by default. */
    fillClassName?: string;
};

export function Sparkline({
    values,
    width = 96,
    height = 28,
    className = "",
    strokeClassName = "stroke-current",
    fillClassName = "fill-current",
}: SparklineProps) {
    if (values.length < 2) {
        return (
            <svg
                width={width}
                height={height}
                className={className}
                aria-hidden="true"
                viewBox={`0 0 ${width} ${height}`}
            >
                <line
                    x1={0}
                    y1={height - 2}
                    x2={width}
                    y2={height - 2}
                    className={strokeClassName}
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeDasharray="2 3"
                    opacity={0.35}
                />
            </svg>
        );
    }

    const padding = 2;
    const plotW = width - padding * 2;
    const plotH = height - padding * 2;
    const step = plotW / (values.length - 1);

    const points = values.map((v, i) => {
        const clamped = Math.max(0, Math.min(1, v));
        const x = padding + i * step;
        const y = padding + (1 - clamped) * plotH;
        return [x, y] as const;
    });

    const linePath = points
        .map(([x, y], i) => (i === 0 ? `M ${x} ${y}` : `L ${x} ${y}`))
        .join(" ");

    const areaPath = `${linePath} L ${points[points.length - 1][0]} ${height - padding} L ${points[0][0]} ${height - padding} Z`;

    return (
        <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            className={className}
            aria-hidden="true"
        >
            <path d={areaPath} className={fillClassName} opacity={0.12} />
            <path
                d={linePath}
                className={strokeClassName}
                strokeWidth={1.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
            />
        </svg>
    );
}
