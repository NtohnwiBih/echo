import Link from "next/link";
import { EchoBrand } from "@/components/echo-brand";

export const metadata = { title: "Goodbye · ECHO" };

export default function GoodbyePage() {
  return (
    <div className="mx-auto max-w-md px-6 py-10">
      <EchoBrand />
      <h1 className="mt-16 font-serif text-5xl leading-none text-white">Your account is gone.</h1>
      <p className="mt-5 leading-relaxed text-white/65">
        Your sign-in, profile, conversations and memories have been deleted. Thank you for trying
        Echo.
      </p>
      <Link href="/" className="text-accent mt-8 inline-block hover:underline">
        Back to the start
      </Link>
    </div>
  );
}
