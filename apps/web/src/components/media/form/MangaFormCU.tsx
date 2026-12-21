'use client';

import React, {useState} from "react";
import {MangaFull} from "@/types/payloads";
import { useRouter } from 'next/navigation';
import {MangaFormSubmit} from "@/types/form/manga";

import {
    entityFormGridClassName,
    FormSection,
    formStackClassName,
    FormSideActions,
    ImageUploadField
} from "@/components/form/EntityFormLayout";
import {uploadImage} from "@/lib/helpers/uploadImage";
import {validateJsonForm} from "@/lib/helpers/validateJsonForm";
import {submitJsonForm} from "@/lib/helpers/submitJsonForm";
import {createImageGenreFormHandlers} from "@/lib/helpers/createImageGenreFormHandlers";
import CharacterPicker from "@/features/characters/components/CharacterPicker";
import LanguageFieldWarning from "@/components/form/LanguageFieldWarning";
import SearchableSelect from "@/components/form/SearchableSelect";
import MediaRelationPicker from "@/components/media/form/MediaRelationPicker";
import MediaTitleSuggestions from "@/components/media/form/MediaTitleSuggestions";
import PeoplePicker from "@/features/people/components/PeoplePicker";
import type {RoleType} from "@/features/people/data/roleMapping";
import {MediaCharacterSelection} from "@/types/form/mediaCharacter";
import {MediaPeopleSelection} from "@/types/form/mediaPeople";
import {MediaRelationSelection} from "@/types/form/mediaRelation";
import {getPerspectiveRelationType} from "@/lib/helpers/mediaRelations";
import {MANGA_KIND_OPTIONS, MANGA_STATUS_OPTIONS} from "@/lib/media/options";

type Publisher = { id: number; name: string };
type Genre = { id: number; name: string };

interface MangaFormProps {
    initialData?: MangaFull;
    mangaId?: number;
    publishers: Publisher[];
    genres: Genre[];
    onSubmit?: (data: MangaFormSubmit) => void;
}

const STAFF_ROLE_CATEGORIES: RoleType[] = [
    "ORIGINAL_CREATOR",
    "WRITER",
    "ART",
    "CHARACTER_DESIGN",
    "EDITING",
    "TRANSLATION",
];

const UNKNOWN_PROGRESS_VALUE = "?";

function toNullableProgressNumber(value: string): number | null {
    const trimmedValue = value.trim();

    if (!trimmedValue || trimmedValue === UNKNOWN_PROGRESS_VALUE) {
        return null;
    }

    const number = Number(trimmedValue);
    return Number.isInteger(number) ? number : null;
}

function toInitialRelations(initialData?: MangaFull): MediaRelationSelection[] {
    const outgoing = initialData?.relationsFrom?.flatMap((item) => {
        const target = item.toAnime
            ? {...item.toAnime, type: "anime" as const}
            : item.toManga
                ? {...item.toManga, type: "manga" as const}
                : null;

        if (!target) return [];

        return [{
            target,
            targetId: target.id,
            targetType: target.type,
            relationType: getPerspectiveRelationType(item.relationType as MediaRelationSelection["relationType"], false),
            note: item.note,
        }];
    }) ?? [];
    const incoming = initialData?.relationsTo?.flatMap((item) => {
        const target = item.fromAnime
            ? {...item.fromAnime, type: "anime" as const}
            : item.fromManga
                ? {...item.fromManga, type: "manga" as const}
                : null;

        if (!target) return [];

        return [{
            target,
            targetId: target.id,
            targetType: target.type,
            relationType: getPerspectiveRelationType(item.relationType as MediaRelationSelection["relationType"], true),
            note: item.note,
        }];
    }) ?? [];

    return [...outgoing, ...incoming];
}

