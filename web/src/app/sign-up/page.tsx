import Link from "next/link";
import { Suspense } from "react";
import { AuthScene, StepTrack } from "@/components/auth/auth-scene";
import { OAuthErrorNotice, ProviderButtons } from "@/components/auth/oauth";

export const metadata = { title: "Create your identity · ECHO" };

export default function SignUpPage() {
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
      <StepTrack step={1} />
      <h2 className="font-serif text-3xl text-white">Your story begins here.</h2>
      <p className="mt-2 mb-6 text-white/60">Join Echo. Be someone only you can be.</p>
      <Suspense fallback={null}>
        <OAuthErrorNotice />
      </Suspense>
      <ProviderButtons prefix="With" layout="row" />
      <p className="mt-6 text-xs leading-relaxed text-white/45">
        Echo is for adults, 18 and over. Google or Apple shares your name and email with us. We ask
        for an alias and your date of birth, and keep the alias and the year.{" "}
        <Link href="/data" className="text-accent hover:underline">
          See everything Echo keeps.
        </Link>
      </p>
      <p className="mt-6 text-center text-sm text-white/55">
        Already have an account?{" "}
        <Link href="/sign-in" className="text-accent hover:underline">
          Sign in
        </Link>
      </p>
    </AuthScene>
  );
}
