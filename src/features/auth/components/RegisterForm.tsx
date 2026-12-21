"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {OAuthButtons} from "@/features/auth/components/OAuthButtons";
import {buttonClasses} from "@/components/ui/button";

const inputClass =
    "min-h-10 rounded-am-sm border border-am-border bg-am-surface px-3 text-sm text-am-ink outline-none transition focus:border-am-primary";

export function RegisterForm() {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setIsLoading(true);
        setError("");

        const formData = new FormData(event.currentTarget);
        const response = await fetch("/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                nickname: formData.get("nickname"),
                email: formData.get("email"),
                password: formData.get("password"),
                confirmPassword: formData.get("confirm-password"),
            }),
        });
        const data = (await response.json()) as { error?: string; user?: { nickname?: string } };

        if (!response.ok) {
            setError(data.error || "Не вдалося зареєструватися");
            setIsLoading(false);
            return;
        }

        router.push(data.user?.nickname ? `/profile/${encodeURIComponent(data.user.nickname)}` : "/profile");
        router.refresh();
    }

    return (
        <form className="grid gap-4" onSubmit={submit}>
            {error ? <p className="rounded-am-sm bg-am-danger-soft px-3 py-2 text-sm text-am-danger-ink">{error}</p> : null}
            <label className="grid gap-1.5 text-sm font-semibold text-am-ink-2" htmlFor="nickname">
                Нікнейм
                <input className={inputClass} id="nickname" name="nickname" required />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold text-am-ink-2" htmlFor="email">
                Пошта
                <input className={inputClass} id="email" name="email" type="email" required />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold text-am-ink-2" htmlFor="password">
                Пароль
                <input className={inputClass} id="password" name="password" type="password" required minLength={8} />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold text-am-ink-2" htmlFor="confirm-password">
                Підтвердити пароль
                <input className={inputClass} id="confirm-password" name="confirm-password" type="password" required minLength={8} />
            </label>
            <button className={buttonClasses({variant: "primary", size: "lg", full: true})} disabled={isLoading} type="submit">
                {isLoading ? "Створюємо…" : "Зареєструватись"}
            </button>
            <OAuthButtons />
            <p className="text-center text-sm text-am-ink-3">
                Маєте акаунт? <Link className="font-semibold text-am-primary-ink hover:underline" href="/auth/login">Увійти</Link>
            </p>
        </form>
    );
}
