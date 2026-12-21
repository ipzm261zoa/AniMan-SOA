"use client";

export type LanguageFieldType = "ua" | "romaji" | "en" | "jp";

type Props = {
    field: LanguageFieldType;
    value: string;
    subject?: string;
};

const hasLatin = (value: string) => /\p{Script=Latin}/u.test(value);
const hasCyrillic = (value: string) => /\p{Script=Cyrillic}/u.test(value);
const hasJapanese = (value: string) => /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Han}]/u.test(value);

function getWarning(field: LanguageFieldType, value: string, subject: string) {
    const text = value.trim();

    if (!text) return null;

    if (field === "ua" && hasLatin(text) && !hasCyrillic(text)) {
        return `Схоже, ${subject} українською заповнено латиницею. Якщо це romaji або англійський варіант, краще перенести у відповідне поле.`;
    }

    if ((field === "romaji" || field === "en") && hasCyrillic(text)) {
        return `Схоже, тут є кирилиця. Для українського варіанта краще використати поле українською.`;
    }

    if (field === "jp" && !hasJapanese(text) && (hasLatin(text) || hasCyrillic(text))) {
        return `Схоже, це не японський запис. Якщо це romaji, український або англійський варіант, краще перенести у відповідне поле.`;
    }

    return null;
}

export default function LanguageFieldWarning({field, value, subject = "значення"}: Props) {
    const warning = getWarning(field, value, subject);

    if (!warning) return null;

    return (
        <p className="mt-1 text-xs leading-4 text-amber-700">
            {warning}
        </p>
    );
}
