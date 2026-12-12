import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { prisma } from "./prisma";

/** The signed-in user, or null. Call it on the server, in every page, route and action that needs a user. */
export async function getUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user ?? null;
}

/** For pages: a signed-out visitor goes to the sign-in page. */
export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/sign-in");
  return user;
}

/** For pages: the user and their profile. No sign-in goes to /sign-in, no profile goes to /welcome to finish setting up. */
export async function requireProfile() {
  const user = await requireUser();
  const profile = await prisma.profile.findUnique({ where: { userId: user.id } });
  if (!profile) redirect("/welcome");
  return { user, profile };
}
