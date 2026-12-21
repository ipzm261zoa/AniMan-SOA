import {SkeletonBlock} from "@/components/ui/StateBlocks";

function PosterRow() {
    return (
        <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
            {Array.from({length: 6}).map((_, index) => (
                <div className="grid gap-1.5" key={index}>
                    <SkeletonBlock className="aspect-2/3 w-full rounded-am-md" />
                    <SkeletonBlock className="h-3 w-4/5" />
                </div>
            ))}
        </div>
    );
}

function SectionCard() {
    return (
        <div className="grid gap-4 rounded-am-md border border-am-border bg-am-surface p-5 shadow-am-1">
            <div className="flex items-center justify-between gap-3">
                <SkeletonBlock className="h-5 w-44 max-w-[60%]" />
                <SkeletonBlock className="h-4 w-24" />
            </div>
            <PosterRow />
        </div>
    );
}

// Скелетон головної сторінки: шапка з датою, основна колонка з добірками та бічна панель.
export default function HomeSkeleton() {
    return (
        <main aria-busy="true" aria-label="Завантаження головної" className="grid gap-6">
            <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="grid gap-2">
                    <SkeletonBlock className="h-3 w-32" />
                    <SkeletonBlock className="h-7 w-64 max-w-full" />
                </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start">
                <div className="grid min-w-0 gap-5">
                    <SectionCard />
                    <SectionCard />
                    <SectionCard />
                </div>
                <div className="grid gap-3 rounded-am-md border border-am-border bg-am-surface p-5 shadow-am-1">
                    <SkeletonBlock className="h-5 w-32" />
                    <SkeletonBlock className="h-4 w-full" />
                    <SkeletonBlock className="h-4 w-5/6" />
                    <SkeletonBlock className="h-28 w-full rounded-am-md" />
                    <SkeletonBlock className="h-28 w-full rounded-am-md" />
                </div>
            </div>
        </main>
    );
}
