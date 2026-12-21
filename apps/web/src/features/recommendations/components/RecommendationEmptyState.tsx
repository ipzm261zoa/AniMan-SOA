import Link from "next/link";
import {buttonClasses} from "@/components/ui/button";

type Props = {
    hasEnoughData: boolean;
    type?: "anime" | "manga";
};

export default function RecommendationEmptyState({hasEnoughData, type}: Props) {
    const catalogHref = type === "manga" ? "/manga" : "/anime";
    const secondCatalogHref = type === "manga" ? "/anime" : "/manga";
    const catalogLabel = type === "manga" ? "Перейти до манги" : "Перейти до аніме";
    const secondCatalogLabel = type === "manga" ? "Перейти до аніме" : "Перейти до манги";

    if (!hasEnoughData) {
        return (
            <div className="grid gap-3 rounded-am-md border border-am-border bg-am-surface-2 p-6 text-sm text-am-ink-2">
                <div>
                    <h2 className="text-lg font-bold text-am-ink">Недостатньо даних для рекомендацій</h2>
                    <p className="mt-2">
                        Додайте кілька творів у списки, поставте оцінки, залиште відгуки або додайте твори й людей в улюблене. Після цього система зможе знайти схожі жанри, студії, авторів і користувачів.
                    </p>
                </div>
                <div className="flex flex-wrap gap-3">
                    <Link className={buttonClasses({variant: "primary"})} href={catalogHref}>
                        {catalogLabel}
                    </Link>
                    <Link className={buttonClasses({variant: "outline"})} href={secondCatalogHref}>
                        {secondCatalogLabel}
                    </Link>
                </div>
            </div>
        );
    }

    return (
        <div className="grid gap-2 rounded-am-md border border-am-border bg-am-surface-2 p-5 text-sm text-am-ink-2">
            <h2 className="text-base font-bold text-am-ink">Рекомендацій за цими параметрами немає</h2>
            <p>
                Спробуйте зменшити мінімальний бал, змінити метод рекомендацій або прибрати частину фільтрів. Якщо у списках багато творів зі статусом “Кинуто”, пов&apos;язані франшизи також можуть бути приховані.
            </p>
        </div>
    );
}
