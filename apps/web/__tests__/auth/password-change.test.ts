import {describe, expect, it} from "vitest";
import {PASSWORD_MIN_LENGTH, validatePasswordChange} from "@/features/auth/helpers/passwordChange";

describe("validatePasswordChange", () => {
    const valid = "abcdefgh";

    it("вимагає поточний пароль, якщо він уже встановлений", () => {
        expect(
            validatePasswordChange({hasPassword: true, currentPassword: "", newPassword: valid, confirmPassword: valid}),
        ).toBe("Введіть поточний пароль");
    });

    it("не вимагає поточний пароль для OAuth-акаунта без паролю", () => {
        expect(
            validatePasswordChange({hasPassword: false, currentPassword: "", newPassword: valid, confirmPassword: valid}),
        ).toBeNull();
    });

    it("відхиляє надто короткий новий пароль", () => {
        const short = "a".repeat(PASSWORD_MIN_LENGTH - 1);

        expect(
            validatePasswordChange({hasPassword: false, currentPassword: "", newPassword: short, confirmPassword: short}),
        ).toBe(`Новий пароль має містити щонайменше ${PASSWORD_MIN_LENGTH} символів`);
    });

    it("вимагає збіг нового паролю з підтвердженням", () => {
        expect(
            validatePasswordChange({hasPassword: true, currentPassword: "old", newPassword: valid, confirmPassword: "abcdefgX"}),
        ).toBe("Паролі не збігаються");
    });

    it("повертає null для коректної зміни паролю", () => {
        expect(
            validatePasswordChange({hasPassword: true, currentPassword: "old", newPassword: valid, confirmPassword: valid}),
        ).toBeNull();
    });
});
