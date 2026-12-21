"use client";

import {useRouter} from "next/navigation";
import React, {ChangeEvent, useState} from "react";
import {FormSection, formStackClassName, FormSideActions} from "@/components/form/EntityFormLayout";
import {submitJsonForm} from "@/lib/helpers/submitJsonForm";

type PublisherFormData = {
    name: string;
    description: string | null;
    links: string | null;
};

type Props = {
    publisherId?: number;
    initialData?: PublisherFormData;
};

export default function PublisherFormCU({publisherId, initialData}: Props) {
    const router = useRouter();
    const [form, setForm] = useState({
        name: initialData?.name || "",
        description: initialData?.description || "",
        links: initialData?.links || "",
    });
    const [error, setError] = useState("");

    const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const {name, value} = event.target;

        setForm((currentForm) => ({
            ...currentForm,
            [name]: value,
        }));
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        setError("");

        const url = publisherId ? `/api/publisher/${publisherId}` : "/api/publisher";
        const method: "POST" | "PATCH" = publisherId ? "PATCH" : "POST";

        try {
            const data = await submitJsonForm<{
                success?: boolean;
                error?: string;
                publisher?: {id?: number};
            }>(url, method, form);

            router.push(`/publisher/${publisherId || data.publisher?.id}`);
        } catch (error) {
            console.error(error);
            setError(error instanceof Error ? error.message : "Помилка мережі. Перевір з'єднання або сервер.");
        }
    };

    return (
        <form className="grid gap-5 lg:grid-cols-[minmax(300px,1fr)_minmax(300px,1fr)]" onSubmit={handleSubmit}>
            <FormSection title="Інформація">
                <div className={formStackClassName}>
                    <div>
                        <label htmlFor="name">Назва видавництва: </label>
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
                    <FormSideActions
                        error={error}
                        submitLabel={initialData ? "Оновити видавництво" : "Створити видавництво"}
                    />
                </div>
            </FormSection>

            <FormSection title="Опис видавництва">
                <textarea
                    className="input min-h-[180] w-full resize-y rounded-[3px] max-h-[500]"
                    name="description"
                    onChange={handleChange}
                    placeholder="Опис видавництва"
                    value={form.description}
                />
            </FormSection>
        </form>
    );
}
