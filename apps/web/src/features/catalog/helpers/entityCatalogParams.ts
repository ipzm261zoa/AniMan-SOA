// Розбір query-параметрів для каталогів сутностей (персонажі / люди).
// Пошук + сортування + типи (мультивибір). Невідоме сортування -> "name".
export type EntityCatalogParams = {
    search: string;
    sort: string;
    types: string[];
};

export function parseEntityCatalogParams(
    sp: Record<string, string | string[] | undefined>,
    allowedSorts: string[] = ["name", "appearances", "works"],
): EntityCatalogParams {
    const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value) ?? "";
    const many = (value: string | string[] | undefined): string[] =>
        (Array.isArray(value) ? value : value ? [value] : []).map((item) => item.trim()).filter(Boolean);
    const sort = one(sp.sort).trim();

    return {
        search: one(sp.q).trim(),
        sort: allowedSorts.includes(sort) ? sort : "name",
        types: many(sp.type),
    };
}
