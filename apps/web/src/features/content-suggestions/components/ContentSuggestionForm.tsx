"use client";

import {FormEvent, useEffect, useState} from "react";
import {
    ContentSuggestionTargetData,
    ContentSuggestionTargetField,
} from "@/lib/data/contentSuggestions";
import {ContentSuggestionTargetTypeValue} from "@/lib/content-suggestions/fields";
import {getContentSuggestionUploadFolder} from "@/lib/content-suggestions/folders";
import {uploadImage} from "@/lib/helpers/uploadImage";
import MediaTitleSuggestions from "@/components/media/form/MediaTitleSuggestions";
import SearchableSelect from "@/components/form/SearchableSelect";
import {buttonClasses} from "@/components/ui/button";

type CreateSuggestionResponse = {
    error?: string;
    success?: boolean;
    titleConflicts?: Array<{title: string; typeLabel: string}>;
};

type Props = {
    targetData: ContentSuggestionTargetData;
    targetId: number;
    targetType: ContentSuggestionTargetTypeValue;
};

type FieldFormProps = {
    field: ContentSuggestionTargetField;
    targetId: number;
    targetType: ContentSuggestionTargetTypeValue;
};

function getInputHint(type: string) {
    switch (type) {
        case "nullableInt":
            return "Можна залишити порожнім або вказати ціле число.";
        case "int":
            return "Потрібно вказати ціле число.";
        case "nullableDate":
            return "Формат дати: YYYY-MM-DD. Можна залишити порожнім.";
        case "date":
            return "Формат дати: YYYY-MM-DD.";
        default:
            return null;
    }
}

function isImageField(field: ContentSuggestionTargetField) {
    return field.value === "imageUrl";
}

function isDateField(field: ContentSuggestionTargetField) {
    return field.type === "date" || field.type === "nullableDate";
}

function isNumberField(field: ContentSuggestionTargetField) {
    return field.type === "int" || field.type === "nullableInt";
}

function isMediaTitleField(field: ContentSuggestionTargetField) {
    return field.value === "titleUa"
        || field.value === "titleRomaji"
        || field.value === "titleEn"
        || field.value === "titleJp";
}

function getMediaType(targetType: ContentSuggestionTargetTypeValue) {
    if (targetType === "ANIME") return "anime";
    if (targetType === "MANGA") return "manga";

    return null;
}

function getTitleSuggestionValue(field: ContentSuggestionTargetField, newValue: string) {
    return {
        titleEn: field.value === "titleEn" ? newValue : "",
        titleJp: field.value === "titleJp" ? newValue : "",
        titleRomaji: field.value === "titleRomaji" ? newValue : "",
        titleUa: field.value === "titleUa" ? newValue : "",
    };
}

function getInitialFormValue(field: ContentSuggestionTargetField) {
    if (typeof field.currentRawValue === "number") {
        return String(field.currentRawValue);
    }

    if (typeof field.currentRawValue === "string") {
        return field.currentRawValue;
    }

    return field.currentValue;
}

function getInitialSelectedValues(field: ContentSuggestionTargetField) {
    return Array.isArray(field.currentRawValue)
        ? field.currentRawValue.map((item) => String(item))
        : [];
}

function ImagePreview({label, url}: {label: string; url: string}) {
    const imageUrl = url.trim();

    return (
        <div className="grid gap-1">
            <span className="text-xs font-medium uppercase text-am-ink-4">{label}</span>
            <div
                className="aspect-2/3 w-36 rounded-am-md border border-am-border bg-am-surface-2 bg-contain bg-center bg-no-repeat"
                style={imageUrl ? {backgroundImage: `url("${imageUrl.replace(/"/g, '\\"')}")`} : undefined}
            >
                {!imageUrl && (
                    <span className="flex h-full items-center justify-center px-3 text-center text-xs text-am-ink-4">
                        Зображення відсутнє
                    </span>
                )}
            </div>
        </div>
    );
}

