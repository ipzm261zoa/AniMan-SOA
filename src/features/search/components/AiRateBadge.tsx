import {rateStatusView} from "@/features/search/aiParse";
import type {AiRateStatus} from "@/features/search/ai-types";

// Індикатор квоти AI-пошуку: «ти X/денний · спільне Y/глобальний». Червоніє, коли ліміт вичерпано.
export default function AiRateBadge({status, className}: {status: AiRateStatus; className?: string}) {
    const view = rateStatusView(status);
    return (
        <p className={`text-xs text-am-ink-3 ${className ?? ""}`}>
            AI-ліміт за добу —{" "}
            <span className={view.userAtLimit ? "font-semibold text-am-danger" : "text-am-ink-2"}>ти {view.userText}</span>
            {" · "}
            <span className={view.globalAtLimit ? "font-semibold text-am-danger" : "text-am-ink-2"}>спільне {view.globalText}</span>
        </p>
    );
}
