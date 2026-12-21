import {NextRequest, NextResponse} from "next/server";
import {isCloudinaryFolder, uploadCloudinaryImage} from "@/lib/helpers/cloudinary";

export async function POST(request: NextRequest) {
    try {
        const formData = await request.formData();
        const file = formData.get("file");
        const folder = formData.get("folder");

        if (!(file instanceof File)) {
            return NextResponse.json(
                {error: "Файл зображення обов'язковий"},
                {status: 400},
            );
        }

        if (!isCloudinaryFolder(folder)) {
            return NextResponse.json(
                {error: "Неправильна папка для завантаження"},
                {status: 400},
            );
        }

        const result = await uploadCloudinaryImage(file, folder);

        return NextResponse.json({
            success: true,
            image: {
                publicId: result.publicId,
                url: result.url,
                width: result.width,
                height: result.height,
                format: result.format,
            },
        });
    } catch (error) {
        const message = error instanceof Error ? error.message : "Failed to upload image";

        return NextResponse.json(
            {error: message},
            {status: 500},
        );
    }
}
