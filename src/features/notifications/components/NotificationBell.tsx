import Link from "next/link";
import {BellIcon} from "@/components/ui/icons";

const iconButtonClasses =
    "inline-flex h-9 w-9 items-center justify-center rounded-am-sm text-am-header-ink transition hover:bg-white/10";

export default function NotificationBell({count}: {count: number}) {
    return (
        <Link aria-label="Сповіщення" className={`relative ${iconButtonClasses}`} href="/notifications">
            <BellIcon size={17} />
            {count > 0 && (
                <span className="absolute -right-0.5 -top-0.5 inline-flex min-w-4 items-center justify-center rounded-full bg-am-danger px-1 text-[10px] font-bold leading-4 text-white">
                    {count > 99 ? "99+" : count}
                </span>
            )}
        </Link>
    );
}
