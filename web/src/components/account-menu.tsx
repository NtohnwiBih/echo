import Link from "next/link";
import { signOutAction } from "@/lib/account-actions";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/session";

/** The round initial at the right of the header, with a menu. Signed-out visitors see a sign-in link instead. */
export async function AccountMenu() {
  const user = await getUser();
  if (!user) {
    return (
      <Link href="/sign-in" className="text-sm text-white/65 hover:text-white">
        Sign in
      </Link>
    );
  }
  const profile = await prisma.profile.findUnique({
    where: { userId: user.id },
    select: { alias: true },
  });
  const initial = (profile?.alias ?? user.name ?? "?").charAt(0).toUpperCase();

  return (
    <details className="relative">
      <summary
        aria-label="Account menu"
        className="border-line bg-surface grid size-9 cursor-pointer list-none place-items-center rounded-full border font-serif text-white [&::-webkit-details-marker]:hidden"
      >
        {initial}
      </summary>
      <div className="border-line bg-surface absolute right-0 z-10 mt-2 w-60 rounded-xl border p-2 text-sm shadow-xl">
        <p className="px-3 py-2 text-white/60">
          {profile ? `@${profile.alias}` : "Finish setting up"}
          <span className="block truncate text-xs text-white/40">{user.email}</span>
        </p>
        <Link href="/enter" className="block rounded-lg px-3 py-2 text-white/80 hover:bg-white/5">
          Replay the opening
        </Link>
        <form action={signOutAction}>
          <button
            type="submit"
            className="w-full rounded-lg px-3 py-2 text-left text-white/80 hover:bg-white/5"
          >
            Sign out
          </button>
        </form>
      </div>
    </details>
  );
}
