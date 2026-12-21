const palette = ["#5b62ec", "#d96b3f", "#4a8f6a", "#b58220", "#7a4ec2", "#2f7796"];

function hashColor(name: string) {
    let hash = 0;

    for (let index = 0; index < name.length; index += 1) {
        hash = (hash * 31 + name.charCodeAt(index)) >>> 0;
    }

    return palette[hash % palette.length];
}

function getInitials(name: string) {
    return name
        .split(/\s+/)
        .map((part) => part[0])
        .filter(Boolean)
        .slice(0, 2)
        .join("")
        .toUpperCase();
}

type BaseProps = {
    name: string;
    size?: number;
    imageUrl?: string | null;
    color?: string;
    className?: string;
};

export function Avatar({name, size = 36, imageUrl, color, className = ""}: BaseProps) {
    const background = imageUrl ? undefined : color ?? hashColor(name);

    return (
        <span
            className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-cover bg-center font-semibold text-white ${className}`}
            style={{
                width: size,
                height: size,
                fontSize: Math.round(size * 0.36),
                backgroundColor: background,
                backgroundImage: imageUrl ? `url(${imageUrl})` : undefined,
            }}
            title={name}
        >
            {!imageUrl && getInitials(name)}
        </span>
    );
}

export function SquareAvatar({name, size = 112, imageUrl, color, className = ""}: BaseProps) {
    const background = imageUrl ? undefined : color ?? hashColor(name);

    return (
        <span
            className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-am-lg bg-cover bg-center font-bold text-white shadow-am-2 ${className}`}
            style={{
                width: size,
                height: size,
                fontSize: Math.round(size * 0.36),
                backgroundColor: background,
                backgroundImage: imageUrl ? `url(${imageUrl})` : undefined,
            }}
            title={name}
        >
            {!imageUrl && getInitials(name)}
        </span>
    );
}
