import {PrismaPg} from "@prisma/adapter-pg";
import {PrismaClient} from "../generated/prisma/client";

const OWN_MODELS = new Set(["RecommendationFeedback", "UserContentExclusion"]);
const READ_OPERATIONS = new Set([
    "findUnique", "findUniqueOrThrow", "findFirst", "findFirstOrThrow", "findMany", "count", "aggregate", "groupBy",
]);

/// Сервіс змінює лише власні таблиці. Дані ядра доступні тільки для читання.
export function assertAllowed(model: string, operation: string): void {
    if (!OWN_MODELS.has(model) && !READ_OPERATIONS.has(operation)) {
        throw new Error(`Таблицею ${model} володіє ядро: операцію ${operation} заборонено`);
    }
}

export function createDatabase(databaseUrl: string) {
    return new PrismaClient({adapter: new PrismaPg({connectionString: databaseUrl})}).$extends({
        query: {
            $allModels: {
                async $allOperations({model, operation, args, query}) {
                    assertAllowed(model, operation);

                    return query(args);
                },
            },
        },
    });
}

export type Database = ReturnType<typeof createDatabase>;
