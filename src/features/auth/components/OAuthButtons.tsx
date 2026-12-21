"use client";

import Image from "next/image";

function getOAuthPath(provider: "google" | "x", nextPath?: string) {
    const params = new URLSearchParams();

    if (nextPath) {
        params.set("next", nextPath);
    }

    const query = params.toString();

    return `/api/auth/oauth/${provider}${query ? `?${query}` : ""}`;
}

export function OAuthButtons({nextPath}: {nextPath?: string}) {
    return (
        <div className="grid gap-3">
            <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-wide text-am-ink-4">
                <span className="h-px flex-1 bg-am-border" />
                <span>або</span>
                <span className="h-px flex-1 bg-am-border" />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
                <a
                    className="flex min-h-10 items-center justify-center gap-2 rounded-am-sm border border-am-border-strong bg-am-surface px-3 text-sm font-semibold text-am-ink transition hover:bg-am-surface-2"
                    href={getOAuthPath("google", nextPath)}
                >
                    <Image alt="" height={16} src="/static/google.svg" width={16} />
                    <span>Google</span>
                </a>
                <a
                    className="flex min-h-10 items-center justify-center gap-2 rounded-am-sm border border-am-border-strong bg-am-surface px-3 text-sm font-semibold text-am-ink transition hover:bg-am-surface-2"
                    href={getOAuthPath("x", nextPath)}
                >
                    <Image alt="" height={14} src="/static/x.svg" width={14} />
                    <span>X</span>
                </a>
            </div>
        </div>
    );
}
