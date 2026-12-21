"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {OAuthButtons} from "@/features/auth/components/OAuthButtons";
import {buttonClasses} from "@/components/ui/button";

const inputClass =
    "min-h-10 rounded-am-sm border border-am-border bg-am-surface px-3 text-sm text-am-ink outline-none transition focus:border-am-primary";

function getSafeNextPath(nextPath?: string) {
    if (!nextPath || !nextPath.startsWith("/") || nextPath.startsWith("//")) {
        return null;
    }

    return nextPath;
}

type LoginResponse = {
    error?: string;
    user?: {
        nickname?: string;
    };
};

export function LoginForm({nextPath}: { nextPath?: string }) {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setIsLoading(true);
        setError("");

        const formData = new FormData(event.currentTarget);
        const response = await fetch("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: formData.get("email"),
                password: formData.get("password"),
            }),
        });
        const data = (await response.json()) as LoginResponse;

        if (!response.ok) {
            setError(data.error || "Не вдалося увійти");
            setIsLoading(false);
            return;
        }

        const ownProfilePath = data.user?.nickname ? `/profile/${encodeURIComponent(data.user.nickname)}` : "/profile";

        router.push(getSafeNextPath(nextPath) || ownProfilePath);
        router.refresh();
    }

    return (
        <form className="grid gap-4" onSubmit={submit}>
            {error ? <p className="rounded-am-sm bg-am-danger-soft px-3 py-2 text-sm text-am-danger-ink">{error}</p> : null}
            <label className="grid gap-1.5 text-sm font-semibold text-am-ink-2" htmlFor="email">
                Пошта
                <input className={inputClass} id="email" name="email" type="email" required />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold text-am-ink-2" htmlFor="password">
                Пароль
                <input className={inputClass} id="password" name="password" type="password" required />
            </label>
            <button className={buttonClasses({variant: "primary", size: "lg", full: true})} disabled={isLoading} type="submit">
                {isLoading ? "Входимо…" : "Увійти"}
            </button>
            <OAuthButtons nextPath={nextPath} />
            <p className="text-center text-sm text-am-ink-3">
                Немає акаунту? <Link className="font-semibold text-am-primary-ink hover:underline" href="/auth/register">Зареєструватись</Link>
            </p>
        </form>
    );
}
