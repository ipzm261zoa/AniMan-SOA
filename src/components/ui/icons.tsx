type IconProps = {
    className?: string;
    size?: number;
};

function base(size: number) {
    return {
        width: size,
        height: size,
        viewBox: "0 0 24 24",
        "aria-hidden": true,
    };
}

export function MenuIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
    );
}

export function PlusIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
        </svg>
    );
}

export function CheckIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <path d="m5 12 5 5L20 7" />
        </svg>
    );
}

export function InfoIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-5M12 8h.01" />
        </svg>
    );
}

export function ChevronLeftIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <path d="m15 6-6 6 6 6" />
        </svg>
    );
}

export function ChevronRightIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <path d="m9 6 6 6-6 6" />
        </svg>
    );
}

export function CaretDownIcon({className, size = 14}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
            <path d="m6 9 6 6 6-6" />
        </svg>
    );
}

export function SearchIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
        </svg>
    );
}

export function BellIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10 21a2 2 0 0 0 4 0" />
        </svg>
    );
}

export function MailIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="5" width="18" height="14" rx="2" />
            <path d="m3 7 9 6 9-6" />
        </svg>
    );
}

export function StarIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="currentColor">
            <path d="M12 2l2.9 6.6 7.1.7-5.3 4.9 1.5 7L12 17.8 5.8 21.2l1.5-7L2 9.3l7.1-.7L12 2z" />
        </svg>
    );
}

export function HeartIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 1 0-7.1 7.1L12 21l8.8-8.3a5 5 0 0 0 0-7.1z" />
        </svg>
    );
}

export function ReplyIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 17 4 12l5-5" />
            <path d="M4 12h11a5 5 0 0 1 5 5v2" />
        </svg>
    );
}

export function MoreIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="currentColor">
            <circle cx="5" cy="12" r="1.6" />
            <circle cx="12" cy="12" r="1.6" />
            <circle cx="19" cy="12" r="1.6" />
        </svg>
    );
}

export function CloseIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
            <path d="m6 6 12 12M18 6 6 18" />
        </svg>
    );
}

export function EditIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
        </svg>
    );
}

export function TrashIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            <path d="m19 6-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
        </svg>
    );
}

export function UploadIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 16V4M7 9l5-5 5 5" />
            <path d="M5 20h14" />
        </svg>
    );
}

export function FilterIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 5h16M7 12h10M10 19h4" />
        </svg>
    );
}

export function SettingsIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M4 7h7M15 7h5M4 12h12M4 17h3M11 17h9" />
            <circle cx="13" cy="7" r="2" />
            <circle cx="18" cy="12" r="2" />
            <circle cx="9" cy="17" r="2" />
        </svg>
    );
}

export function BookmarkIcon({className, size = 14}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 21V5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v16l7-4 7 4z" />
        </svg>
    );
}

export function PlayIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="currentColor">
            <path d="M7 4v16l13-8z" />
        </svg>
    );
}

export function PauseIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="currentColor">
            <path d="M7 5h3v14H7zM14 5h3v14h-3z" />
        </svg>
    );
}

export function RefreshIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 12a9 9 0 1 1-2.64-6.36" />
            <path d="M21 3v6h-6" />
        </svg>
    );
}

export function LinkIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 1 0-7-7l-1 1" />
            <path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 1 0 7 7l1-1" />
        </svg>
    );
}

export function ExternalLinkIcon({className, size = 14}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M7 17 17 7M9 7h8v8" />
        </svg>
    );
}

export function UserIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
        </svg>
    );
}

export function UserPlusIcon({className, size = 16}: IconProps) {
    return (
        <svg {...base(size)} className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <circle cx="9" cy="8" r="4" />
            <path d="M2.5 21c1.3-3.6 3.8-5.5 6.5-5.5 1 0 2 .25 2.9.7" />
            <path d="M19 14v6M16 17h6" />
        </svg>
    );
}
