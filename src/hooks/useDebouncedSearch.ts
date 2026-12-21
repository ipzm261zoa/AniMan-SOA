"use client";

import {useEffect, useState} from "react";

type UseDebouncedSearchOptions<Response, Result> = {
    delay?: number;
    minLength?: number;
    initialQuery?: string;
    getErrorMessage: () => string;
    getUrl: (query: string) => string;
    parseResults: (data: Response) => Result[];
};

export function useDebouncedSearch<Response, Result>({
    delay = 250,
    minLength = 2,
    initialQuery = "",
    getErrorMessage,
    getUrl,
    parseResults,
}: UseDebouncedSearchOptions<Response, Result>) {
    const [query, setQuery] = useState(initialQuery);
    const [results, setResults] = useState<Result[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        const trimmedQuery = query.trim();

        if (trimmedQuery.length < minLength) {
            return;
        }

        const controller = new AbortController();
        const timeoutId = window.setTimeout(async () => {
            setLoading(true);
            setError("");

            try {
                const response = await fetch(getUrl(trimmedQuery), {
                    signal: controller.signal,
                });
                const data = await response.json() as Response;

                if (!response.ok) {
                    throw new Error(getErrorMessage());
                }

                setResults(parseResults(data));
            } catch (error) {
                if (error instanceof DOMException && error.name === "AbortError") return;
                setError(error instanceof Error ? error.message : getErrorMessage());
            } finally {
                setLoading(false);
            }
        }, delay);

        return () => {
            controller.abort();
            window.clearTimeout(timeoutId);
        };
    }, [delay, getErrorMessage, getUrl, minLength, parseResults, query]);

    const updateQuery = (nextQuery: string) => {
        setQuery(nextQuery);
        if (nextQuery.trim().length < minLength) {
            setResults([]);
        }
    };

    const clearSearch = () => {
        setQuery("");
        setResults([]);
        setError("");
    };

    return {
        canSearch: query.trim().length >= minLength,
        clearSearch,
        error,
        loading,
        query,
        results,
        setQuery: updateQuery,
    };
}
