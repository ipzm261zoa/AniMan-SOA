export type StatusSegment = {
    label: string;
    value: number;
    color: string;
};

export function StatusBar({
    segments,
    height = 8,
    className = "",
}: {
    segments: StatusSegment[];
    height?: number;
    className?: string;
}) {
    const total = segments.reduce((sum, segment) => sum + segment.value, 0) || 1;

    return (
        <div className={`flex w-full overflow-hidden rounded-full bg-am-surface-2 ${className}`} style={{height}}>
            {segments.map((segment) =>
                segment.value > 0 ? (
                    <div
                        key={segment.label}
                        style={{width: `${(segment.value / total) * 100}%`, backgroundColor: segment.color}}
                        title={`${segment.label}: ${segment.value}`}
                    />
                ) : null,
            )}
        </div>
    );
}
