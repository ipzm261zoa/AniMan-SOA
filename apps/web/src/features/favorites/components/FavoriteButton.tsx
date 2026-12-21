'use client';

import Link from "next/link";
import {useRouter} from "next/navigation";
import {useState} from "react";
import {FAVORITE_LIMIT, type FavoriteRouteType} from "@/features/favorites/helpers/favorites";
import {buttonClasses} from "@/components/ui/button";
import {HeartIcon} from "@/components/ui/icons";

type Props = {
    type: FavoriteRouteType;
    id: number;
    isAuthenticated: boolean;
    initialIsFavorite: boolean;
    initialFavoriteCount: number;
};

type FavoriteResponse = {
    error?: string;
    isFavorite?: boolean;
    favoriteCount?: number;
};

function formatCount(value: number) {
    return new Intl.NumberFormat("uk-UA").format(value);
}

export default function FavoriteButton({
    type,
    id,
    isAuthenticated,
    initialIsFavorite,
    initialFavoriteCount,
}: Props) {
    const router = useRouter();
    const [isFavorite, setIsFavorite] = useState(initialIsFavorite);
    const [favoriteCount, setFavoriteCount] = useState(initialFavoriteCount);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState("");

    if (!isAuthenticated) {
        return (
            <Link
                className={buttonClasses({variant: "soft", size: "md", full: true})}
                href={`/auth/login?next=/${type}/${id}`}
            >
                <HeartIcon size={15} /> У вибране · {formatCount(favoriteCount)}
            </Link>
        );
    }

    async function toggleFavorite() {
        setIsLoading(true);
        setError("");

        const response = await fetch(`/api/favorites/${type}/${id}`, {
            method: isFavorite ? "DELETE" : "POST",
        });
        const data = (await response.json()) as FavoriteResponse;

        setIsLoading(false);

        if (!response.ok) {
            setError(data.error || `У вибраному може бути максимум ${FAVORITE_LIMIT} елементів`);
            return;
        }

        setIsFavorite(Boolean(data.isFavorite));

        if (typeof data.favoriteCount === "number") {
            setFavoriteCount(data.favoriteCount);
        }

        router.refresh();
    }

    return (
        <div className="grid gap-1.5">
            <button
                aria-pressed={isFavorite}
                className={buttonClasses({
                    variant: isFavorite ? "danger" : "soft",
                    size: "md",
                    full: true,
                    className: isFavorite ? "bg-am-danger-soft" : "",
                })}
                disabled={isLoading}
                onClick={toggleFavorite}
                type="button"
            >
                <HeartIcon size={15} /> {isFavorite ? "У вибраному" : "У вибране"} · {formatCount(favoriteCount)}
            </button>
            {error && (
                <span className="text-center text-xs font-medium text-am-danger">
                    {error}
                </span>
            )}
        </div>
    );
}
