import Card from "@/components/media/Card";
import {roleTypeLabel, type RoleType} from "@/features/people/data/roleMapping";

type Work = {
    id: number;
    titleUa: string | null;
    titleRomaji: string;
    imageUrl: string | null;
    kind: string;
    dateRelease: Date | null;
};

export type WorkItem = {
    target: Work;
    roleTypes?: RoleType[];
};

export default function WorksGrid({items, type, emptyText}: {items: WorkItem[]; type: "anime" | "manga"; emptyText: string}) {
    if (items.length === 0) {
        return <p className="text-sm text-am-ink-3">{emptyText}</p>;
    }

    return (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
            {items.map((item) => {
                const roles = item.roleTypes && item.roleTypes.length > 0
                    ? [...new Set(item.roleTypes.map((roleType) => roleTypeLabel(roleType)))].join(" · ")
                    : null;

                return (
                    <div className="min-w-0" key={item.target.id}>
                        <Card className="w-full" data={item.target} showYear={false} type={type} />
                        {roles && (
                            <p className="mt-1 truncate text-xs font-medium text-am-primary-ink" title={roles}>{roles}</p>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
