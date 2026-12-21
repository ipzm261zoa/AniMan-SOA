"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function LogoutButton({ className = "text-left disabled:text-gray-300" }: { className?: string }) {
    const router = useRouter();
    const [isLoading, setIsLoading] = useState(false);

    async function logout() {
        setIsLoading(true);

        await fetch("/api/auth/logout", {
            method: "POST",
        });

        router.push("/auth/login");
        router.refresh();
    }

    return (
        <button className={className} disabled={isLoading} onClick={logout} type="button">
            Вийти
        </button>
    );
}
