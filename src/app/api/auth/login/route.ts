import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { setSessionCookie, verifyPassword } from "@/lib/auth";

export async function POST(request: Request) {
    try {
        const body = await request.json();
        const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
        const password = typeof body.password === "string" ? body.password : "";

        if (!email || !password) {
            return NextResponse.json({ error: "Вкажіть пошту і пароль" }, { status: 400 });
        }

        const user = await prisma.user.findUnique({
            where: { email },
            select: {
                id: true,
                nickname: true,
                email: true,
                password: true,
                roles: { select: { role: { select: { key: true } } } },
            },
        });

        if (!user?.password || !verifyPassword(password, user.password)) {
            return NextResponse.json({ error: "Неправильна пошта або пароль" }, { status: 401 });
        }

        const roles = user.roles.map((entry) => entry.role.key);
        const response = NextResponse.json({
            success: true,
            user: {
                id: user.id,
                nickname: user.nickname,
                email: user.email,
                roles,
            },
        });
        setSessionCookie(response, user.id, roles);

        return response;
    } catch (error) {
        console.error("Login error:", error);
        return NextResponse.json({ error: "Не вдалося увійти" }, { status: 500 });
    }
}
