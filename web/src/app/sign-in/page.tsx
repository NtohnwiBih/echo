import Link from "next/link";
import { Suspense } from "react";
import { AuthScene } from "@/components/auth/auth-scene";
import { OAuthErrorNotice, ProviderButtons } from "@/components/auth/oauth";

export const metadata = { title: "Sign in · ECHO" };

export default function SignInPage() {
  return (
    <AuthScene
      eyebrow="The story continues"
      title={
        <>
          A thousand worlds.
          <br />
          Still <em className="text-accent italic">you.</em>
        </>
      }
      copy={[
        "Some stories never leave you.",
        "Return to the worlds that move you.",
        "There is always another chapter.",
      ]}
      caption="AETHERIA · A world worth returning to"
    >
      <p className="mb-8 text-xs tracking-[0.3em] text-white/45 uppercase">Sign in to Echo</p>
      <h2 className="font-serif text-3xl text-white">Welcome back.</h2>
      <p className="mt-2 mb-6 text-white/60">Your story is far from over.</p>
      <Suspense fallback={null}>
        <OAuthErrorNotice />
      </Suspense>
      <ProviderButtons prefix="Sign in with" layout="stack" />
      <p className="mt-8 text-center text-sm text-white/55">
        New to Echo?{" "}
        <Link href="/sign-up" className="text-accent hover:underline">
          Create your identity
        </Link>
      </p>
    </AuthScene>
  );
}
