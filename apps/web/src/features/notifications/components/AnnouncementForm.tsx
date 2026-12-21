"use client";

import {FormEvent, useState} from "react";
import {buttonClasses} from "@/components/ui/button";

type AnnouncementResponse = {success?: boolean; count?: number; error?: string};

export default function AnnouncementForm() {
    const [isLoading, setIsLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        const form = event.currentTarget;
        const formData = new FormData(form);

        setIsLoading(true);
        setMessage("");
        setError("");

        const response = await fetch("/api/announcements", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({title: formData.get("title"), body: formData.get("body")}),
        });
        const data = (await response.json()) as AnnouncementResponse;

        setIsLoading(false);

        if (!response.ok) {
            setError(data.error || "Не вдалося надіслати");
            return;
        }

        form.reset();
        setMessage(`Надіслано ${data.count ?? 0} користувачам`);
    }

    return (
        <form className="grid gap-3" onSubmit={submit}>
            <input
                className="rounded-am-sm border border-am-border bg-am-surface px-3 py-2 text-sm text-am-ink"
                maxLength={200}
                name="title"
                placeholder="Заголовок"
                required
            />
            <textarea
                className="min-h-32 rounded-am-sm border border-am-border bg-am-surface px-3 py-2 text-sm text-am-ink"
                maxLength={2000}
                name="body"
                placeholder="Текст оголошення"
                required
            />
            <button className={buttonClasses({variant: "primary", size: "sm"})} disabled={isLoading} type="submit">
                {isLoading ? "Надсилання…" : "Розіслати всім"}
            </button>
            {message && <p className="text-sm text-am-success">{message}</p>}
            {error && <p className="text-sm text-am-danger">{error}</p>}
        </form>
    );
}
