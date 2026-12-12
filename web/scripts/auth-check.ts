/**
 * Checks that the sign-in guards hold, from the outside, with no session.
 * Start the dev server first (npm run dev). Usage: npx tsx scripts/auth-check.ts [base url]
 */
const base = process.argv[2] ?? "http://localhost:3000";

let failures = 0;
function check(label: string, ok: boolean, detail: string) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${label} (${detail})`);
}

const isRedirectToSignIn = (res: Response) =>
  res.status >= 300 && res.status < 400 && (res.headers.get("location") ?? "").includes("/sign-in");

async function main() {
  // Pages that need an account send a signed-out visitor to the sign-in page.
  for (const path of ["/memories", "/stories/mira", "/welcome"]) {
    const res = await fetch(base + path, { redirect: "manual" });
    check(
      `${path} redirects a signed-out visitor`,
      isRedirectToSignIn(res),
      `${res.status} ${res.headers.get("location") ?? ""}`,
    );
  }

  // Pages that must stay open.
  for (const path of ["/", "/sign-in", "/sign-up"]) {
    const res = await fetch(base + path, { redirect: "manual" });
    check(`${path} is public`, res.status === 200, String(res.status));
  }

  // The chat API refuses without a session, even though a proxy exists: each route checks for itself.
  const chat = await fetch(base + "/api/chat", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: "{}",
  });
  check("POST /api/chat with no session is 401", chat.status === 401, String(chat.status));

  // A made-up session cookie is not a session.
  const forged = await fetch(base + "/memories", {
    redirect: "manual",
    headers: { cookie: "better-auth.session_token=forged.value" },
  });
  check("a forged session cookie is refused", isRedirectToSignIn(forged), String(forged.status));

  // Only Google and Apple sign-in exist: the email and password endpoint must not work.
  const password = await fetch(base + "/api/auth/sign-in/email", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "someone@example.com", password: "not-a-real-password" }),
  });
  check(
    "email and password sign-in is switched off",
    password.status !== 200,
    String(password.status),
  );
}

main()
  .then(() => {
    console.log(failures ? `\n${failures} failed` : "\nAll guards hold.");
    process.exit(failures ? 1 : 0);
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error, "\nIs the dev server running?");
    process.exit(1);
  });
