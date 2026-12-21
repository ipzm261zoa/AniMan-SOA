export const PASSWORD_MIN_LENGTH = 8;

type PasswordChangeInput = {
    hasPassword: boolean;
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
};

// Чисті правила валідації зміни/встановлення паролю (без доступу до БД) — спільні для роуту й тестів.
// OAuth-користувач без паролю встановлює перший пароль без поля «поточний».
export function validatePasswordChange({hasPassword, currentPassword, newPassword, confirmPassword}: PasswordChangeInput): string | null {
    if (hasPassword && !currentPassword) {
        return "Введіть поточний пароль";
    }

    if (newPassword.length < PASSWORD_MIN_LENGTH) {
        return `Новий пароль має містити щонайменше ${PASSWORD_MIN_LENGTH} символів`;
    }

    if (newPassword !== confirmPassword) {
        return "Паролі не збігаються";
    }

    return null;
}
