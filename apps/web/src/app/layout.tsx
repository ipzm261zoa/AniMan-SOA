import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import {UserListStatusProvider} from "@/components/media/UserListStatusProvider";
import "@/styles/globals.css";

export const metadata: Metadata = {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: {
        default: "AniMan • аніме та манга українською",
        template: "%s • AniMan",
    },
    description:
        "AniMan — українська онлайн-енциклопедія аніме та манги: каталог із рейтингами й рецензіями, персональні рекомендації, календар виходу серій і власні списки перегляду.",
    applicationName: "AniMan",
    openGraph: {
        type: "website",
        siteName: "AniMan",
        locale: "uk_UA",
        title: "AniMan • аніме та манга українською",
        description: "Каталог аніме та манги українською: рейтинги, рецензії, рекомендації та списки перегляду.",
    },
    twitter: {
        card: "summary",
        title: "AniMan • аніме та манга українською",
        description: "Каталог аніме та манги українською: рейтинги, рецензії, рекомендації та списки перегляду.",
    },
};

export default function RootLayout({
                                       children,
                                   }: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="uk-UA" className="bg-am-bg">
            <body className="min-h-screen flex flex-col text-am-ink-2 antialiased sm:pt-12">
                <UserListStatusProvider>
                    <Header />

                    <main className="w-full max-w-7xl flex-1 mx-auto border-x border-am-border bg-am-surface px-2 py-5 shadow-am-1 sm:px-6 lg:px-8">
                        {children}
                    </main>

                    <Footer />
                </UserListStatusProvider>
            </body>
        </html>
    );
}
