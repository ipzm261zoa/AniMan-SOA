"use client";

import {useCallback, useMemo, useState} from "react";
import SearchPickerResult from "@/components/form/SearchPickerResult";
import SelectedPickerItem from "@/components/form/SelectedPickerItem";
import {MediaPeopleOption, MediaPeopleSelection} from "@/types/form/mediaPeople";
import {useDebouncedSearch} from "@/hooks/useDebouncedSearch";
import {ROLE_TYPE_ORDER, roleTypeLabel, type RoleType} from "@/features/people/data/roleMapping";

type Props = {
    value: MediaPeopleSelection[];
    onChange: (people: MediaPeopleSelection[]) => void;
    categories?: RoleType[];
    defaultCategory?: RoleType;
};

type GroupedSelection = {
    peopleId: number;
    people: MediaPeopleOption;
    rows: Array<{
        index: number;
        item: MediaPeopleSelection;
    }>;
};

// Категорійна форма: роль людини = roleType-категорія, показуємо українські чекбокси.
function hasCategory(rows: GroupedSelection["rows"], category: RoleType) {
    return rows.some(({item}) => item.roleType === category);
}

// Пошук + скрол по ролях (як у фільтрах) — замість довгого списку чекбоксів.
function PersonRoleSelect({
    categories,
    isChecked,
    onToggle,
}: {
    categories: RoleType[];
    isChecked: (category: RoleType) => boolean;
    onToggle: (category: RoleType) => void;
}) {
    const [term, setTerm] = useState("");
    const query = term.trim().toLowerCase();

    return (
        <div>
            <input
                className="input w-full"
                onChange={(event) => setTerm(event.target.value)}
                placeholder="Пошук ролі…"
                type="text"
                value={term}
            />
            <div className="mt-1 grid max-h-40 gap-0.5 overflow-y-auto rounded-[3px] border border-gray-200 p-1">
                {categories.map((category) => {
                    const visible = !query || roleTypeLabel(category).toLowerCase().includes(query);

                    return (
                        <label
                            className={`flex min-h-8 cursor-pointer items-center gap-2 px-1 text-sm hover:bg-gray-50 ${visible ? "" : "hidden"}`}
                            key={category}
                        >
                            <input
                                checked={isChecked(category)}
                                className="h-4 w-4 shrink-0"
                                onChange={() => onToggle(category)}
                                type="checkbox"
                            />
                            <span>{roleTypeLabel(category)}</span>
                        </label>
                    );
                })}
                {categories.length === 0 && <span className="px-1 py-1 text-sm text-gray-500">Немає ролей</span>}
            </div>
        </div>
    );
}

export default function PeoplePicker({
    value,
    onChange,
    categories = [],
    defaultCategory = "OTHER",
}: Props) {
    const groupedValue = useMemo(() => {
        const groups = new Map<number, GroupedSelection>();

        value.forEach((item, index) => {
            const group = groups.get(item.peopleId);

            if (group) {
                group.rows.push({index, item});
                return;
            }

            groups.set(item.peopleId, {
                peopleId: item.peopleId,
                people: item.people,
                rows: [{index, item}],
            });
        });

        return [...groups.values()];
    }, [value]);

    const selectedPeopleIds = useMemo(() => (
        new Set(groupedValue.map((group) => group.peopleId))
    ), [groupedValue]);
    const getSearchUrl = useCallback((query: string) => (
        `/api/people/search?q=${encodeURIComponent(query)}`
    ), []);
    const parseSearchResults = useCallback((data: MediaPeopleOption[]) => data, []);
    const getSearchError = useCallback(() => "Не вдалося знайти людей", []);
    const {
        canSearch,
        clearSearch,
        error,
        loading,
        query,
        results,
        setQuery,
    } = useDebouncedSearch<MediaPeopleOption[], MediaPeopleOption>({
        getErrorMessage: getSearchError,
        getUrl: getSearchUrl,
        parseResults: parseSearchResults,
    });

    const addPerson = (person: MediaPeopleOption) => {
        if (selectedPeopleIds.has(person.id)) {
            return;
        }

        onChange([
            ...value,
            {
                people: person,
                peopleId: person.id,
                roleType: defaultCategory,
                note: null,
            },
        ]);
        clearSearch();
    };

    const removePerson = (peopleId: number) => {
        onChange(value.filter((item) => item.peopleId !== peopleId));
    };

    const toggleCategory = (group: GroupedSelection, category: RoleType) => {
        if (hasCategory(group.rows, category)) {
            const removeIndexes = new Set(
                group.rows
                    .filter(({item}) => item.roleType === category)
                    .map(({index}) => index),
            );
            onChange(value.filter((_, index) => !removeIndexes.has(index)));
            return;
        }

        onChange([
            ...value,
            {
                people: group.people,
                peopleId: group.peopleId,
                roleType: category,
                note: group.rows[0]?.item.note ?? null,
            },
        ]);
    };

    const updateNote = (peopleId: number, note: string) => {
        onChange(value.map((item) => (
            item.peopleId === peopleId
                ? {...item, note}
                : item
        )));
    };

    return (
        <div className="flex flex-col gap-3">
            <div>
                <label htmlFor="peopleSearch">Пошук людей: </label>
                <input
                    id="peopleSearch"
                    className="input"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Hayao Miyazaki, Takehiko Inoue..."
                />
            </div>

            {canSearch && loading && <p className="text-sm text-gray-500">Пошук...</p>}
            {canSearch && error && <p className="text-sm text-red-600">{error}</p>}

            {canSearch && results.length > 0 && (
                <div className="max-h-65 overflow-y-auto border border-gray-200 bg-white">
                    {results.map((person) => {
                        const isSelected = selectedPeopleIds.has(person.id);

                        return (
                            <SearchPickerResult
                                disabledLabel="Вже додано"
                                entity={person}
                                fallbackName="Людина"
                                isSelected={isSelected}
                                key={person.id}
                                onSelect={addPerson}
                            />
                        );
                    })}
                </div>
            )}

            <div className="flex flex-col gap-2">
                {groupedValue.length > 0 ? (
                    groupedValue.map((group) => {
                        // Налаштовані категорії + ті, що вже є в людини, у канонічному порядку.
                        const shownCategories = ROLE_TYPE_ORDER.filter(
                            (category) => categories.includes(category) || hasCategory(group.rows, category),
                        );
                        const note = group.rows[0]?.item.note ?? "";

                        return (
                            <SelectedPickerItem
                                entity={group.people}
                                fallbackName="Людина"
                                key={group.peopleId}
                                onRemove={() => removePerson(group.peopleId)}
                            >
                                <PersonRoleSelect
                                    categories={shownCategories}
                                    isChecked={(category) => hasCategory(group.rows, category)}
                                    onToggle={(category) => toggleCategory(group, category)}
                                />
                                <textarea
                                    className="input mt-2 w-full resize-y rounded-[3px] min-h-[48] max-h-[120]"
                                    placeholder="Примітка"
                                    value={note}
                                    onChange={(event) => updateNote(group.peopleId, event.target.value)}
                                />
                            </SelectedPickerItem>
                        );
                    })
                ) : (
                    <p className="text-sm text-gray-500">Люди ще не вибрані.</p>
                )}
            </div>
        </div>
    );
}
