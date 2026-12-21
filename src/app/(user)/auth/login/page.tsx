import { LoginForm } from "@/features/auth/components/LoginForm";
import { AuthShell } from "@/features/auth/components/AuthShell";
import {buildMetadata} from "@/lib/helpers/metadata";

export const metadata = buildMetadata({
    title: "Вхід",
    description: "Увійдіть до свого облікового запису AniMan.",
    noindex: true,
});

type Props = {
    searchParams: Promise<{
        next?: string;
    }>;
};

export default async function Page({searchParams}: Props) {
    const {next} = await searchParams;

    return (
        <AuthShell subtitle="Увійдіть, щоб продовжити ваші списки та відгуки." title="З поверненням">
            <LoginForm nextPath={next} />
        </AuthShell>
    );
}
