import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";

export async function renderSetupPage() {
  const [template, styles, script] = await Promise.all(
    ["setup.html", "setup.css", "setup.mjs"].map((name) =>
      readFile(new URL(name, import.meta.url), "utf8"),
    ),
  );
  const nonce = randomBytes(18).toString("base64");
  const html = template
    .replaceAll("{{NONCE}}", nonce)
    .replace("{{STYLES}}", () => styles)
    .replace("{{SCRIPT}}", () => script);
  return { html, nonce };
}
