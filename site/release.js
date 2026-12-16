// Releases the version in package.json. Run it with `make release`, with
// origin/main checked out (on main, or detached at origin/main, as in a worktree),
// after a commit that bumps the version there.
//
// package.json is the only place the version is written. Everything else
// follows from it: the bundles name it (site/bundle.js), the docs show it, and
// this script turns it into the rest of a release:
// 1. checks that the checkout is clean, at origin/main and passes the tests, that the tag
//    doesn't exist yet, and that docs/changelog.md has notes under "Unreleased";
// 2. moves those notes under a heading for the version, with today's date;
// 3. commits that, tags it v<version>, and pushes both;
// 4. makes a GitHub release with the notes, and clears jsDelivr's cache of the
//    unversioned URLs, which serve the newest tag.
// The Python package goes to PyPI by hand afterwards, with `make pypi`, from the
// same checkout: HEAD is at the new tag then.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SEMVER = /^\d+\.\d+\.\d+(?:-[\w.]+)?$/;
const UNRELEASED = /^## Unreleased[ \t]*\n/m;

/** The notes under "## Unreleased", up to the next version's heading. */
export function unreleasedNotes(changelog) {
  const start = changelog.match(UNRELEASED);
  if (!start) throw new Error('docs/changelog.md has no "## Unreleased" section');
  const rest = changelog.slice(start.index + start[0].length);
  const end = rest.search(/^## /m);
  return (end < 0 ? rest : rest.slice(0, end)).trim();
}

/**
 * The changelog with its unreleased notes moved under a heading for `version`,
 * and an empty "Unreleased" left above it for the next one.
 */
export function releaseChangelog(changelog, version, date) {
  if (!SEMVER.test(version)) throw new Error(`"${version}" isn't a version like 1.2.3`);
  const notes = unreleasedNotes(changelog);
  if (!notes) throw new Error('docs/changelog.md has nothing under "## Unreleased" to release');
  if (new RegExp(`^## ${version.replace(/\./g, "\\.")}\\b`, "m").test(changelog)) {
    throw new Error(`docs/changelog.md already has a section for ${version}`);
  }
  return { text: changelog.replace(UNRELEASED, `## Unreleased\n\n## ${version} - ${date}\n`), notes };
}

/** owner/repo of the GitHub remote. */
export function githubRepo(url) {
  const m = url.trim().match(/github\.com[:/]([\w.-]+\/[\w.-]+?)(?:\.git)?$/);
  if (!m) throw new Error(`origin isn't a GitHub repository: ${url}`);
  return m[1];
}

/** The notes with their links to other docs pages pointing at the published docs site instead. */
export function siteLinks(notes, repo) {
  const [owner, name] = repo.split("/");
  const site = `https://${owner.toLowerCase()}.github.io/${name}/`;
  return notes.replace(/\]\(([\w-]+)\.md(#[\w-]+)?\)/g, (_, page, hash = "") => `](${site}docs/${page}.html${hash})`);
}

const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { cwd: ROOT, encoding: "utf8", ...opts }).trim();
const show = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, stdio: "inherit" });

function release() {
  const { version } = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  const tag = `v${version}`;
  const fail = (message) => {
    console.error(`make release: ${message}`);
    process.exit(1);
  };

  if (run("git", ["status", "--porcelain"])) fail("commit or stash your changes first");
  run("git", ["fetch", "--tags", "origin"]);
  if (run("git", ["rev-parse", "HEAD"]) !== run("git", ["rev-parse", "origin/main"])) {
    fail("release from origin/main: check out main and pull, or `git checkout --detach origin/main`");
  }
  if (run("git", ["tag", "--list", tag])) fail(`${tag} already exists: bump the version in package.json first`);

  const path = join(ROOT, "docs", "changelog.md");
  const date = new Date().toISOString().slice(0, 10);
  let changed;
  try {
    changed = releaseChangelog(readFileSync(path, "utf8"), version, date);
  } catch (error) {
    fail(error.message);
  }

  writeFileSync(path, changed.text);
  show("make", ["build"]);
  show("make", ["test"]);
  show("git", ["commit", "--quiet", "-am", `Release ${tag}`]);
  show("git", ["tag", "-a", tag, "-m", `vangle ${version}\n\n${changed.notes}`]);
  show("git", ["push", "--atomic", "origin", "HEAD:refs/heads/main", tag]);

  const repo = githubRepo(run("git", ["remote", "get-url", "origin"]));
  execFileSync("gh", ["release", "create", tag, "--title", `vangle ${version}`, "--notes-file", "-"], {
    cwd: ROOT,
    input: siteLinks(changed.notes, repo),
    stdio: ["pipe", "inherit", "inherit"],
  });

  // The unversioned URLs serve the newest tag, but jsDelivr caches them for up to a day.
  for (const file of ["tangle.js", "tangle.min.js", "tangle.css", "tangle.min.css"]) {
    try {
      run("curl", ["-fsS", "-o", "/dev/null", `https://purge.jsdelivr.net/gh/${repo}/${file}`]);
    } catch {
      console.error(`Couldn't clear jsDelivr's cache of ${file}; it updates within a day anyway.`);
    }
  }
  console.log(`Released ${tag}. Run make pypi now to put the Python package on PyPI too.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) release();
