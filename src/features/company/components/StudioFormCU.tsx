"use client";

import {useRouter} from "next/navigation";
import React, {ChangeEvent, useState} from "react";
import {
    entityFormGridClassName,
    FormSection,
    formStackClassName,
    FormSideActions,
    ImageUploadField,
} from "@/components/form/EntityFormLayout";
import {submitJsonForm} from "@/lib/helpers/submitJsonForm";
import {uploadImage} from "@/lib/helpers/uploadImage";

type StudioFormData = {
    name: string;
    logoUrl: string | null;
    description: string | null;
    links: string | null;
};

type Props = {
    studioId?: number;
    initialData?: StudioFormData;
};

export default function StudioFormCU({studioId, initialData}: Props) {
    const router = useRouter();
    const [form, setForm] = useState({
        name: initialData?.name || "",
        logoUrl: initialData?.logoUrl || "",
        description: initialData?.description || "",
        links: initialData?.links || "",
    });
    const [logoFile, setLogoFile] = useState<File | null>(null);
    const [error, setError] = useState("");

    const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const {name, value} = event.target;

        setForm((currentForm) => ({
            ...currentForm,
            [name]: value,
        }));
    };

    const handleLogoChange = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];

        if (!file) return;

        setLogoFile(file);
        setForm((currentForm) => ({
            ...currentForm,
            logoUrl: URL.createObjectURL(file),
        }));
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        setError("");

        const submitData = {...form};
        const url = studioId ? `/api/studio/${studioId}` : "/api/studio";
        const method: "POST" | "PATCH" = studioId ? "PATCH" : "POST";

        try {
            if (logoFile) {
                submitData.logoUrl = await uploadImage(logoFile, "studios");
            }

            const data = await submitJsonForm<{
                success?: boolean;
                error?: string;
                studio?: {id?: number};
            }>(url, method, submitData);

            router.push(`/studio/${studioId || data.studio?.id}`);
        } catch (error) {
            console.error(error);
            setError(error instanceof Error ? error.message : "Помилка мережі. Перевір з'єднання або сервер.");
        }
    };

    return (
        <form className={entityFormGridClassName} onSubmit={handleSubmit}>
            <div className="flex flex-col gap-[10]">
                <ImageUploadField
                    alt="Логотип студії"
                    emptyLabel="Додати логотип"
                    imageUrl={form.logoUrl}
                    onChange={handleLogoChange}
                />
                <FormSideActions
                    error={error}
                    submitLabel={initialData ? "Оновити студію" : "Створити студію"}
                />
            </div>

            <FormSection title="Інформація">
                <div className={formStackClassName}>
                    <div>
                        <label htmlFor="name">Назва студії: </label>
                        <input
                            className="input"
                            id="name"
                            name="name"
                            onChange={handleChange}
                            required
                            type="text"
                            value={form.name}
                        />
                    </div>
                    <div>
                        <label htmlFor="links">Посилання: </label>
                        <textarea
                            className="input min-h-[80] w-full resize-y rounded-[3px] max-h-[240]"
                            id="links"
                            name="links"
                            onChange={handleChange}
                            placeholder="Офіційний сайт або соціальні мережі"
                            value={form.links}
                        />
                    </div>
                </div>
            </FormSection>

            <FormSection className="lg:col-start-2 lg:col-span-2" title="Опис студії">
                <textarea
                    className="input min-h-[180] w-full resize-y rounded-[3px] max-h-[500]"
                    name="description"
                    onChange={handleChange}
                    placeholder="Опис студії"
                    value={form.description}
                />
            </FormSection>
        </form>
    );
}
