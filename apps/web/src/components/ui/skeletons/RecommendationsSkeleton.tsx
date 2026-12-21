import {SkeletonBlock, SkeletonGrid} from "@/components/ui/StateBlocks";

// Скелетон сторінок рекомендацій (хаб/аніме/манга): хлібні крихти, шапка, статистика, сітка карток.
export default function RecommendationsSkeleton() {
    return (
        <main aria-busy="true" aria-label="Завантаження рекомендацій" className="grid gap-6">
            <SkeletonBlock className="h-4 w-56 max-w-full" />
            <div className="grid gap-2">
                <SkeletonBlock className="h-8 w-64 max-w-full" />
                <SkeletonBlock className="h-4 w-96 max-w-full" />
                <SkeletonBlock className="h-4 w-72 max-w-full" />
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {Array.from({length: 4}).map((_, index) => (
                    <div className="grid gap-2 rounded-am-md border border-am-border bg-am-surface p-4 shadow-am-1" key={index}>
                        <SkeletonBlock className="h-3 w-20" />
                        <SkeletonBlock className="h-6 w-12" />
                    </div>
                ))}
            </div>

            <SkeletonBlock className="h-11 w-full" />

            <SkeletonGrid count={12} />
        </main>
    );
}
