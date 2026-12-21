import Link from "next/link";
import Image from "next/image";
import {ProfileMenu} from "@/features/auth/components/ProfileMenu";
import HeaderNav from "@/components/HeaderNav";
import SearchBar from "@/features/search/components/SearchBar";
import {getCurrentUser} from "@/lib/auth";
import {buttonClasses} from "@/components/ui/button";
import {UserPlusIcon} from "@/components/ui/icons";
import NotificationBell from "@/features/notifications/components/NotificationBell";
import {getUnreadCount} from "@/features/notifications/data/notifications";

const iconButtonClasses =
    "inline-flex h-9 w-9 items-center justify-center rounded-am-sm text-am-header-ink transition hover:bg-white/10";

export default async function Header() {
    const user = await getCurrentUser();
    const unreadCount = user ? await getUnreadCount(user.id) : 0;

    return (
        <header className="relative z-40 border-b border-black/40 bg-am-header text-am-header-ink shadow-sm sm:fixed sm:inset-x-0 sm:top-0">
            <div className="mx-auto flex h-12 max-w-7xl items-center gap-2 sm:gap-4 sm:px-6 lg:px-8">
                <Link aria-label="AniMan — головна" className="inline-flex shrink-0 items-center" href="/">
                    <Image
                        alt="AniMan"
                        height={100}
                        loading="eager"
                        src="/static/logo_white.png"
                        style={{width: 92, height: "auto"}}
                        width={200}
                    />
                </Link>

                <HeaderNav />

                <SearchBar />

                <div className="flex items-center gap-1 lg:border-l lg:border-white/10 lg:pl-3">
                    {user ? (
                        <>
                            {/* Повідомлення тимчасово приховано — сторінки /message ще немає:
                            <span className="hidden items-center gap-1 sm:inline-flex">
                                <Link aria-label="Повідомлення" className={iconButtonClasses} href="/message">
                                    <MailIcon size={17} />
                                </Link>
                            </span> */}
                            <NotificationBell count={unreadCount} />
                            <ProfileMenu imageUrl={user.imageUrl} capabilities={user.capabilities} nickname={user.nickname} />
                        </>
                    ) : (
                        <>
                            <Link aria-label="Увійти" className={`${iconButtonClasses} sm:hidden`} href="/auth/login">
                                <UserPlusIcon size={18} />
                            </Link>
                            <span className="hidden items-center gap-1 sm:flex">
                                <Link
                                    className="rounded-am-sm px-3 py-2 text-[13px] font-semibold text-am-header-ink transition hover:bg-white/10"
                                    href="/auth/login"
                                >
                                    Увійти
                                </Link>
                                <Link className={buttonClasses({variant: "primary", size: "sm"})} href="/auth/register">
                                    Реєстрація
                                </Link>
                            </span>
                        </>
                    )}
                </div>
            </div>
        </header>
    );
}
