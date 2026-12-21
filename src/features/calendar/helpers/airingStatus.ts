import {kyivDateKey, kyivTimeLabel} from "@/features/calendar/helpers/kyivTime";

export type AiringStatusKind = "aired" | "today" | "future";
export type AiringStatus = {kind: AiringStatusKind; label: string};

// Статус серії відносно «зараз»: вже вийшла / сьогодні попереду / інший день.
// «Сьогодні» = той самий КАЛЕНДАРНИЙ київський день (не «у межах 24 год»).
export function airingStatus(airingAt: Date, now: Date): AiringStatus {
    if (airingAt.getTime() <= now.getTime()) {
        return {kind: "aired", label: "вже вийшло"};
    }

    const time = kyivTimeLabel(airingAt);
    if (kyivDateKey(airingAt) === kyivDateKey(now)) {
        return {kind: "today", label: `сьогодні о ${time}`};
    }

    return {kind: "future", label: `о ${time}`};
}
