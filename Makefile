.PHONY: all build docs site test serve dev notebook pr release wheel pypi

# Rebuild everything and run the tests.
all: build test

# Bundle src/ into tangle.js and tangle.css (and the notebook widget's files), then rebuild the docs. Both bundles
# are committed, since they are what pages load; `make test` fails if they're stale.
build:
	node site/bundle.js
	node site/widget.js
	$(MAKE) docs

# Generate docs/*.html from docs/*.md, and index.html from index.md. The HTML is gitignored.
docs:
	node site/build.js

# Assemble the site that GitHub Pages publishes in _site/.
site: build
	rm -rf _site && mkdir -p _site/docs _site/site
	cp index.html index.md tangle.js tangle.css llms.txt _site/
	cp docs/*.html docs/*.md _site/docs/
	cp -R docs/data _site/docs/
	cp site/site.css site/site.js site/favicon.svg _site/site/

test:
	node --test

# Serve the site at http://localhost:8000 (or another port: make serve PORT=8080).
PORT ?= 8000
serve:
	python3 -m http.server $(PORT)

# Serve the site like `make serve`, but rebuild the HTML when the Markdown changes
# and reload open pages on any change.
dev:
	PORT=$(PORT) node site/serve.js

# Open the notebook demo (python/demo.py) in marimo, in a sandbox that uv builds from the
# dependencies at the top of demo.py. They include vangle from python/, installed editable, so it
# uses the widget files this builds first. --watch reloads the notebook when demo.py changes.
notebook:
	node site/widget.js
	uvx marimo -y edit --sandbox --watch python/demo.py

# Release the version in package.json: bump it there in a commit on main, then run
# this with origin/main checked out. It dates the "Unreleased" notes in docs/changelog.md, tags v<version>, pushes,
# and makes a GitHub release. See site/release.js. Then `make pypi` uploads the Python package.
release:
	node site/release.js

# Build the Python package's wheel in python/dist/, after the JavaScript tests, and run the
# Python tests (python/tests/) against that wheel, installed on its own, so they fail if
# it's missing the widget's files. The version comes from package.json. No sdist: it
# couldn't find package.json, and the wheel works everywhere.
wheel: build test
	rm -rf python/dist
	cd python && uv build --wheel
	cd python && uv run --isolated --no-project --with dist/vangle-*.whl --with pytest pytest -q tests

# Upload the wheel to PyPI. Run it by hand after `make release`, with the release's tag
# checked out: it stops if the checkout isn't clean, isn't at tag v<version>, or PyPI has
# that version already. uv asks for a token unless UV_PUBLISH_TOKEN is set.
pypi:
	@v=$$(node -p 'require("./package.json").version'); \
	test -z "$$(git status --porcelain)" || { git status --short; echo "Uncommitted changes: commit or drop them first."; exit 1; }; \
	git tag --points-at HEAD | grep -qx "v$$v" || { echo "HEAD isn't tagged v$$v. Run make release first, then check out v$$v."; exit 1; }; \
	! curl -sf -o /dev/null "https://pypi.org/pypi/vangle/$$v/json" || { echo "vangle $$v is on PyPI already."; exit 1; }
	$(MAKE) wheel
	uv publish python/dist/vangle-*.whl

# Test, then push the current branch and open a pull request against main,
# filled in from the commits. Commit your work first.
pr: test
	@test "$$(git branch --show-current)" != main || { echo "On main: create a branch first."; exit 1; }
	@test -z "$$(git status --porcelain)" || { git status --short; echo "Uncommitted changes. Commit them first."; exit 1; }
	git push -u origin HEAD
	@gh pr view --json url -q "\"Already open: \" + .url" 2>/dev/null || gh pr create --base main --fill
