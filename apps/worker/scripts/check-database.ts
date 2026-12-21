import "../src/env";
import { prisma } from "@handigo/db";

try {
  const result = await prisma.$queryRaw<Array<{ database: string; role: string }>>`
    SELECT current_database() AS database, current_user AS role
  `;
  console.log("Worker database connection verified:", result[0]);
} finally {
  await prisma.$disconnect();
}
