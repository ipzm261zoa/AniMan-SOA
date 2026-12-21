import "dotenv/config";
import {generateEpisodeNotifications} from "@/features/notifications/data/generate";
import {prisma} from "@/lib/prisma";

async function main(): Promise<void> {
    const result = await generateEpisodeNotifications(new Date());
    console.log(`Епізодів оброблено: ${result.episodesProcessed}, сповіщень створено: ${result.notificationsCreated}`);
    await prisma.$disconnect();
}

main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
});
