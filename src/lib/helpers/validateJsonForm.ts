type ApiValidationResponse = {
    success?: boolean;
    message?: string;
    error?: string;
}

export async function validateJsonForm(
    url: string,
    method: "POST" | "PATCH",
    submitData: unknown,
) {
    const response = await fetch(`${url}?validateOnly=true`, {
        method,
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify(submitData),
    });

    const data = (await response.json().catch(() => null)) as ApiValidationResponse | null;

    if (!response.ok || !data?.success) {
        throw new Error(
            data?.message ||
            data?.error ||
            `Помилка ${response.status}: ${response.statusText}`
        );
    }
}
