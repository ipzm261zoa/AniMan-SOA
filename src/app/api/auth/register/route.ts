import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";

function normalizeEmail(email: unknown) {
    return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const nickname = typeof body.nickname === "string" ? body.nickname.trim() : "";
        const email = normalizeEmail(body.email);
        const password = typeof body.password === "string" ? body.password : "";
        const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";

        if (nickname.length < 4) {
            return NextResponse.json({ error: "Ім'я має містити щонайменше 4 символи" }, { status: 400 });
        }

        if (nickname.length > 10) {
            return NextResponse.json({ error: "Ім'я має містити менше 10 символів" }, { status: 400 });
        }

        if (!email || !email.includes("@")) {
            return NextResponse.json({ error: "Вкажіть коректну пошту" }, { status: 400 });
        }

        if (password !== confirmPassword) {
            return NextResponse.json({ error: "Паролі не збігаються" }, { status: 400 });
        }

        const existingUser = await prisma.user.findUnique({
            where: { email },
            select: { id: true },
        });

        if (existingUser) {
            return NextResponse.json({ error: "Користувач з такою поштою вже існує" }, { status: 409 });
        }

        const user = await prisma.user.create({
            data: {
                nickname,
                email,
                password: hashPassword(password),
            },
            select: {
                id: true,
                nickname: true,
                email: true,
            },
        });

        const response = NextResponse.json({ success: true, user });
        setSessionCookie(response, user.id, []);

        return response;
    } catch (error) {
        console.error("Registration error:", error);
        return NextResponse.json({ error: "Не вдалося зареєструватися" }, { status: 500 });
    }
}
