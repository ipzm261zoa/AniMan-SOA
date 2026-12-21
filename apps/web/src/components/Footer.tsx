import Link from "next/link";
import Image from "next/image";

const columns: {title: string; links: {label: string; href: string; disabled?: boolean}[]}[] = [
    {
        title: "Каталог",
        links: [
            {label: "Аніме", href: "/anime"},
            {label: "Манга", href: "/manga"},
            {label: "Персонажі", href: "/character"},
            {label: "Люди", href: "/people"},
        ],
    },
    {
        title: "Більше",
        links: [
            {label: "Студії", href: "/studio"},
            {label: "Видавництва", href: "/publisher"},
            {label: "Рекомендації", href: "/recommendations"},
        ],
    },
    // {
    //     title: "Проєкт",
    //     links: [
    //         {label: "Про AniMan", href: "/about", disabled: true},
    //         {label: "Підтримка", href: "/support", disabled: true},
    //         {label: "Карта сайту", href: "/sitemap", disabled: true},
    //     ],
    // },
];

export default function Footer() {
    return (
        <footer className="bg-am-header text-am-header-ink-dim">
            <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 sm:px-6 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr] lg:px-8">
                <div>
                    <Image
                        alt="AniMan"
                        height={100}
                        src="/static/logo_white.png"
                        style={{width: 92, height: "auto"}}
                        width={200}
                    />
                    <p className="mt-3 max-w-xs text-[12.5px] leading-6">
                        Україномовний каталог аніме та манги. Веди свій список, читай відгуки, ділись враженнями.
                    </p>
                </div>

                {columns.map((column) => (
                    <nav aria-label={column.title} key={column.title}>
                        <div className="mb-2.5 text-[11px] font-bold uppercase tracking-[0.1em] text-am-header-ink">
                            {column.title}
                        </div>
                        <ul className="grid gap-2">
                            {column.links.map((link) =>
                                link.disabled ? (
                                    <li key={link.href}>
                                        <span className="cursor-default text-[13px] opacity-50">{link.label}</span>
                                    </li>
                                ) : (
                                    <li key={link.href}>
                                        <Link className="text-[13px] transition hover:text-am-header-ink" href={link.href}>
                                            {link.label}
                                        </Link>
                                    </li>
                                ),
                            )}
                        </ul>
                    </nav>
                ))}
            </div>

            <div className="border-t border-white/10">
                <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-2 px-4 py-3.5 text-xs sm:px-6 lg:px-8">
                    <span>© {new Date().getFullYear()} AniMan · Дипломний проєкт</span>
                    <span>Зроблено з ♥ в Україні</span>
                </div>
            </div>
        </footer>
    );
}
