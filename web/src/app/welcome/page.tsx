import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthScene } from "@/components/auth/auth-scene";
import { OnboardingForm } from "@/components/auth/onboarding-form";
import { prisma } from "@/lib/prisma";
import { suggestAlias } from "@/lib/profile-rules";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Welcome · ECHO" };

async function Onboarding() {
  const user = await requireUser(); // not signed in: sent to /sign-in
  const profile = await prisma.profile.findUnique({ where: { userId: user.id } });
  if (profile) redirect("/");
  return <OnboardingForm defaultAlias={suggestAlias(user.name)} />;
}

export default function WelcomePage() {
  return (
    <AuthScene
      eyebrow="Beyond the ordinary"
      title={
        <>
          A thousand worlds.
          <br />
          One <em className="text-accent italic">you.</em>
        </>
      }
      copy={[
        "Some stories are read. Others are lived.",
        "Find your people. Shape your story.",
        "Leave a memory that lasts.",
      ]}
      caption="AETHERIA · One of the worlds waiting for you"
    >
      <Suspense fallback={<p className="text-white/60">One moment…</p>}>
        <Onboarding />
      </Suspense>
    </AuthScene>
  );
}
