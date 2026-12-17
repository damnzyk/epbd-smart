/**
 * Checks the parent login flow and data isolation (acceptance tests 1-3) against the
 * Supabase project in .env.local, using the same server code the app uses.
 *
 * Usage: npm run check:parent   (after db:push and db:seed)
 *
 * Uses only the FAKE pilot data. Creates temporary lockout rows for made-up test IPs
 * and removes them at the end.
 */
import { config } from "dotenv";
import { randomUUID } from "node:crypto";

config({ path: ".env.local", quiet: true });

async function main() {
  // Imported after dotenv so the server modules see the environment.
  const { attemptParentLogin, throttleKeys } = await import("../src/lib/parent/auth");
  const { getDashboard, getSubjectDetail } = await import("../src/lib/parent/data");
  const { signParentSession, verifyParentSession, nowSeconds } = await import("../src/lib/parent/session-token");
  const { createServiceClient } = await import("../src/lib/supabase/admin");
  const { STUDENTS, MAIN_CLASS, OTHER_CLASS } = await import("./seed/data");

  const secret = process.env.SESSION_SECRET ?? "";
  const db = createServiceClient();
  let failures = 0;
  const check = (name: string, ok: boolean) => {
    console.log(`${ok ? "LULUS" : "GAGAL"}  ${name}`);
    if (!ok) failures++;
  };

  const { data: classes, error } = await db.from("classes").select("name, qr_token");
  if (error || !classes) throw new Error("Could not load classes: run the seed first");
  const tokenFor = (name: string) => classes.find((c) => c.name === name)!.qr_token as string;
  const mainToken = tokenFor(MAIN_CLASS);
  const otherToken = tokenFor(OTHER_CLASS);

  const [aisyah, daniel, hafiz] = STUDENTS;
  const usedKeys: string[] = [];
  const freshIp = () => {
    const ip = `test-${randomUUID()}`;
    return ip;
  };
  const login = async (token: string, childIc: string, guardianIc: string, ip: string) => {
    usedKeys.push(...throttleKeys(ip, childIc));
    return attemptParentLogin({ token, childIc, guardianIc, ip });
  };

  try {
    // Acceptance 1: guardian of Aisyah sees only Aisyah.
    const ok = await login(mainToken, aisyah.ic, aisyah.guardianIc, freshIp());
    check("penjaga Aisyah boleh log masuk", ok.ok);
    if (!ok.ok) throw new Error("Cannot continue without a session");
    const dashboard = await getDashboard(ok.session.sid, ok.session.since);
    check("papan utama menunjukkan Aisyah sahaja", dashboard.studentName === aisyah.name);
    check("papan utama ada 5 mata pelajaran", dashboard.cards.length === 5);
    const sj = await getSubjectDetail(ok.session.sid, "SJ");
    check("butiran SJ hanya ada 3 rekod Aisyah", sj?.history.length === 3);

    const again = await login(mainToken, aisyah.ic, aisyah.guardianIc, freshIp());
    check("log masuk kedua tahu masa lawatan terakhir", again.ok && again.session.since !== null);

    // Acceptance 2: changing student_id in the session does not work.
    const token = await signParentSession(ok.session, secret);
    const [payload, signature] = token.split(".");
    const { data: other } = await db.from("students").select("id").eq("name", daniel.name).single();
    const forgedPayload = Buffer.from(JSON.stringify({ ...ok.session, sid: other!.id })).toString("base64url");
    check(
      "cookie dengan student_id diubah ditolak",
      (await verifyParentSession(`${forgedPayload}.${signature}`, secret)) === null,
    );
    check(
      "cookie asal diterima",
      (await verifyParentSession(`${payload}.${signature}`, secret))?.sid === ok.session.sid,
    );
    check("cookie dengan kunci lain ditolak", (await verifyParentSession(token, `${secret}x`)) === null);
    const expired = await signParentSession({ ...ok.session, exp: nowSeconds() - 1 }, secret);
    check("cookie tamat tempoh (30 minit) ditolak", (await verifyParentSession(expired, secret)) === null);

    // Wrong combinations.
    check("KP penjaga salah: tidak sepadan", !(await login(mainToken, aisyah.ic, daniel.guardianIc, freshIp())).ok);
    const wrongClass = await login(otherToken, aisyah.ic, aisyah.guardianIc, freshIp());
    check("QR kelas lain: tidak sepadan", !wrongClass.ok && wrongClass.reason === "no_match");
    const badQr = await login("0123456789abcdef0123456789abcdef0000", aisyah.ic, aisyah.guardianIc, freshIp());
    check("QR tidak sah ditolak", !badQr.ok && badQr.reason === "invalid_qr");

    // Blocked guardian (e.g. court order).
    await db.from("guardians").update({ blocked: true }).eq("student_id", ok.session.sid);
    const blocked = await login(mainToken, aisyah.ic, aisyah.guardianIc, freshIp());
    await db.from("guardians").update({ blocked: false }).eq("student_id", ok.session.sid);
    check("penjaga yang disekat tidak boleh log masuk", !blocked.ok && blocked.reason === "no_match");

    // Acceptance 3: 5 failures lock for 15 minutes, per child IC and per IP.
    for (let i = 0; i < 5; i++) await login(mainToken, hafiz.ic, "000000-00-0000", freshIp());
    const lockedIc = await login(mainToken, hafiz.ic, hafiz.guardianIc, freshIp());
    check(
      "5 cubaan gagal (KP anak sama): dikunci walaupun maklumat betul",
      !lockedIc.ok && lockedIc.reason === "locked",
    );

    const attackerIp = freshIp();
    for (let i = 0; i < 5; i++) await login(mainToken, `12010${i}-01-0000`, "000000-00-0000", attackerIp);
    const lockedIp = await login(mainToken, daniel.ic, daniel.guardianIc, attackerIp);
    check("5 cubaan gagal (IP sama): IP dikunci", !lockedIp.ok && lockedIp.reason === "locked");
    check("IP lain masih boleh log masuk", (await login(mainToken, daniel.ic, daniel.guardianIc, freshIp())).ok);
  } finally {
    await db.rpc("login_clear", { p_keys: [...new Set(usedKeys)] });
  }

  console.log(failures === 0 ? "\nSemua semakan ibu bapa lulus." : `\n${failures} semakan gagal.`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((error: unknown) => {
  console.error("Check failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