export default function MangaForm({ initialData, mangaId , publishers, genres, onSubmit }: MangaFormProps) {
    const router = useRouter();
    const [form, setForm] = useState({
        imageUrl: initialData?.imageUrl || "",
        titleUa: initialData?.titleUa || "",
        titleRomaji: initialData?.titleRomaji || "",
        titleEn: initialData?.titleEn || "",
        titleJp: initialData?.titleJp || "",
        titleAlt: initialData?.titleAliases?.map((alias) => alias.title).join("\n") || "",
        kind: initialData?.kind || "",
        volumes: initialData ? initialData.volumes?.toString() ?? UNKNOWN_PROGRESS_VALUE : UNKNOWN_PROGRESS_VALUE,
        chapters: initialData ? initialData.chapters?.toString() ?? UNKNOWN_PROGRESS_VALUE : UNKNOWN_PROGRESS_VALUE,
        status: initialData?.status || "",
        dateRelease: initialData?.dateRelease
            ? new Date(initialData.dateRelease).toISOString().slice(0, 10)
            : "",
        genreIds: initialData?.genres?.map((g) => g.genreId) || [],
        characters: initialData?.characters?.map((item) => ({
            character: {
                id: item.character.id,
                nameUa: item.character.nameUa,
                nameEn: item.character.nameEn,
                nameJp: item.character.nameJp,
                imageUrl: item.character.imageUrl,
            },
            characterId: item.characterId,
            role: item.role === "Другорядна" ? "Другорядна" : "Головна",
        } satisfies MediaCharacterSelection)) || [],
        staff: initialData?.staff?.map((item) => ({
            people: item.people,
            peopleId: item.peopleId,
            roleType: item.roleType,
            note: item.note,
        } satisfies MediaPeopleSelection)) || [],
        relations: toInitialRelations(initialData),
        publisherId: initialData?.publisherId?.toString() || initialData?.publishers?.id?.toString() || "",
        description: initialData?.description || "",
    });

    const [imageFile, setImageFile] = useState<File | null>(null);
    const [error, setError] = useState("");
    const [titleCheckToken, setTitleCheckToken] = useState(0);
    const [genreQuery, setGenreQuery] = useState("");

    const {handleChange, handleImageChange} = createImageGenreFormHandlers(setForm, setImageFile);
    const requestTitleCheck = () => setTitleCheckToken((value) => value + 1);
    const handleCharactersChange = (characters: MediaCharacterSelection[]) => {
        setForm((currentForm) => ({
            ...currentForm,
            characters,
        }));
    };
    const handlePeopleChange = (staff: MediaPeopleSelection[]) => {
        setForm((currentForm) => ({
            ...currentForm,
            staff,
        }));
    };
    const handleRelationsChange = (relations: MediaRelationSelection[]) => {
        setForm((currentForm) => ({
            ...currentForm,
            relations,
        }));
    };
    const setUnknownProgress = (field: "volumes" | "chapters") => {
        setForm((currentForm) => ({
            ...currentForm,
            [field]: UNKNOWN_PROGRESS_VALUE,
        }));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError("");

        const uploadedImageUrl = form.imageUrl;

        const submitData = {
            ...form,
            volumes: toNullableProgressNumber(form.volumes),
            chapters: toNullableProgressNumber(form.chapters),
            publisherId: Number(form.publisherId) || null,
            genreIds: form.genreIds,
            characters: form.characters,
            staff: form.staff,
            relations: form.relations,
            imageUrl: uploadedImageUrl,
        };

        let url = '/api/manga';
        let method: "POST" | "PATCH" = 'POST';

        if (mangaId) {
            url = `/api/manga/${mangaId}`;
            method = 'PATCH';
        }

        try {
            await validateJsonForm(url, method, submitData);

            if (imageFile) {
                submitData.imageUrl = await uploadImage(imageFile, "manga");
            }

            if (onSubmit) {
                onSubmit(submitData);
            }

            const data = await submitJsonForm<{
                success?: boolean;
                message?: string;
                error?: string;
                manga?: { id?: number };
            }>(url, method, submitData);

            setError("");
            router.push(`/manga/${mangaId || data.manga?.id}`);

        } catch (err) {
            console.error(err);
            setError(err instanceof Error ? err.message : "Помилка мережі. Перевір з'єднання або сервер.");
        }
    }

    return (
        <form onSubmit={handleSubmit} className={entityFormGridClassName}>
            <div className="flex flex-col gap-[10]">
                <ImageUploadField
                    alt="Обкладинка"
                    imageUrl={form.imageUrl}
                    onChange={handleImageChange}
                />
                <FormSideActions
                    error={error}
                    submitLabel={initialData ? "Оновити мангу" : "Створити мангу"}
                />
            </div>

            <FormSection title="Інформація">
                <div className={formStackClassName}>
                    <div>
                        <label htmlFor="titleUa">Українська назва: </label>
                        <input
                            id="titleUa"
                            className="input"
                            type="text"
                            name="titleUa"
                            placeholder="Ван-Піс"
                            value={form.titleUa}
                            onChange={handleChange}
                            onBlur={requestTitleCheck}
                        />
                        <LanguageFieldWarning field="ua" subject="назву" value={form.titleUa} />
                    </div>
                    <div>
                        <label htmlFor="titleRomaji">Romaji / основна назва: </label>
                        <input
                            id="titleRomaji"
                            className="input"
                            type="text"
                            name="titleRomaji"
                            placeholder="One Piece"
                            value={form.titleRomaji}
                            onChange={handleChange}
                            onBlur={requestTitleCheck}
                            required
                        />
                        <LanguageFieldWarning field="romaji" subject="назву" value={form.titleRomaji} />
                    </div>
                    <div>
                        <label htmlFor="titleEn">Англійська назва: </label>
                        <input
                            id="titleEn"
                            className="input"
                            type="text"
                            name="titleEn"
                            placeholder="One Piece"
                            value={form.titleEn}
                            onChange={handleChange}
                            onBlur={requestTitleCheck}
                        />
                        <LanguageFieldWarning field="en" subject="назву" value={form.titleEn} />
                    </div>
                    <div>
                        <label htmlFor="titleJp">Японська назва: </label>
                        <input
                            id="titleJp"
                            className="input"
                            type="text"
                            name="titleJp"
                            placeholder="漫画"
                            value={form.titleJp}
                            onChange={handleChange}
                            onBlur={requestTitleCheck}
                        />
                        <LanguageFieldWarning field="jp" subject="назву" value={form.titleJp} />
                    </div>
                    <MediaTitleSuggestions
                        checkToken={titleCheckToken}
                        chapters={form.chapters === UNKNOWN_PROGRESS_VALUE ? "" : form.chapters}
                        dateRelease={form.dateRelease}
                        excludeId={mangaId}
                        kind={form.kind}
                        publisherId={form.publisherId}
                        titleEn={form.titleEn}
                        titleJp={form.titleJp}
                        titleRomaji={form.titleRomaji}
                        titleUa={form.titleUa}
                        type="manga"
                        volumes={form.volumes === UNKNOWN_PROGRESS_VALUE ? "" : form.volumes}
                    />
                    <div>
                        <label htmlFor="titleAlt">Альтернативні назви: </label>
                        <textarea
                            id="titleAlt"
                            className="input rounded-[3px] w-full resize-y min-h-[80] max-h-[240]"
                            name="titleAlt"
                            placeholder={"Скорочені та альтернативні назви: \nВеликий куш\n"}
                            value={form.titleAlt}
                            onBlur={requestTitleCheck}
                            onChange={handleChange}
                        />
                    </div>
                    <div>
                        <label htmlFor="kind">Тип: </label>
                        <select
                            id="kind"
                            className="input"
                            name="kind"
                            value={form.kind}
                            onChange={handleChange}
                            required
                        >
                            <option value="">Оберіть тип: </option>
                            {MANGA_KIND_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="volumes">Кількість томів: </label>
                        <div className="flex gap-2">
                            <input
                                id="volumes"
                                className="input"
                                type="text"
                                inputMode="numeric"
                                pattern="\?|\d+"
                                name="volumes"
                                placeholder="1234"
                                value={form.volumes}
                                onChange={handleChange}
                            />
                            <button
                                type="button"
                                className="h-8 min-w-8 rounded border border-gray-300 px-2 text-sm"
                                onClick={() => setUnknownProgress("volumes")}
                            >
                                ?
                            </button>
                        </div>
                    </div>
                    <div>
                        <label htmlFor="chapters">Кількість розділів: </label>
                        <div className="flex gap-2">
                            <input
                                id="chapters"
                                className="input"
                                type="text"
                                inputMode="numeric"
                                pattern="\?|\d+"
                                name="chapters"
                                placeholder="1234"
                                value={form.chapters}
                                onChange={handleChange}
                            />
                            <button
                                type="button"
                                className="h-8 min-w-8 rounded border border-gray-300 px-2 text-sm"
                                onClick={() => setUnknownProgress("chapters")}
                            >
                                ?
                            </button>
                        </div>
                    </div>
                    <div>
                        <label htmlFor="status">Статус: </label>
                        <select
                            id="status"
                            className="input"
                            name="status"
                            value={form.status}
                            onChange={handleChange}
                            required
                        >
                            <option value="">Оберіть статус</option>
                            {MANGA_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="dateRelease">Дата релізу: </label>
                        <input
                            id="dateRelease"
                            className="input"
                            type="date"
                            name="dateRelease"
                            value={form.dateRelease}
                            onChange={handleChange}
                        />
                    </div>
                    <div>
                        <label htmlFor="genre">Жанри:</label>
                        <input
                            className="input mb-2"
                            type="text"
                            placeholder="Пошук жанру за назвою..."
                            value={genreQuery}
                            onChange={(event) => setGenreQuery(event.target.value)}
                        />
                        <div className="max-h-[120] overflow-y-auto custom-scroll bg-[#ffffff] border rounded-[3px]">
                            {genres
                                .filter((g) => g.name.toLowerCase().includes(genreQuery.trim().toLowerCase()))
                                .map((g) => (
                                    <label key={g.id} className="block">
                                        <input
                                            type="checkbox"
                                            value={g.id}
                                            checked={form.genreIds.includes(g.id)}
                                            onChange={handleChange}
                                        />
                                        {" "}{g.name}
                                    </label>
                                ))}
                        </div>
                    </div>
                </div>
            </FormSection>
            {/* Видавництво */}
            <FormSection className="media-form" title="Видавництво">
                <div className="flex flex-col gap-[20]">
                    <div>
                        <label htmlFor="publisherId" style={{display: "none"}}>Видавництво</label>
                        <SearchableSelect
                            onChange={(value) => setForm((currentForm) => ({...currentForm, publisherId: value}))}
                            options={publishers.map((publisher) => ({value: String(publisher.id), label: publisher.name}))}
                            placeholder="Оберіть видавництво"
                            value={form.publisherId}
                        />
                    </div>
                    <div>
                        <h3 className="mb-2 text-[18px] font-semibold text-slate-950">Пов’язані твори</h3>
                        <MediaRelationPicker
                            currentId={mangaId}
                            currentType="manga"
                            onChange={handleRelationsChange}
                            value={form.relations}
                        />
                    </div>
                </div>
            </FormSection>
            {/* Опис */}
            <FormSection className="lg:col-start-2 lg:col-span-2" title="Опис">
                <textarea
                    className="input rounded-[3px] w-full resize-y min-h-[180] max-h-[500]"
                    name="description"
                    placeholder="Опис"
                    value={form.description}
                    onChange={handleChange}
                />
            </FormSection>
            <FormSection className="media-form lg:col-start-2" title="Персонажі">
                <CharacterPicker
                    value={form.characters}
                    onChange={handleCharactersChange}
                />
            </FormSection>
            <FormSection className="media-form" title="Люди">
                <PeoplePicker
                    value={form.staff}
                    onChange={handlePeopleChange}
                    categories={STAFF_ROLE_CATEGORIES}
                    defaultCategory="ORIGINAL_CREATOR"
                />
            </FormSection>
        </form>
    )
}
