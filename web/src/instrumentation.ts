export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { startMemoryJob } = await import("./lib/memory/background");
  startMemoryJob();
}
