export type JsonFormMethod = "POST" | "PATCH";

type ApiSubmitResponse = {
    success?: boolean;
    message?: string;
    error?: string;
};

export async function submitJsonForm<TResponse extends ApiSubmitResponse>(
    url: string,
    method: JsonFormMethod,
    submitData: unknown,
) {
    const response = await fetch(url, {
        method,
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(submitData),
    });

    const data = (await response.json().catch(() => null)) as TResponse | null;

    if (!response.ok) {
        throw new Error(
            data?.message ||
            data?.error ||
            `Помилка ${response.status}: ${response.statusText}`
        );
    }

    if (!data?.success) {
        throw new Error(data?.message || data?.error || "Операція не виконана");
    }

    return data;
}
