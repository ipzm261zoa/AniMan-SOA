'use client';

import {useCallback, useMemo} from "react";
import SearchPickerResult from "@/components/form/SearchPickerResult";
import SelectedPickerItem from "@/components/form/SelectedPickerItem";
import {
    MediaCharacterOption,
    MediaCharacterRole,
    MediaCharacterSelection
} from "@/types/form/mediaCharacter";
import {useDebouncedSearch} from "@/hooks/useDebouncedSearch";

const ROLE_OPTIONS: MediaCharacterRole[] = ["Головна", "Другорядна"];

type Props = {
    value: MediaCharacterSelection[];
    onChange: (characters: MediaCharacterSelection[]) => void;
};

type SearchResponse = {
    characters?: MediaCharacterOption[];
};

export default function CharacterPicker({value, onChange}: Props) {
    const selectedIds = useMemo(() => new Set(value.map((item) => item.characterId)), [value]);
    const getSearchUrl = useCallback((query: string) => (
        `/api/character/search?q=${encodeURIComponent(query)}`
    ), []);
    const parseSearchResults = useCallback((data: SearchResponse) => data.characters ?? [], []);
    const getSearchError = useCallback(() => "Не вдалося знайти персонажів", []);
    const {
        canSearch,
        clearSearch,
        error,
        loading,
        query,
        results,
        setQuery,
    } = useDebouncedSearch<SearchResponse, MediaCharacterOption>({
        getErrorMessage: getSearchError,
        getUrl: getSearchUrl,
        parseResults: parseSearchResults,
    });

    const addCharacter = (character: MediaCharacterOption) => {
        if (selectedIds.has(character.id)) return;

        onChange([
            ...value,
            {
                character,
                characterId: character.id,
                role: "Головна",
            },
        ]);
        clearSearch();
    };

    const removeCharacter = (characterId: number) => {
        onChange(value.filter((item) => item.characterId !== characterId));
    };

    const updateRole = (characterId: number, role: MediaCharacterRole) => {
        onChange(value.map((item) => (
            item.characterId === characterId
                ? {...item, role}
                : item
        )));
    };
    return (
        <div className="flex flex-col gap-3">
            <div>
                <label htmlFor="characterSearch">Пошук персонажа: </label>
                <input
                    id="characterSearch"
                    className="input"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Spike, Спайк..."
                />
            </div>

            {canSearch && loading && <p className="text-sm text-gray-500">Пошук...</p>}
            {canSearch && error && <p className="text-sm text-red-600">{error}</p>}

            {canSearch && results.length > 0 && (
                <div className="max-h-65 overflow-y-auto border border-gray-200 bg-white">
                    {results.map((character) => {
                        const isSelected = selectedIds.has(character.id);

                        return (
                            <SearchPickerResult
                                disabledLabel="Додано"
                                entity={character}
                                fallbackName="Персонаж"
                                isSelected={isSelected}
                                key={character.id}
                                onSelect={addCharacter}
                            />
                        );
                    })}
                </div>
            )}

            <div className="flex flex-col gap-2">
                {value.length > 0 ? (
                    value.map((item) => (
                        <SelectedPickerItem
                            entity={item.character}
                            fallbackName="Персонаж"
                            key={item.characterId}
                            onRemove={() => removeCharacter(item.characterId)}
                        >
                            <select
                                className="mt-1 min-h-8 w-full border border-gray-300 bg-white px-2 text-sm"
                                value={item.role}
                                onChange={(event) => updateRole(item.characterId, event.target.value as MediaCharacterRole)}
                            >
                                {ROLE_OPTIONS.map((role) => (
                                    <option key={role} value={role}>{role}</option>
                                ))}
                            </select>
                        </SelectedPickerItem>
                    ))
                ) : (
                    <p className="text-sm text-gray-500">Персонажі ще не вибрані.</p>
                )}
            </div>
        </div>
    );
}
