import { connection } from "next/server";
import { Suspense } from "react";
import { MemoryManager, type MemoryGroupItem } from "@/components/memories/memory-manager";
import { SiteNav } from "@/components/site-nav";
import { characters } from "@/lib/characters";
import { describeSource, listMemories } from "@/lib/memory/manage";
import { memoryTier, timeAgo, toSecondPerson } from "@/lib/memory/present";
import { prisma } from "@/lib/prisma";
import { requireProfile } from "@/lib/session";

export const metadata = { title: "What they remember · ECHO" };

async function Memories() {
  await connection(); // read the database on each request, never at build time
  const { user } = await requireProfile(); // signed out goes to /sign-in, no profile goes to /welcome
  const memories = await listMemories(prisma, user.id);
  const now = new Date();

  // Every character appears, even one that remembers nothing yet.
  const groups: MemoryGroupItem[] = characters.map((character) => ({
    slug: character.slug,
    name: character.name,
    memories: memories
      .filter((memory) => memory.characterSlug === character.slug)
      .map((memory) => ({
        id: memory.id,
        tier: memoryTier(memory.importance),
        content: memory.content,
        display: toSecondPerson(memory.content),
        sourceText: describeSource(memory),
        added: timeAgo(memory.createdAt, now),
      })),
  }));
  return <MemoryManager initialGroups={groups} />;
}

export default function MemoriesPage() {
  return (
    <div className="relative">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[460px] bg-[radial-gradient(60%_60%_at_15%_0%,rgba(72,223,217,0.12),transparent)]"
      />
      <div className="relative mx-auto max-w-6xl px-6 pb-24">
        <SiteNav current="Memories" />
        <p className="mt-14 text-xs tracking-[0.3em] text-white/45 uppercase">Nothing is hidden</p>
        <h1 className="mt-4 font-serif text-6xl leading-none text-white">What they remember</h1>
        <p className="mt-5 max-w-xl text-lg leading-relaxed text-white/65">
          Every memory shapes how characters treat you. Inspect, correct, or let them forget.
        </p>
        <div className="mt-12">
          <Suspense fallback={<p className="text-white/60">Loading your memories…</p>}>
            <Memories />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
