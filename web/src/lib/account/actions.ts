"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/session";
import { matchesConfirmation } from "./confirm";
import { deleteAccount } from "./delete";
import type { DeleteState } from "./types";

export async function deleteAccountAction(
  _previous: DeleteState,
  form: FormData,
): Promise<DeleteState> {
  const user = await getUser();
  if (!user) redirect("/sign-in");

  // The person types their alias, or the word "delete" if they never finished setting up.
  const profile = await prisma.profile.findUnique({
    where: { userId: user.id },
    select: { alias: true },
  });
  const expected = profile?.alias ?? "delete";
  if (!matchesConfirmation(String(form.get("confirm") ?? ""), expected)) {
    return { error: `Type ${expected} to confirm.` };
  }

  await auth.api.signOut({ headers: await headers() }).catch(() => undefined); // clears the cookie while the session still exists
  await deleteAccount(prisma, user.id);
  redirect("/goodbye");
}
