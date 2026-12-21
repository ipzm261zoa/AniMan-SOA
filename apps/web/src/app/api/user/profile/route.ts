import {NextResponse} from "next/server";
import {clearSessionCookie, getCurrentUser} from "@/lib/auth";
import {deleteCloudinaryImage, uploadCloudinaryImage} from "@/lib/helpers/cloudinary";
import {prisma} from "@/lib/prisma";

function normalizeEmail(value: unknown) {
    const email = typeof value === "string" ? value.trim().toLowerCase() : "";

    return email || null;
}

async function deleteProfileImage(imageUrl: string | null | undefined) {
    try {
        await deleteCloudinaryImage(imageUrl);
    } catch (error) {
        console.error("Не вдалося видалити зображення профілю Cloudinary:", error);
    }
}

export async function PATCH(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const formData = await request.formData();
    const nickname = typeof formData.get("nickname") === "string" ? String(formData.get("nickname")).trim() : "";
    const email = normalizeEmail(formData.get("email"));
    const image = formData.get("image");
    const removeImage = formData.get("removeImage") === "true";

    if (nickname.length < 4) {
        return NextResponse.json({error: "Нікнейм має містити щонайменше 4 символи"}, {status: 400});
    }

    if (nickname.length > 10) {
        return NextResponse.json({error: "Нікнейм має містити не більше 10 символів"}, {status: 400});
    }

    if (email && !email.includes("@")) {
        return NextResponse.json({error: "Вкажіть коректну пошту"}, {status: 400});
    }

    const existingNickname = await prisma.user.findUnique({
        where: {nickname},
        select: {id: true},
    });

    if (existingNickname && existingNickname.id !== user.id) {
        return NextResponse.json({error: "Такий нікнейм вже зайнятий"}, {status: 409});
    }

    if (email) {
        const existingEmail = await prisma.user.findUnique({
            where: {email},
            select: {id: true},
        });

        if (existingEmail && existingEmail.id !== user.id) {
            return NextResponse.json({error: "Така пошта вже використовується"}, {status: 409});
        }
    }

    const previousUser = await prisma.user.findUnique({
        where: {id: user.id},
        select: {imageUrl: true},
    });
    let imageUrl = previousUser?.imageUrl ?? null;

    if (image instanceof File && image.size > 0) {
        try {
            const uploadedImage = await uploadCloudinaryImage(image, "profile");

            imageUrl = uploadedImage.url;
        } catch (error) {
            const message = error instanceof Error ? error.message : "Не вдалося завантажити аватар";

            return NextResponse.json({error: message}, {status: 400});
        }
    } else if (removeImage) {
        imageUrl = null;
    }

    const updatedUser = await prisma.user.update({
        where: {id: user.id},
        data: {
            nickname,
            email,
            imageUrl,
        },
        select: {
            nickname: true,
            email: true,
            imageUrl: true,
        },
    });

    if (previousUser?.imageUrl && previousUser.imageUrl !== imageUrl) {
        await deleteProfileImage(previousUser.imageUrl);
    }

    return NextResponse.json({success: true, user: updatedUser});
}

export async function DELETE(request: Request) {
    const user = await getCurrentUser();

    if (!user) {
        return NextResponse.json({error: "Потрібно увійти"}, {status: 401});
    }

    const body = await request.json();
    const confirmNickname = typeof body.confirmNickname === "string" ? body.confirmNickname.trim() : "";

    if (confirmNickname !== user.nickname) {
        return NextResponse.json({error: "Нікнейм підтвердження не збігається"}, {status: 400});
    }

    const deletedUser = await prisma.user.delete({
        where: {id: user.id},
        select: {imageUrl: true},
    });

    await deleteProfileImage(deletedUser.imageUrl);

    const response = NextResponse.json({success: true});

    clearSessionCookie(response);

    return response;
}
