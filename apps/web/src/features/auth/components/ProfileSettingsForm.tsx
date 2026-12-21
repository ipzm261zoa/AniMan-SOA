"use client";

import {useRouter} from "next/navigation";
import {FormEvent, useState, type ReactNode} from "react";
import {buttonClasses} from "@/components/ui/button";

const inputClass =
    "min-h-10 w-full min-w-0 rounded-am-sm border border-am-border bg-am-surface px-3 text-am-ink outline-none transition focus:border-am-primary";

type ProfileSettingsFormProps = {
    user: {
        nickname: string;
        email: string | null;
        imageUrl: string | null;
    };
    passwordSlot?: ReactNode;
};

type ProfileResponse = {
    error?: string;
    user?: {
        nickname: string;
        email: string | null;
        imageUrl: string | null;
    };
};

export function ProfileSettingsForm({user, passwordSlot}: ProfileSettingsFormProps) {
    const router = useRouter();
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [deleteError, setDeleteError] = useState("");
    const [isSaving, setIsSaving] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setIsSaving(true);
        setMessage("");
        setError("");

        const formData = new FormData(event.currentTarget);
        const response = await fetch("/api/user/profile", {
            method: "PATCH",
            body: formData,
        });
        const data = (await response.json()) as ProfileResponse;

        setIsSaving(false);

        if (!response.ok) {
            setError(data.error || "Не вдалося оновити профіль");
            return;
        }

        setMessage("Профіль оновлено");

        if (data.user?.nickname) {
            router.push(`/profile/${encodeURIComponent(data.user.nickname)}`);
        }

        router.refresh();
    }

    async function deleteAccount(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setIsDeleting(true);
        setDeleteError("");

        const formData = new FormData(event.currentTarget);
        const response = await fetch("/api/user/profile", {
            method: "DELETE",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({
                confirmNickname: formData.get("confirmNickname"),
            }),
        });
        const data = (await response.json()) as {error?: string};

        setIsDeleting(false);

        if (!response.ok) {
            setDeleteError(data.error || "Не вдалося видалити акаунт");
            return;
        }

        router.push("/");
        router.refresh();
    }

    return (
        <div className="grid gap-6 text-am-ink">
            <form className="grid gap-4 rounded-am-md border border-am-border bg-am-surface p-5 shadow-am-1" onSubmit={submit}>
                <div className="grid gap-1">
                    <h2 className="text-xl font-bold">Профіль</h2>
                    <p className="text-sm text-am-ink-3">Оновіть публічну інформацію профілю.</p>
                </div>

                {message && <p className="rounded-am-sm bg-am-success-soft px-3 py-2 text-sm text-am-success-ink">{message}</p>}
                {error && <p className="rounded-am-sm bg-am-danger-soft px-3 py-2 text-sm text-am-danger-ink">{error}</p>}

                <label className="grid gap-1.5 text-sm font-semibold text-am-ink-2" htmlFor="nickname">
                    Нікнейм
                    <input className={inputClass} defaultValue={user.nickname} id="nickname" maxLength={10} minLength={4} name="nickname" required />
                </label>

                <label className="grid gap-1.5 text-sm font-semibold text-am-ink-2" htmlFor="email">
                    Пошта
                    <input
                        className={inputClass}
                        defaultValue={user.email ?? ""}
                        id="email"
                        name="email"
                        placeholder="name@example.com"
                        type="email"
                    />
                </label>

                <div className="grid gap-3">
                    <div className="grid gap-1.5 text-sm font-semibold text-am-ink-2">
                        Аватар
                        {user.imageUrl ? (
                            <div
                                className="h-24 w-24 rounded-am-md bg-am-surface-2 bg-cover bg-center"
                                style={{backgroundImage: `url(${user.imageUrl})`}}
                            />
                        ) : (
                            <div className="flex h-24 w-24 items-center justify-center rounded-am-md bg-am-surface-2 text-3xl font-semibold text-am-ink-4">
                                {user.nickname[0]?.toUpperCase()}
                            </div>
                        )}
                    </div>

                    <label className="grid gap-1.5 text-sm font-semibold text-am-ink-2" htmlFor="image">
                        Нове зображення
                        <input accept="image/*" className={`${inputClass} py-2`} id="image" name="image" type="file" />
                    </label>

                    {user.imageUrl && (
                        <label className="flex items-center gap-2 text-sm text-am-ink-2">
                            <input className="h-4 w-4 accent-am-primary" name="removeImage" type="checkbox" value="true" />
                            Видалити поточний аватар
                        </label>
                    )}
                </div>

                <button className={buttonClasses({variant: "primary"})} disabled={isSaving} type="submit">
                    {isSaving ? "Зберігаємо…" : "Зберегти"}
                </button>
            </form>

            {passwordSlot}

            <form className="grid gap-4 rounded-am-md border border-am-danger-soft bg-am-danger-soft p-5" onSubmit={deleteAccount}>
                <div className="grid gap-1">
                    <h2 className="text-xl font-bold text-am-danger-ink">Видалення акаунта</h2>
                    <p className="text-sm text-am-danger-ink">
                        Це видалить профіль, списки, OAuth акаунти та всі пов’язані дані акаунта.
                    </p>
                </div>

                {deleteError && <p className="rounded-am-sm bg-am-surface px-3 py-2 text-sm text-am-danger-ink">{deleteError}</p>}

                <label className="grid gap-1.5 text-sm font-semibold text-am-danger-ink" htmlFor="confirmNickname">
                    Введіть нікнейм для підтвердження: {user.nickname}
                    <input
                        className="min-h-10 w-full min-w-0 rounded-am-sm border border-am-danger-soft bg-am-surface px-3 text-am-ink outline-none focus:border-am-danger"
                        id="confirmNickname"
                        name="confirmNickname"
                        required
                    />
                </label>

                <button className={buttonClasses({variant: "danger"})} disabled={isDeleting} type="submit">
                    {isDeleting ? "Видаляємо…" : "Видалити акаунт"}
                </button>
            </form>
        </div>
    );
}
