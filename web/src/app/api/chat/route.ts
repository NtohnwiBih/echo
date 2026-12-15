import { z } from "zod";
import { markChatActivity } from "@/lib/activity";
import { getUser } from "@/lib/session";
import { loadHistory, resolveConversation } from "@/lib/chat/conversations";
import { encodeEvent, type ChatEvent } from "@/lib/chat/events";
import { chatQueue, gateway } from "@/lib/chat/instances";
import { getCharacterBySlug } from "@/lib/characters";
import { retrieveFacts } from "@/lib/content/retrieve";
import { prisma } from "@/lib/prisma";
import { buildMessages, buildStableSystemPrompt } from "@/lib/prompt";
import { buildSceneNotes, detectStance } from "@/lib/chat/stance";
import { retrievalQuery } from "@/lib/chat/retrieval-query";
import { createActionLimiter } from "@/lib/chat/actions";
import { createSentenceLimiter } from "@/lib/chat/sentences";
import { promptHash } from "@/lib/prompt-hash";
import { retrieveMemories } from "@/lib/memory/retrieve";

const bodySchema = z.object({
  character: z.string().min(1),
  message: z.string().trim().min(1).max(1000),
  conversationId: z.string().min(1).optional(),
});

export async function POST(request: Request) {
  const user = await getUser();
  if (!user) return Response.json({ error: "Sign in to chat." }, { status: 401 });
  const profile = await prisma.profile.findUnique({
    where: { userId: user.id },
    select: { alias: true },
  });
  if (!profile)
    return Response.json({ error: "Finish setting up your profile first." }, { status: 403 });
  markChatActivity();
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "invalid request" }, { status: 400 });
  }
  const { character: slug, message, conversationId: requestedId } = parsed.data;

  const character = getCharacterBySlug(slug);
  const row = character ? await prisma.character.findUnique({ where: { slug } }) : null;
  if (!character || !row) {
    return Response.json({ error: "unknown character" }, { status: 404 });
  }

  const conversationId = await resolveConversation({
    userId: user.id,
    characterId: row.id,
    requestedId,
  });
  if (!conversationId) {
    return Response.json({ error: "conversation not found" }, { status: 404 });
  }

  // History is read before the new message is saved, so it never includes it.
  const history = await loadHistory(conversationId);
  await prisma.message.create({
    data: { conversationId, role: "USER", content: message },
  });

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ChatEvent) => {
        try {
          controller.enqueue(encodeEvent(event));
        } catch {
          // the browser has gone away: nothing to send to
        }
      };

      send({ type: "queued", ahead: chatQueue.size });
      let reply = "";

      try {
        await chatQueue.run(async () => {
          const question = retrievalQuery(message, history);
          const [{ world, persona }, memories] = await Promise.all([
            retrieveFacts({ prisma, gateway, character: slug, question }),
            // If memory retrieval fails, Mira still answers, just without memories.
            retrieveMemories({
              prisma,
              gateway,
              userId: user.id,
              characterId: row.id,
              question,
            }).catch((error) => {
              console.error("memory retrieval failed", error);
              return [];
            }),
          ]);

          const assistant = await prisma.message.create({
            data: { conversationId, role: "ASSISTANT", content: "" },
            select: { id: true },
          });
          send({ type: "start", conversationId, messageId: assistant.id });

          try {
            const actionLimiter = createActionLimiter(1);
            const sentenceLimiter = createSentenceLimiter(3);
            for await (const piece of gateway.generate({
              messages: buildMessages({
                character,
                facts: world,
                persona,
                playerAlias: profile.alias,
                memories,
                sceneNotes: buildSceneNotes({
                  role: "newcomer",
                  stance: detectStance(message),
                }),
                history,
                userMessage: message,
              }),
              messageId: assistant.id,
              signal: request.signal,
              context: {
                promptHash: promptHash(buildStableSystemPrompt(character)),
                characterVersion: character.version,
              },
            })) {
              const { text, done } = sentenceLimiter.push(actionLimiter.push(piece));
              if (text) {
                reply += text;
                send({ type: "delta", text });
              }
              if (done) break; // leaving the loop closes the stream, so Ollama stops generating
            }
          } finally {
            // Saves the whole reply, or whatever arrived if the stream broke.
            await prisma.message.update({
              where: { id: assistant.id },
              data: { content: reply },
            });
          }
        });
        send({ type: "done" });
      } catch (error) {
        if (!request.signal.aborted) {
          console.error("chat failed", error);
          send({
            type: "error",
            message: "Mira can't answer right now. Please try again.",
          });
        }
      } finally {
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
