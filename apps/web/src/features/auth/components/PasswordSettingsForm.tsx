"use client";

import {FormEvent, useState} from "react";
import {buttonClasses} from "@/components/ui/button";
import {PASSWORD_MIN_LENGTH} from "@/features/auth/helpers/passwordChange";

const inputClass =
    "min-h-10 w-full min-w-0 rounded-am-sm border border-am-border bg-am-surface px-3 text-am-ink outline-none transition focus:border-am-primary";

type Props = {
    hasPassword: boolean;
};

export function PasswordSettingsForm({hasPassword}: Props) {
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [isSaving, setIsSaving] = useState(false);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setIsSaving(true);
        setMessage("");
        setError("");

        const form = event.currentTarget;
        const formData = new FormData(form);
        const response = await fetch("/api/user/password", {
            method: "PUT",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                currentPassword: formData.get("currentPassword"),
                newPassword: formData.get("newPassword"),
                confirmPassword: formData.get("confirmPassword"),
            }),
        });
        const data = (await response.json()) as {error?: string};

        setIsSaving(false);

        if (!response.ok) {
            setError(data.error || "Не вдалося змінити пароль");
            return;
        }

        setMessage(hasPassword ? "Пароль змінено" : "Пароль встановлено");
        form.reset();
    }

    return (
        <form className="grid gap-4 rounded-am-md border border-am-border bg-am-surface p-5 shadow-am-1" onSubmit={submit}>
            <div className="grid gap-1">
                <h2 className="text-xl font-bold">{hasPassword ? "Зміна паролю" : "Встановлення паролю"}</h2>
                <p className="text-sm text-am-ink-3">
                    {hasPassword
                        ? "Оновіть пароль для входу в акаунт."
                        : "Ваш акаунт створено через OAuth. Встановіть пароль, щоб входити також логіном і паролем."}
                </p>
            </div>

            {message && <p className="rounded-am-sm bg-am-success-soft px-3 py-2 text-sm text-am-success-ink">{message}</p>}
            {error && <p className="rounded-am-sm bg-am-danger-soft px-3 py-2 text-sm text-am-danger-ink">{error}</p>}

            {hasPassword && (
                <label className="grid gap-1.5 text-sm font-semibold text-am-ink-2" htmlFor="currentPassword">
                    Поточний пароль
                    <input
                        autoComplete="current-password"
                        className={inputClass}
                        id="currentPassword"
                        name="currentPassword"
                        required
                        type="password"
                    />
                </label>
            )}

            <label className="grid gap-1.5 text-sm font-semibold text-am-ink-2" htmlFor="newPassword">
                Новий пароль
                <input
                    autoComplete="new-password"
                    className={inputClass}
                    id="newPassword"
                    minLength={PASSWORD_MIN_LENGTH}
                    name="newPassword"
                    required
                    type="password"
                />
            </label>

            <label className="grid gap-1.5 text-sm font-semibold text-am-ink-2" htmlFor="confirmPassword">
                Підтвердити новий пароль
                <input
                    autoComplete="new-password"
                    className={inputClass}
                    id="confirmPassword"
                    minLength={PASSWORD_MIN_LENGTH}
                    name="confirmPassword"
                    required
                    type="password"
                />
            </label>

            <button className={buttonClasses({variant: "primary"})} disabled={isSaving} type="submit">
                {isSaving ? "Зберігаємо…" : hasPassword ? "Змінити пароль" : "Встановити пароль"}
            </button>
        </form>
    );
}
