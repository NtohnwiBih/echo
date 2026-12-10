/** What a server action tells the page. Kept out of the "use server" file, which may export only functions. */
export type ActionResult =
  { ok: true; content?: string; count?: number } | { ok: false; message: string };
