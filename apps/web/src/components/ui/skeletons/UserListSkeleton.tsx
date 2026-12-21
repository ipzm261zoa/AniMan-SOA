import {SkeletonBlock} from "@/components/ui/StateBlocks";

// Скелетон списку аніме/манги користувача: хлібні крихти, шапка, тулбар, фільтри та групи рядків.
export default function UserListSkeleton() {
    return (
        <section aria-busy="true" aria-label="Завантаження списку" className="grid gap-5">
            <SkeletonBlock className="h-4 w-64 max-w-full" />
            <div className="grid gap-2">
                <SkeletonBlock className="h-8 w-72 max-w-full" />
                <SkeletonBlock className="h-4 w-28" />
            </div>

            <div className="grid gap-4">
                <SkeletonBlock className="h-10 w-full" />
                <div className="grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:items-start">
                    <aside className="hidden gap-3 lg:grid">
                        <SkeletonBlock className="h-10 w-full" />
                        <SkeletonBlock className="h-44 w-full" />
                        <SkeletonBlock className="h-28 w-full" />
                    </aside>
                    <div className="grid min-w-0 gap-5">
                        {Array.from({length: 2}).map((_, group) => (
                            <div className="grid gap-2.5" key={group}>
                                <SkeletonBlock className="h-7 w-44" />
                                {Array.from({length: 4}).map((_, row) => (
                                    <div className="flex items-center gap-3 rounded-am-md border border-am-border bg-am-surface p-2.5" key={row}>
                                        <SkeletonBlock className="aspect-2/3 w-10 shrink-0 rounded-am-sm" />
                                        <div className="grid min-w-0 flex-1 gap-2">
                                            <SkeletonBlock className="h-4 w-2/3 max-w-xs" />
                                            <SkeletonBlock className="h-3 w-1/3 max-w-[8rem]" />
                                        </div>
                                        <SkeletonBlock className="h-6 w-12 shrink-0" />
                                    </div>
                                ))}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </section>
    );
}
