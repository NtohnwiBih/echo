import type { ReactNode } from "react";
import { Suspense } from "react";
import { DeleteAccount } from "@/components/account/delete-account";
import { SiteNav } from "@/components/site-nav";
import { prisma } from "@/lib/prisma";
import { getUser } from "@/lib/session";

export const metadata = { title: "What Echo keeps · ECHO" };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-line border-t py-8">
      <h2 className="font-serif text-2xl text-white">{title}</h2>
      <div className="mt-3 max-w-2xl leading-relaxed text-white/70">{children}</div>
    </section>
  );
}

async function DeleteSection() {
  const user = await getUser();
  if (!user) return <p className="text-white/60">Sign in to delete your account.</p>;
  const profile = await prisma.profile.findUnique({
    where: { userId: user.id },
    select: { alias: true },
  });
  return <DeleteAccount expected={profile?.alias ?? "delete"} />;
}

export default function DataPage() {
  return (
    <div className="mx-auto max-w-4xl px-6 pb-24">
      <SiteNav current="Data" />
      <p className="mt-14 text-xs tracking-[0.3em] text-white/45 uppercase">Nothing is hidden</p>
      <h1 className="mt-4 font-serif text-6xl leading-none text-white">What Echo keeps</h1>
      <p className="mt-5 mb-10 max-w-xl text-lg leading-relaxed text-white/65">
        Echo is a personal project run by one person. This page lists everything it stores about
        you, and how to remove it.
      </p>

      <Section title="Your sign-in">
        <p>
          When you connect with Google, Echo receives your name, email address and profile picture.
          It also records the sessions that keep you signed in, with the network address and browser
          name of each one, and the tokens Google issues at sign-in, which Echo does not use
          afterwards.
        </p>
      </Section>
      <Section title="Your profile">
        <p>
          The alias you chose, the year you were born, and the time you confirmed that you are an
          adult. The day and month of your birth are never stored.
        </p>
      </Section>
      <Section title="Your conversations">
        <p>
          Every message you and a character write, with the time. Characters read your recent
          messages to answer you.
        </p>
      </Section>
      <Section title="Your memories">
        <p>
          Short notes that a character keeps about you, such as your name or a fact you shared. Each
          one records the message it came from. You can read, change or delete any of them on the
          memories page. Each memory also has a list of numbers computed from its words, which is
          how a character finds it later. It is deleted with the memory.
        </p>
      </Section>
      <Section title="Reports you send">
        <p>
          If you report a reply, Echo keeps the reply, the reason you chose and your note, so the
          person who runs Echo can review it. Reports are deleted with your account.
        </p>
      </Section>
      <Section title="Technical logs">
        <p>
          For each reply: which model answered, how long it took, how many tokens it used, and which
          version of the prompt was in use. These logs hold no message text.
        </p>
      </Section>
      <Section title="What Echo does not do">
        <ul className="list-disc space-y-2 pl-5">
          <li>It does not sell or share your data.</li>
          <li>
            The AI models run on the computer that runs Echo, so your messages are not sent to an AI
            company.
          </li>
          <li>
            Your conversations are not used to train models. If that ever changes, you will be asked
            first, separately.
          </li>
        </ul>
      </Section>
      <Section title="Who can see it">
        <p>
          The person who runs Echo can read the database when fixing problems or checking quality.
          Nobody else has access.
        </p>
      </Section>
      <Section title="Delete your account">
        <p className="mb-5">
          Deleting your account removes your sign-in, profile, conversations and memories at once.
          The technical logs stay, with no link to you.
        </p>
        <Suspense fallback={null}>
          <DeleteSection />
        </Suspense>
      </Section>
    </div>
  );
}
