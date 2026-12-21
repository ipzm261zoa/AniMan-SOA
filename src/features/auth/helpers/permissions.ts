// Чистий модуль RBAC: ролі → можливості. Без Node-залежностей (edge-safe для middleware).

export const CAPABILITIES = [
    "content.create",
    "content.edit",
    "content.delete",
    "community.moderate",
    "suggestions.moderate",
    "announcements.manage",
    "media.audit",
] as const;

export type Capability = (typeof CAPABILITIES)[number];

// Звичайний користувач — без жодної можливості. moderator визначено на виріст
// (засіваємо лише user + admin), admin отримує всі можливості.
export const ROLE_CAPABILITIES: Record<string, Capability[]> = {
    user: [],
    moderator: ["content.create", "content.edit", "community.moderate", "suggestions.moderate", "media.audit"],
    admin: [...CAPABILITIES],
};

// Об'єднання можливостей усіх ролей користувача.
export function getCapabilities(roles: string[]): Capability[] {
    const set = new Set<Capability>();

    for (const role of roles) {
        for (const capability of ROLE_CAPABILITIES[role] ?? []) {
            set.add(capability);
        }
    }

    return [...set];
}

export function can(capabilities: Capability[] | undefined, capability: Capability): boolean {
    return !!capabilities?.includes(capability);
}
