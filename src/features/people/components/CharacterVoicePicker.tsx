"use client";

import {useCallback, useMemo} from "react";
import SearchPickerResult from "@/components/form/SearchPickerResult";
import SelectedPickerItem from "@/components/form/SelectedPickerItem";
import {useDebouncedSearch} from "@/hooks/useDebouncedSearch";
import {CharacterVoiceSelection} from "@/types/form/characterVoice";
import {MediaPeopleOption} from "@/types/form/mediaPeople";

const LANGUAGE_OPTIONS = ["Японська", "Англійська", "Українська", "Корейська", "Китайська"];

type Props = {
    value: CharacterVoiceSelection[];
    onChange: (voices: CharacterVoiceSelection[]) => void;
};

export default function CharacterVoicePicker({value, onChange}: Props) {
    const selectedIds = useMemo(() => new Set(value.map((item) => item.peopleId)), [value]);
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
        if (selectedIds.has(person.id)) return;

        onChange([
            ...value,
            {
                people: person,
                peopleId: person.id,
                language: LANGUAGE_OPTIONS[0],
                note: null,
            },
        ]);
        clearSearch();
    };

    const removePerson = (peopleId: number) => {
        onChange(value.filter((item) => item.peopleId !== peopleId));
    };

    const updateVoice = (peopleId: number, data: Partial<Pick<CharacterVoiceSelection, "language" | "note">>) => {
        onChange(value.map((item) => (
            item.peopleId === peopleId
                ? {...item, ...data}
                : item
        )));
    };

    return (
        <div className="flex flex-col gap-3">
            <div>
                <label htmlFor="voicePeopleSearch">Пошук людини: </label>
                <input
                    id="voicePeopleSearch"
                    className="input"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Junichi Suwabe, Kenjiro Tsuda..."
                />
            </div>

            {canSearch && loading && <p className="text-sm text-gray-500">Пошук...</p>}
            {canSearch && error && <p className="text-sm text-red-600">{error}</p>}

            {canSearch && results.length > 0 && (
                <div className="max-h-65 overflow-y-auto border border-gray-200 bg-white">
                    {results.map((person) => {
                        const isSelected = selectedIds.has(person.id);

                        return (
                            <SearchPickerResult
                                disabledLabel="Додано"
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
                {value.length > 0 ? (
                    value.map((item) => {
                        const languageOptions = item.language && !LANGUAGE_OPTIONS.includes(item.language)
                            ? [...LANGUAGE_OPTIONS, item.language]
                            : LANGUAGE_OPTIONS;

                        return (
                            <SelectedPickerItem
                                entity={item.people}
                                fallbackName="Людина"
                                key={item.peopleId}
                                onRemove={() => removePerson(item.peopleId)}
                            >
                                <select
                                    className="input mt-1"
                                    value={item.language ?? LANGUAGE_OPTIONS[0]}
                                    onChange={(event) => updateVoice(item.peopleId, {language: event.target.value})}
                                >
                                    {languageOptions.map((language) => (
                                        <option key={language} value={language}>{language}</option>
                                    ))}
                                </select>
                                <textarea
                                    className="input mt-1 w-full resize-y rounded-[3px] min-h-[48] max-h-[120]"
                                    placeholder="Примітка"
                                    value={item.note ?? ""}
                                    onChange={(event) => updateVoice(item.peopleId, {note: event.target.value})}
                                />
                            </SelectedPickerItem>
                        );
                    })
                ) : (
                    <p className="text-sm text-gray-500">Озвучування ще не вибрано.</p>
                )}
            </div>
        </div>
    );
}
