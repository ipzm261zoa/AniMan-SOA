import {ROLE_TYPE_ORDER, type RoleType} from "@/features/people/data/roleMapping";

type MediaPeopleInput = {
    peopleId?: unknown;
    roleType?: unknown;
    note?: unknown;
};

export type GroupedRoleRelation<TEntity> = {
    target: TEntity;
    roles: RoleType[];
};

function toCleanString(value: unknown) {
    return typeof value === "string" ? value.trim() : "";
}

function toRoleType(value: unknown): RoleType | null {
    return typeof value === "string" && (ROLE_TYPE_ORDER as string[]).includes(value) ? (value as RoleType) : null;
}

export function toMediaPeopleRelations(value: unknown) {
    if (!Array.isArray(value)) {
        return [];
    }

    // Ключ дедупу — (людина, категорія): один рядок на категорію в межах твору (новий PK).
    const selected = new Map<string, {peopleId: number; roleType: RoleType; note: string | null}>();

    for (const item of value) {
        if (!item || typeof item !== "object") continue;

        const {peopleId, roleType, note} = item as MediaPeopleInput;
        const parsedPeopleId = Number(peopleId);
        const cleanRoleType = toRoleType(roleType);

        if (!Number.isInteger(parsedPeopleId) || parsedPeopleId <= 0 || !cleanRoleType) continue;

        selected.set(`${parsedPeopleId}:${cleanRoleType}`, {
            peopleId: parsedPeopleId,
            roleType: cleanRoleType,
            note: toCleanString(note) || null,
        });
    }

    return [...selected.values()];
}

export function groupRoleRelationsById<TItem, TEntity>(
    items: TItem[],
    getId: (item: TItem) => number,
    getTarget: (item: TItem) => TEntity,
    getRoleType: (item: TItem) => RoleType,
) {
    const groups = new Map<number, GroupedRoleRelation<TEntity>>();

    for (const item of items) {
        const id = getId(item);
        const roleType = getRoleType(item);
        const group = groups.get(id);

        if (group) {
            if (!group.roles.includes(roleType)) {
                group.roles.push(roleType);
            }
            continue;
        }

        groups.set(id, {
            target: getTarget(item),
            roles: [roleType],
        });
    }

    return [...groups.values()];
}
