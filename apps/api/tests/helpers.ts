import { prisma } from "../src/lib/prisma";

export async function resetDb() {
  await prisma.transaction.deleteMany();
  await prisma.purpose.deleteMany();
  await prisma.user.deleteMany();
}

export function uniqueEmail(prefix: string) {
  return `${prefix}-${process.hrtime.bigint()}@example.com`;
}
