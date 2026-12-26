"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { checkBirthDate, validateAlias } from "@/lib/profile-rules";
import type { ProfileFormState } from "@/lib/profile-types";
import { getUser } from "@/lib/session";

/** Postgres code P2002: a unique value already exists. */
function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: unknown }).code === "P2002"
  );
}

export async function completeProfileAction(
  previous: ProfileFormState,
  form: FormData,
): Promise<ProfileFormState> {
  const attempt = (previous?.attempt ?? 0) + 1;
  const alias = String(form.get("alias") ?? "").trim();
  const birthDate = String(form.get("birthDate") ?? "");

  const user = await getUser();
  if (!user) redirect("/sign-in");
  if (await prisma.profile.findUnique({ where: { userId: user.id } })) redirect("/enter");

  const aliasProblem = validateAlias(alias);
  if (aliasProblem) return { attempt, step: 2, error: aliasProblem, alias, birthDate };

  const birth = checkBirthDate(birthDate);
  if (!birth.ok) {
    if (birth.tooYoung) {
      // Do not keep the sign-in of someone we then refuse: sign out, then delete the account just created.
      await auth.api.signOut({ headers: await headers() }).catch(() => undefined);
      await prisma.user.delete({ where: { id: user.id } });
      return { attempt, step: 3, error: birth.message, alias, birthDate, ended: true };
    }
    return { attempt, step: 3, error: birth.message, alias, birthDate };
  }

  try {
    await prisma.profile.create({
      data: {
        userId: user.id,
        alias,
        aliasKey: alias.toLowerCase(),
        birthYear: birth.birthYear, // the day and month are not stored
        adultConfirmedAt: new Date(),
      },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { attempt, step: 2, error: "That alias is taken. Try another.", alias, birthDate };
    }
    throw error;
  }
  redirect("/enter"); // outside the try: redirect works by throwing
}
