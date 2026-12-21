import Image from "next/image";
import Link from "next/link";
import type {CompanyPoster} from "@/features/company/helpers/companyList";
import {getImageSrc, getMediaTitle} from "@/lib/helpers/display";

type Props = {
    href: string;
    name: string;
    subtitle: string;
    mediaType: "anime" | "manga";
    logoUrl?: string | null;
    posters: CompanyPoster[];
};

// Рядок компанії на всю ширину: лого + назва ведуть на компанію; постери — посилання на твори.
// При наведенні постер збільшується вниз (origin-top, щоб не лізти в шапку), а під ним — білий блок із назвою.
export default function CompanyRow({href, name, subtitle, mediaType, logoUrl, posters}: Props) {
    return (
        <div className="flex items-center gap-4 rounded-am-md border border-am-border bg-am-surface p-3 transition hover:border-am-primary hover:shadow-am-1">
            <Link className="group flex min-w-0 flex-1 items-center gap-4" href={href}>
                <span className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-am-md border border-am-border bg-am-surface-2 text-xl font-bold text-am-ink-3">
                    {logoUrl ? (
                        <Image alt="" className="object-contain p-1" fill sizes="56px" src={logoUrl} />
                    ) : (
                        name.charAt(0).toUpperCase()
                    )}
                </span>
                <div className="min-w-0">
                    <div className="truncate text-base font-semibold text-am-ink transition group-hover:text-am-primary-ink">{name}</div>
                    <div className="mt-0.5 text-xs text-am-ink-3">{subtitle}</div>
                </div>
            </Link>

            {posters.length > 0 && (
                <div className="hidden shrink-0 items-center gap-2 sm:flex">
                    {posters.slice(0, 7).map((poster, index) => {
                        const visibility = index < 3 ? "block" : index < 5 ? "hidden lg:block" : "hidden xl:block";
                        const title = getMediaTitle(poster);
                        return (
                            <Link
                                aria-label={title}
                                className={`group/card relative ${visibility} aspect-2/3 w-14 shrink-0 origin-right transition duration-200 hover:z-50 hover:scale-[3]`}
                                href={`/${mediaType}/${poster.id}`}
                                key={poster.id}
                            >
                                <span className="absolute inset-0 overflow-hidden rounded-am-sm bg-am-surface-2 transition-[border-radius] duration-200 group-hover/card:rounded-none">
                                    <Image
                                        alt={title}
                                        className="object-cover"
                                        fill
                                        loading="lazy"
                                        sizes="126px"
                                        src={getImageSrc(poster)}
                                    />
                                </span>
                                <span className="pointer-events-none absolute inset-x-0 top-full break-words border border-am-border bg-white px-1 py-1 text-left text-[5px] font-semibold leading-snug text-am-ink opacity-0 transition-opacity duration-200 group-hover/card:opacity-100">
                                    {title}
                                </span>
                            </Link>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
