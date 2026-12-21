// Нейтральний глобальний лоадер для маршрутів без власного скелетона.
export default function Loading() {
    return (
        <div aria-busy="true" aria-label="Завантаження" className="grid min-h-[60vh] place-items-center" role="status">
            <div className="h-9 w-9 animate-spin rounded-full border-2 border-am-border border-t-am-primary" />
        </div>
    );
}
