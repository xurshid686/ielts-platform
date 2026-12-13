// `npm run save-dev` — commit current work to the dev branch, push it, and
// deploy a Vercel PREVIEW aliased to a stable dev URL for testing.
// Optional commit message: `npm run save-dev -- "what changed"`.
import { execSync } from "node:child_process";
import { cpSync, mkdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const NAME = "Xurshid";
const EMAIL = "aliqulovxurshid24@gmail.com";
const DEV_ALIAS = "ielts-platform-dev.vercel.app";
const GITHUB_ORIGIN = "https://github.com/xurshid686/ielts-platform.git";

const env = { ...process.env, CI: "1" };
const sh = (cmd, cwd) => execSync(cmd, { stdio: "inherit", cwd, env });
const cap = (cmd, cwd) => execSync(cmd, { encoding: "utf8", cwd, env }).toString();
const q = (value) => `"${String(value).replaceAll('"', "")}"`;

// Always work on dev.
const branch = cap("git rev-parse --abbrev-ref HEAD").trim();
if (branch !== "dev") {
  console.log(`Switching to dev (was ${branch})…`);
  sh("git checkout dev");
}

// Commit any changes.
if (cap("git status --porcelain").trim()) {
  const msg =
    process.argv.slice(2).join(" ") ||
    `dev: update ${new Date().toISOString().slice(0, 16).replace("T", " ")}`;
  sh("git add -A");
  sh(`git -c user.name="${NAME}" -c user.email="${EMAIL}" commit -m ${JSON.stringify(msg)}`);
} else {
  console.log("No file changes to commit.");
}

// Push dev.
sh("git push -u origin dev");

// Deploy a preview and alias it to the stable dev URL.
// Vercel only attaches the Preview (dev) database keys when the uploaded
// folder has a real .git directory and a GitHub origin. A worktree's .git
// is a file, so deploying this folder directly publishes a preview with no
// keys and every page returns 500.
console.log("\nDeploying dev preview…");
const root = cap("git rev-parse --show-toplevel").trim();
let origin = "";
try {
  origin = cap("git remote get-url origin").trim();
} catch {
  origin = "";
}
const githubOrigin = origin.includes("github.com") ? origin : GITHUB_ORIGIN;
const direct =
  statSync(join(root, ".git")).isDirectory() && githubOrigin === origin;
const checkout = direct
  ? root
  : join(tmpdir(), `ielts-dev-preview-${Date.now()}`);
if (!direct) {
  sh(`git clone --shared --branch dev --single-branch ${q(root)} ${q(checkout)}`);
  sh(`git -C ${q(checkout)} remote set-url origin ${q(githubOrigin)}`);
  const vercelDir = join(checkout, ".vercel");
  mkdirSync(vercelDir, { recursive: true });
  cpSync(join(root, ".vercel", "project.json"), join(vercelDir, "project.json"));
}
let output = "";
try {
  output = cap("npx vercel deploy --yes", checkout);
} finally {
  if (!direct) rmSync(checkout, { recursive: true, force: true });
}
const url = (output.match(/https:\/\/[a-z0-9-]+\.vercel\.app/gi) || []).pop();
if (url) {
  try {
    sh(`npx vercel alias set ${url} ${DEV_ALIAS}`);
  } catch (e) {
    console.warn("Could not set the dev alias:", e.message);
  }
}

console.log(`\n✅ Saved to dev. Test it here: https://${DEV_ALIAS}`);
if (url) console.log(`   (this exact build: ${url})`);
console.log('When it looks good, run "npm run go-live".');
