import {SkeletonBlock} from "@/components/ui/StateBlocks";

// Скелетон сторінки сповіщень: заголовок з діями, вкладки та картки сповіщень.
export default function NotificationsSkeleton() {
    return (
        <div aria-busy="true" aria-label="Завантаження сповіщень" className="grid gap-4">
            <div className="flex items-center justify-between gap-2">
                <SkeletonBlock className="h-6 w-40" />
                <div className="flex gap-3">
                    <SkeletonBlock className="h-4 w-24" />
                    <SkeletonBlock className="h-4 w-20" />
                </div>
            </div>

            <div className="flex gap-3 border-b border-am-border pb-2.5">
                {Array.from({length: 4}).map((_, index) => (
                    <SkeletonBlock className="h-6 w-20" key={index} />
                ))}
            </div>

            <div className="grid gap-2">
                {Array.from({length: 6}).map((_, index) => (
                    <div className="flex items-center gap-3 rounded-am-md border border-am-border bg-am-surface p-3" key={index}>
                        <SkeletonBlock className="aspect-2/3 w-12 shrink-0 rounded-am-sm" />
                        <div className="grid min-w-0 flex-1 gap-2">
                            <SkeletonBlock className="h-4 w-3/4 max-w-md" />
                            <SkeletonBlock className="h-3 w-1/2 max-w-xs" />
                        </div>
                        <SkeletonBlock className="h-3 w-16 shrink-0" />
                    </div>
                ))}
            </div>
        </div>
    );
}
