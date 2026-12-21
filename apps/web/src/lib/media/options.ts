export type SelectOption = {
    label: string;
    value: string;
};

export const ANIME_RATING_OPTIONS: SelectOption[] = [
    {value: "G", label: "G (Дитячий)"},
    {value: "PG", label: "PG (До 13 років)"},
    {value: "PG-13", label: "PG-13 (13+)"},
    {value: "R-17", label: "R-17 (17+)"},
    {value: "R+", label: "R+ (18+)"},
    {value: "Rx", label: "Rx"},
];

export const ANIME_STATUS_OPTIONS: SelectOption[] = [
    {value: "Виходить", label: "Виходить"},
    {value: "Релізовано", label: "Релізовано"},
    {value: "Анонсовано", label: "Анонсовано"},
];

export const ANIME_KIND_OPTIONS: SelectOption[] = [
    {value: "ТБ-серіал", label: "ТБ-серіал"},
    {value: "Фільм", label: "Фільм"},
    {value: "OVA", label: "OVA"},
    {value: "ONA", label: "ONA"},
];

export const MANGA_STATUS_OPTIONS: SelectOption[] = [
    {value: "Анонсовано", label: "Анонсовано"},
    {value: "Випускається", label: "Випускається"},
    {value: "Видано", label: "Видано"},
    {value: "Призупинено", label: "Призупинено"},
    {value: "Припинено", label: "Припинено"},
];

export const MANGA_KIND_OPTIONS: SelectOption[] = [
    {value: "Манга", label: "Манга"},
    {value: "Манхва", label: "Манхва"},
    {value: "Маньхуа", label: "Маньхуа"},
    {value: "Ваншот", label: "Ваншот"},
    {value: "Додзінсі", label: "Додзінсі"},
];
