import {NextResponse} from "next/server";
import {getCurrentUser, hashPassword, verifyPassword} from "@/lib/auth";
import {validatePasswordChange} from "@/features/auth/helpers/passwordChange";
import {prisma} from "@/lib/prisma";

export async function PUT(request: Request) {
    const sessionUser = await getCurrentUser();

    if (!sessionUser) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const body = await request.json();
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const newPassword = typeof body.newPassword === "string" ? body.newPassword : "";
    const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";

    const account = await prisma.user.findUnique({
        where: {id: sessionUser.id},
        select: {password: true},
    });

    if (!account) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const hasPassword = Boolean(account.password);
    const validationError = validatePasswordChange({hasPassword, currentPassword, newPassword, confirmPassword});

    if (validationError) {
        return NextResponse.json({error: validationError}, {status: 400});
    }

    if (hasPassword && !verifyPassword(currentPassword, account.password!)) {
        return NextResponse.json({error: "Поточний пароль неправильний"}, {status: 400});
    }

    await prisma.user.update({
        where: {id: sessionUser.id},
        data: {password: hashPassword(newPassword)},
    });

    return NextResponse.json({success: true});
}
