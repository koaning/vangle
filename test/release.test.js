import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { githubRepo, releaseChangelog, siteLinks, unreleasedNotes } from "../site/release.js";
import { version } from "../tangle.js";

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), "utf8");
const PACKAGE = JSON.parse(read("package.json")).version;

const LOG = `# Changelog

Intro.

## Unreleased

### Added

- A thing.

## 0.2.0 - 2026-12-02

- The first one.
`;

test("unreleasedNotes: the notes up to the next version", () => {
  assert.equal(unreleasedNotes(LOG), "### Added\n\n- A thing.");
  assert.equal(unreleasedNotes("# Changelog\n\n## Unreleased\n\n- Last.\n"), "- Last.");
  assert.throws(() => unreleasedNotes("# Changelog\n"), /no "## Unreleased"/);
});

test("releaseChangelog: dates the notes and leaves an empty Unreleased above them", () => {
  const { text, notes } = releaseChangelog(LOG, "0.3.0", "2027-01-05");
  assert.equal(notes, "### Added\n\n- A thing.");
  assert.match(text, /## Unreleased\n\n## 0\.3\.0 - 2027-01-05\n\n### Added\n\n- A thing\.\n\n## 0\.2\.0/);
  assert.equal(unreleasedNotes(text), "");
});

test("releaseChangelog: refuses empty notes, a version it has, or a bad version", () => {
  const { text } = releaseChangelog(LOG, "0.3.0", "2027-01-05");
  assert.throws(() => releaseChangelog(text, "0.4.0", "2027-02-01"), /nothing under/);
  assert.throws(() => releaseChangelog(LOG, "0.2.0", "2027-02-01"), /already has a section for 0\.2\.0/);
  assert.throws(() => releaseChangelog(LOG, "v0.3", "2027-02-01"), /isn't a version/);
});

test("githubRepo and siteLinks: owner/repo from the remote, docs links to the site", () => {
  assert.equal(githubRepo("git@github.com:koaning/vangle.git"), "koaning/vangle");
  assert.equal(githubRepo("https://github.com/koaning/vangle\n"), "koaning/vangle");
  assert.throws(() => githubRepo("https://example.com/x/y"), /isn't a GitHub repository/);
  assert.equal(
    siteLinks("- [`<t-popover>`](t-popover.md), [rows](t-formula-dag.md#rows) and [a site](https://semver.org/)", "koaning/vangle"),
    "- [`<t-popover>`](https://koaning.github.io/vangle/docs/t-popover.html), [rows](https://koaning.github.io/vangle/docs/t-formula-dag.html#rows) and [a site](https://semver.org/)",
  );
});

test("the version is only in package.json, and the bundles carry it", () => {
  assert.match(PACKAGE, /^\d+\.\d+\.\d+$/);
  assert.equal(version, PACKAGE);
  assert.match(read("tangle.js"), new RegExp(`^// tangle\\.js ${PACKAGE.replace(/\./g, "\\.")}:`));
  assert.match(read("tangle.css"), new RegExp(`^/\\* tangle\\.css ${PACKAGE.replace(/\./g, "\\.")}:`));
});

test("install links have no version, so they load the newest release", () => {
  const files = ["README.md", "llms.txt", "index.md", ...readdirSync(new URL("../docs", import.meta.url)).filter((f) => f.endsWith(".md")).map((f) => `docs/${f}`)];
  for (const file of files) assert.doesNotMatch(read(file), /vangle@v?\d/, `${file} pins a version`);
});

test("the changelog has an Unreleased section, and its links point at pages that exist", () => {
  const log = read("docs/changelog.md");
  assert.doesNotThrow(() => unreleasedNotes(log));
  for (const [, page] of log.matchAll(/\]\(([\w-]+)\.md/g)) assert.ok(read(`docs/${page}.md`), page);
});

test("the Python package takes its version from package.json, not one of its own", () => {
  const pyproject = read("python/pyproject.toml");
  assert.match(pyproject, /^dynamic = \["version"\]$/m);
  assert.doesNotMatch(pyproject, /^version\s*=/m);
  assert.match(pyproject, /^\[tool\.hatch\.version\]\npath = "\.\.\/package\.json"$/m);
});
