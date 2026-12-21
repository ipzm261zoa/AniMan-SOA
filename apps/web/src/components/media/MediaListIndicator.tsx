"use client";

import {BookmarkIcon, CheckIcon, CloseIcon, PauseIcon, PlayIcon, RefreshIcon} from "@/components/ui/icons";
import {getListStatusColor, getListStatusTone, LIST_STATUS_HEADER_CLASS} from "@/lib/helpers/mediaList";
import {useMediaListStatus} from "@/components/media/UserListStatusProvider";

// Символ-іконка статусу замість тексту (компактно, без обрізання). Тон передає колір.
function StatusIcon({status, size = 18}: {status: string; size?: number}) {
    switch (status) {
        case "Планую":
            return <BookmarkIcon size={size} />;
        case "Переглянуто":
        case "Прочитано":
            return <CheckIcon size={size} />;
        case "Відкладено":
            return <PauseIcon size={size} />;
        case "Передивляюся":
            return <RefreshIcon size={size} />;
        case "Кинуто":
            return <CloseIcon size={size} />;
        default:
            // Дивлюся / Читаю
            return <PlayIcon size={size} />;
    }
}

// Індикатор «у списку»: кольорова рамка (inset box-shadow — не ріжеться overflow) + іконка статусу в кутку постера.
// Рендериться всередині `relative`-постера/картки.
export default function MediaListIndicator({type, id}: {type: "anime" | "manga"; id: number}) {
    const status = useMediaListStatus(type, id);

    if (!status) {
        return null;
    }

    return (
        <>
            <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 z-10"
                style={{borderRadius: "inherit", boxShadow: `inset 0 0 0 2px ${getListStatusColor(status)}`}}
            />
            <span
                className={`pointer-events-none absolute left-1 top-1 z-20 inline-flex items-center justify-center rounded-am-sm p-1 shadow-am-1 ${LIST_STATUS_HEADER_CLASS[getListStatusTone(status)]}`}
                title={`У списку: ${status}`}
            >
                <StatusIcon status={status} />
                <span className="sr-only">У списку: {status}</span>
            </span>
        </>
    );
}
