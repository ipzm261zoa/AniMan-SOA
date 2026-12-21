'use client';

import {useRouter} from "next/navigation";
import React, {ChangeEvent, useState} from "react";
import {
    entityFormGridClassName,
    FormSection,
    formStackClassName,
    FormSideActions,
    ImageUploadField
} from "@/components/form/EntityFormLayout";
import LanguageFieldWarning from "@/components/form/LanguageFieldWarning";
import CharacterVoicePicker from "@/features/people/components/CharacterVoicePicker";
import {uploadImage} from "@/lib/helpers/uploadImage";
import {submitJsonForm} from "@/lib/helpers/submitJsonForm";
import {CharacterVoiceSelection} from "@/types/form/characterVoice";
import {CharacterFormSubmit} from "@/types/form/character";

type CharacterFormData = {
    imageUrl: string | null;
    nameUa: string | null;
    nameEn: string;
    nameJp: string | null;
    altName: string | null;
    biography: string | null;
    birthday: Date | null;
    voices?: {
        id: number;
        peopleId: number;
        language: string | null;
        note: string | null;
        people: CharacterVoiceSelection["people"];
    }[];
};

type Props = {
    characterId?: number;
    initialData?: CharacterFormData;
    onSubmit?: (data: CharacterFormSubmit) => void;
};

export default function CharacterFormCU({characterId, initialData, onSubmit}: Props) {
    const router = useRouter();
    const [form, setForm] = useState({
        imageUrl: initialData?.imageUrl || "",
        nameUa: initialData?.nameUa || "",
        nameEn: initialData?.nameEn || "",
        nameJp: initialData?.nameJp || "",
        altName: initialData?.altName || "",
        biography: initialData?.biography || "",
        birthday: initialData?.birthday
            ? new Date(initialData.birthday).toISOString().slice(0, 10)
            : "",
        voices: initialData?.voices?.map((voice) => ({
            people: voice.people,
            peopleId: voice.peopleId,
            language: voice.language,
            note: voice.note,
        } satisfies CharacterVoiceSelection)) || [],
    });
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [error, setError] = useState("");

    const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const {name, value} = event.target;

        setForm((currentForm) => ({
            ...currentForm,
            [name]: value,
        }));
    };

    const handleImageChange = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];

        if (!file) return;

        setImageFile(file);
        setForm((currentForm) => ({
            ...currentForm,
            imageUrl: URL.createObjectURL(file),
        }));
    };

    const handleVoicesChange = (voices: CharacterVoiceSelection[]) => {
        setForm((currentForm) => ({
            ...currentForm,
            voices,
        }));
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        setError("");

        const submitData = {
            ...form,
            imageUrl: form.imageUrl,
        };
        const url = characterId ? `/api/character/${characterId}` : "/api/character";
        const method: "POST" | "PATCH" = characterId ? "PATCH" : "POST";

        try {
            if (imageFile) {
                submitData.imageUrl = await uploadImage(imageFile, "characters");
            }

            onSubmit?.(submitData);

            const data = await submitJsonForm<{
                success?: boolean;
                error?: string;
                character?: {id?: number};
            }>(url, method, submitData);

            router.push(`/character/${characterId || data.character?.id}`);
        } catch (error) {
            console.error(error);
            setError(error instanceof Error ? error.message : "Помилка мережі. Перевір з'єднання або сервер.");
        }
    };

    return (
        <form onSubmit={handleSubmit} className={entityFormGridClassName}>
            <div className="flex flex-col gap-[10]">
                <ImageUploadField
                    alt="Зображення персонажа"
                    imageUrl={form.imageUrl}
                    onChange={handleImageChange}
                />
                <FormSideActions
                    error={error}
                    submitLabel={initialData ? "Оновити персонажа" : "Створити персонажа"}
                />
            </div>

            <FormSection title="Інформація">
                <div className={formStackClassName}>
                    <div>
                        <label htmlFor="nameUa">Українське ім’я: </label>
                        <input
                            id="nameUa"
                            className="input"
                            type="text"
                            name="nameUa"
                            value={form.nameUa}
                            onChange={handleChange}
                        />
                        <LanguageFieldWarning field="ua" subject="ім’я" value={form.nameUa} />
                    </div>
                    <div>
                        <label htmlFor="nameEn">Англійське ім’я: </label>
                        <input
                            id="nameEn"
                            className="input"
                            type="text"
                            name="nameEn"
                            value={form.nameEn}
                            onChange={handleChange}
                            required
                        />
                        <LanguageFieldWarning field="en" subject="ім’я" value={form.nameEn} />
                    </div>
                    <div>
                        <label htmlFor="nameJp">Японське ім’я: </label>
                        <input
                            id="nameJp"
                            className="input"
                            type="text"
                            name="nameJp"
                            value={form.nameJp}
                            onChange={handleChange}
                        />
                        <LanguageFieldWarning field="jp" subject="ім’я" value={form.nameJp} />
                    </div>
                    <div>
                        <label htmlFor="birthday">День народження: </label>
                        <input
                            id="birthday"
                            className="input"
                            type="date"
                            name="birthday"
                            value={form.birthday}
                            onChange={handleChange}
                        />
                    </div>
                    <div>
                        <label htmlFor="altName">Альтернативні імена: </label>
                        <textarea
                            id="altName"
                            className="input rounded-[3px] w-full resize-y min-h-[80] max-h-[240]"
                            name="altName"
                            value={form.altName}
                            onChange={handleChange}
                            placeholder={"Кожне ім’я з нового рядка\n"}
                        />
                    </div>
                </div>
            </FormSection>

            <FormSection className="media-form" title="Озвучування">
                <CharacterVoicePicker
                    value={form.voices}
                    onChange={handleVoicesChange}
                />
            </FormSection>

            <FormSection className="lg:col-start-2 lg:col-span-2" title="Опис персонажу">
                <textarea
                    className="input rounded-[3px] w-full resize-y min-h-[180] max-h-[500]"
                    name="biography"
                    value={form.biography}
                    onChange={handleChange}
                    placeholder="Опис персонажу"
                />
            </FormSection>

        </form>
    );
}
