import { NotFoundState } from "@/components/ui/StateBlocks";

export default function NotFound() {
    return <NotFoundState title="Сторінка недоступна" message="Перевірте адрес або повернутися на головну сторінку" href="/" action="Головна" />;
}
