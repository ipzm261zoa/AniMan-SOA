"use client";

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
import {submitJsonForm} from "@/lib/helpers/submitJsonForm";
import {uploadImage} from "@/lib/helpers/uploadImage";
import {PeopleFormSubmit} from "@/types/form/people";

type PeopleFormData = {
    imageUrl: string | null;
    nameUa: string | null;
    nameEn: string;
    nameJp: string | null;
    altName: string | null;
    biography: string | null;
    birthday: Date | null;
    other: string | null;
};

type Props = {
    peopleId?: number;
    initialData?: PeopleFormData;
    onSubmit?: (data: PeopleFormSubmit) => void;
};

export default function PeopleFormCU({peopleId, initialData, onSubmit}: Props) {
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
        other: initialData?.other || "",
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

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        setError("");

        const submitData = {
            ...form,
            imageUrl: form.imageUrl,
        };
        const url = peopleId ? `/api/people/${peopleId}` : "/api/people";
        const method: "POST" | "PATCH" = peopleId ? "PATCH" : "POST";

        try {
            if (imageFile) {
                submitData.imageUrl = await uploadImage(imageFile, "people");
            }

            onSubmit?.(submitData);

            const data = await submitJsonForm<{
                success?: boolean;
                error?: string;
                people?: {id?: number};
            }>(url, method, submitData);

            router.push(`/people/${peopleId || data.people?.id}`);
        } catch (error) {
            console.error(error);
            setError(error instanceof Error ? error.message : "Помилка мережі. Перевір з'єднання або сервер.");
        }
    };

    return (
        <form onSubmit={handleSubmit} className={entityFormGridClassName}>
            <div className="flex flex-col gap-[10]">
                <ImageUploadField
                    alt="Зображення людини"
                    imageUrl={form.imageUrl}
                    onChange={handleImageChange}
                />
                <FormSideActions
                    error={error}
                    submitLabel={initialData ? "Оновити людину" : "Створити людину"}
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
                    <div>
                        <label htmlFor="other">Інше: </label>
                        <textarea
                            id="other"
                            className="input rounded-[3px] w-full resize-y min-h-[80] max-h-[240]"
                            name="other"
                            value={form.other}
                            onChange={handleChange}
                            placeholder="Посилання, соціальні мережі або додаткова інформація"
                        />
                    </div>
                </div>
            </FormSection>

            <FormSection className="lg:col-start-2 lg:col-span-2" title="Опис людини">
                <textarea
                    className="input rounded-[3px] w-full resize-y min-h-[180] max-h-[500]"
                    name="biography"
                    value={form.biography}
                    onChange={handleChange}
                    placeholder="Опис людини"
                />
            </FormSection>
        </form>
    );
}
