import Link from "next/link";

export type BreadcrumbItem = {
    label: string;
    href?: string;
};

export function Breadcrumbs({items}: {items: BreadcrumbItem[]}) {
    return (
        <nav aria-label="Breadcrumb" className="mb-3 text-sm text-am-ink-3">
            <ol className="flex flex-wrap items-center gap-2">
                {items.map((item, index) => {
                    const isLast = index === items.length - 1;

                    return (
                        <li className="flex items-center gap-2" key={`${item.label}-${index}`}>
                            {index > 0 && <span aria-hidden="true" className="text-am-ink-4">/</span>}
                            {item.href && !isLast ? (
                                <Link className="font-medium text-am-primary-ink hover:underline" href={item.href}>
                                    {item.label}
                                </Link>
                            ) : (
                                <span aria-current={isLast ? "page" : undefined} className="font-medium text-am-ink">
                                    {item.label}
                                </span>
                            )}
                        </li>
                    );
                })}
            </ol>
        </nav>
    );
}
