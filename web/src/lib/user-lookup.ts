import type { PrismaClient } from "@/generated/prisma/client";

/** For maintenance scripts: the id of the account whose email is in ECHO_EMAIL (set it in .env). */
export async function devUserId(prisma: PrismaClient): Promise<string> {
  const email = process.env.ECHO_EMAIL;
  if (!email) throw new Error("set ECHO_EMAIL in .env to the email of the account to use");
  const user = await prisma.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    select: { id: true },
  });
  if (!user) throw new Error(`no account with the email ${email}: sign in once first`);
  return user.id;
}
