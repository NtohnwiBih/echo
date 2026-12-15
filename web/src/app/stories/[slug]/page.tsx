import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChatView } from "@/components/chat/chat-view";
import { getCharacterBySlug } from "@/lib/characters";
import { loadThread } from "@/lib/chat/conversations";
import { getStory } from "@/lib/chat/stories";
import { prisma } from "@/lib/prisma";
import { requireProfile } from "@/lib/session";

type Params = Promise<{ slug: string }>;

async function Chat({ params }: { params: Params }) {
  const { slug } = await params;
  const character = getCharacterBySlug(slug);
  const story = getStory(slug);
  if (!character || !story) notFound();

  const { user } = await requireProfile(); // signed out goes to /sign-in, no profile goes to /welcome
  const row = await prisma.character.findUnique({ where: { slug }, select: { id: true } });
  if (!row) notFound();
  const { conversationId, messages } = await loadThread(user.id, row.id);

  return (
    <ChatView
      slug={slug}
      name={character.name}
      subtitle={story.subtitle}
      opening={story.opening}
      suggestions={story.suggestions}
      thread={messages}
      conversationId={conversationId}
    />
  );
}

export default function Page({ params }: { params: Params }) {
  return (
    <Suspense fallback={<p className="text-muted p-8">Opening the story…</p>}>
      <Chat params={params} />
    </Suspense>
  );
}
