import { AuthShell } from "@/features/auth/components/AuthShell";
import { RegisterForm } from "@/features/auth/components/RegisterForm";
import {buildMetadata} from "@/lib/helpers/metadata";

export const metadata = buildMetadata({
    title: "Реєстрація",
    description: "Створіть обліковий запис на AniMan.",
    noindex: true,
});

export default function RegisterPage() {
    return (
        <AuthShell subtitle="Заведіть профіль за пів хвилини — і ваші списки будуть з вами на будь-якому пристрої." title="Створити акаунт">
            <RegisterForm />
        </AuthShell>
    );
}
