export type AiUser = { id: string } | null;

export function canUseAiSearch(user: AiUser): boolean {
    return Boolean(user);
}