function FieldSuggestionForm({field, targetId, targetType}: FieldFormProps) {
    const [newValue, setNewValue] = useState(getInitialFormValue(field));
    const [selectedValues, setSelectedValues] = useState(getInitialSelectedValues(field));
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreviewUrl, setImagePreviewUrl] = useState("");
    const [reason, setReason] = useState("");
    const [message, setMessage] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [titleCheckToken, setTitleCheckToken] = useState(0);
    const [listQuery, setListQuery] = useState("");
    const hint = getInputHint(field.type);
    const imageField = isImageField(field);
    const relationListField = field.type === "relationList";
    const selectField = Boolean(field.options?.length) && !relationListField;
    const mediaType = getMediaType(targetType);
    const showTitleSuggestions = Boolean(mediaType) && isMediaTitleField(field);
    const titleSuggestionValue = getTitleSuggestionValue(field, newValue);

    useEffect(() => (
        () => {
            if (imagePreviewUrl) {
                URL.revokeObjectURL(imagePreviewUrl);
            }
        }
    ), [imagePreviewUrl]);

    const handleImageFileChange = (file: File | null) => {
        setImageFile(file);
        setImagePreviewUrl(file ? URL.createObjectURL(file) : "");
    };

    const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError(null);
        setMessage(null);
        setLoading(true);

        try {
            let valueToSubmit: unknown = newValue;

            if (imageField) {
                if (!imageFile) {
                    throw new Error("Потрібно вибрати файл зображення");
                }

                valueToSubmit = await uploadImage(imageFile, getContentSuggestionUploadFolder(targetType));
            }

            if (relationListField) {
                valueToSubmit = selectedValues;
            }

            const response = await fetch("/api/content-suggestions", {
                body: JSON.stringify({
                    field: field.value,
                    newValue: valueToSubmit,
                    reason,
                    targetId,
                    targetType,
                }),
                headers: {"Content-Type": "application/json"},
                method: "POST",
            });
            const data = (await response.json()) as CreateSuggestionResponse;

            if (!response.ok || !data?.success) {
                throw new Error(data?.error || "Не вдалося створити пропозицію");
            }

            const conflictText = data.titleConflicts?.length
                ? ` Знайдено схожі твори: ${data.titleConflicts.map((item) => `${item.typeLabel}: ${item.title}`).join(", ")}.`
                : "";

            setMessage(`Пропозицію відправлено на перевірку.${conflictText}`);
            setImageFile(null);
            setImagePreviewUrl("");
            setReason("");
        } catch (caughtError) {
            setError(caughtError instanceof Error ? caughtError.message : "Не вдалося створити пропозицію");
        } finally {
            setLoading(false);
        }
    };

    const toggleSelectedValue = (value: string) => {
        setSelectedValues((current) => (
            current.includes(value)
                ? current.filter((item) => item !== value)
                : [...current, value]
        ));
    };

    return (
        <details className="rounded-am-md border border-am-border bg-am-surface shadow-am-1">
            <summary className="cursor-pointer px-4 py-3">
                <span className="font-semibold text-am-ink">{field.label}</span>
                <span className="ml-2 text-sm text-am-ink-4">
                    {imageField ? (field.currentValue ? "Є зображення" : "Зображення відсутнє") : field.currentValue || "—"}
                </span>
            </summary>
            <form className="grid gap-3 border-t border-am-border p-4" onSubmit={handleSubmit}>
                <div className="grid gap-1 text-sm">
                    <span className="font-medium text-am-ink-2">Поточне значення</span>
                    {imageField ? (
                        <div className="flex flex-wrap gap-4">
                            <ImagePreview label="Поточне" url={field.currentValue} />
                            <ImagePreview label="Нове прев’ю" url={imagePreviewUrl} />
                        </div>
                    ) : (
                        <div className="min-h-10 whitespace-pre-wrap rounded-am-md border border-am-border bg-am-surface-2 px-3 py-2 text-am-ink-2">
                            {field.currentValue || "—"}
                        </div>
                    )}
                </div>

                <label className="grid gap-1 text-sm">
                    <span className="font-medium">{imageField ? "Новий файл зображення" : "Нове значення"}</span>
                    {imageField ? (
                        <input
                            className="input"
                            accept="image/*"
                            onChange={(event) => handleImageFileChange(event.target.files?.[0] ?? null)}
                            type="file"
                        />
                    ) : selectField ? (
                        (field.options?.length ?? 0) > 8 ? (
                            <SearchableSelect
                                onChange={setNewValue}
                                options={field.options ?? []}
                                value={newValue}
                            />
                        ) : (
                            <select
                                className="input"
                                onChange={(event) => setNewValue(event.target.value)}
                                value={newValue}
                            >
                                <option value="">Не вибрано</option>
                                {field.options?.map((option) => (
                                    <option key={option.value} value={option.value}>
                                        {option.label}
                                    </option>
                                ))}
                            </select>
                        )
                    ) : relationListField ? (
                        <div className="grid gap-2">
                            <input
                                className="input"
                                onChange={(event) => setListQuery(event.target.value)}
                                placeholder="Пошук за назвою..."
                                type="text"
                                value={listQuery}
                            />
                            <div className="grid max-h-64 gap-2 overflow-y-auto rounded-am-md border border-am-border p-3 md:grid-cols-2">
                                {(listQuery.trim()
                                    ? field.options?.filter((option) => option.label.toLowerCase().includes(listQuery.trim().toLowerCase()))
                                    : field.options
                                )?.map((option) => (
                                    <label className="flex items-center gap-2 text-sm" key={option.value}>
                                        <input
                                            checked={selectedValues.includes(option.value)}
                                            onChange={() => toggleSelectedValue(option.value)}
                                            type="checkbox"
                                        />
                                        <span>{option.label}</span>
                                    </label>
                                ))}
                            </div>
                        </div>
                    ) : isDateField(field) ? (
                        <input
                            className="input"
                            onChange={(event) => setNewValue(event.target.value)}
                            type="date"
                            value={newValue}
                        />
                    ) : isNumberField(field) ? (
                        <input
                            className="input"
                            min={field.type === "nullableInt" ? undefined : 0}
                            onChange={(event) => setNewValue(event.target.value)}
                            type="number"
                            value={newValue}
                        />
                    ) : (
                        <textarea
                            className="input min-h-[92] resize-y"
                            onBlur={() => setTitleCheckToken((value) => value + 1)}
                            onChange={(event) => setNewValue(event.target.value)}
                            value={newValue}
                        />
                    )}
                    {hint && <span className="text-xs text-am-ink-4">{hint}</span>}
                </label>

                {showTitleSuggestions && mediaType && (
                    <MediaTitleSuggestions
                        checkToken={titleCheckToken}
                        excludeId={targetId}
                        titleEn={titleSuggestionValue.titleEn}
                        titleJp={titleSuggestionValue.titleJp}
                        titleRomaji={titleSuggestionValue.titleRomaji}
                        titleUa={titleSuggestionValue.titleUa}
                        type={mediaType}
                    />
                )}

                <label className="grid gap-1 text-sm">
                    <span className="font-medium">Причина</span>
                    <textarea
                        className="input min-h-[60] resize-y"
                        onChange={(event) => setReason(event.target.value)}
                        placeholder="Наприклад: неправильний переклад, неповна інформація, джерело..."
                        value={reason}
                    />
                </label>

                {message && <p className="text-sm text-am-success-ink">{message}</p>}
                {error && <p className="text-sm text-am-danger-ink">{error}</p>}

                <button
                    className={buttonClasses({variant: "primary", size: "sm", className: "w-fit"})}
                    disabled={loading}
                    type="submit"
                >
                    {loading ? "Відправлення..." : "Відправити пропозицію"}
                </button>
            </form>
        </details>
    );
}

export default function ContentSuggestionForm({targetData, targetId, targetType}: Props) {
    return (
        <section className="grid gap-4">
            <header className="grid gap-1">
                <h1 className="text-3xl font-semibold text-am-ink">
                    Запропонувати виправлення
                </h1>
                <p className="text-sm text-am-ink-3">
                    {targetData.targetLabel}: {targetData.targetTitle}
                </p>
            </header>

            <div className="grid gap-3">
                {targetData.fields.map((field) => (
                    <FieldSuggestionForm
                        field={field}
                        key={field.value}
                        targetId={targetId}
                        targetType={targetType}
                    />
                ))}
            </div>
        </section>
    );
}
