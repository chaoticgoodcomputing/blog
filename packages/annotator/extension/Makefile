# The settings to build with (settings/). The fork's own are the *-local ones.
SETTINGS_FILE := settings/firefox-local.json
# The fork's: 1 for a debug build, which posts its log to the service (src/background/debug-log.ts).
DEBUG_LOG :=
# The repository's dist/, where every project's build goes, this one's in its own folder: never
# removed whole, as it holds other projects' builds and files that are committed.
DIST := ../../../dist/annotator-extension
# The unpacked extension, as a browser loads it. Beside it are its archives.
BUILD := $(DIST)/unpacked

ROLLUP := node_modules/.bin/rollup
ESLINT := node_modules/.bin/eslint
MUSTACHE := node_modules/.bin/mustache
PRETTIER := node node_modules/.bin/prettier

.PHONY: default
default: help

.PHONY: help
help:
	@echo "make help              Show this help message"
	@echo "make dev               Watch for changes and build the browser-extension"
	@echo "make build             Create a build of the browser-extension"
	@echo "make lint              Run the code linter(s) and print any warnings"
	@echo "make checkformatting   Check code formatting"
	@echo "make format            Automatically format code"
	@echo "make test              Run the unit tests once"
	@echo "make sure              Make sure that the formatter, linter, tests, etc all pass"
	@echo "make clean             Delete development artefacts (cached files, "
	@echo "                       dependencies, etc)"

.PHONY: build
build: node_modules/.uptodate extension

.PHONY: dev
dev: node_modules/.uptodate
	pnpm exec gulp watch

.PHONY: clean
clean:
	rm -f node_modules/.uptodate
	rm -rf $(DIST)

# Removes the unpacked extension alone, keeping the rest of $(DIST): a signed .xpi can't be made again
# at the same version.
.PHONY: clean-build
clean-build:
	rm -rf $(BUILD)

################################################################################

# The `$(BUILD)/settings.json` target is always rebuilt in case the value of
# `SETTINGS_FILE` changed, but the output file is only updated if needed.
.PHONY: force
$(BUILD)/settings.json: force
	@mkdir -p $(dir $@)
	DEBUG_LOG=$(DEBUG_LOG) tools/settings.js $(SETTINGS_FILE) > $@.tmp
	rsync --checksum $@.tmp $@
	rm $@.tmp

EXTENSION_SRC := pdfjs help images options

.PHONY: extension
extension: $(BUILD)/extension.bundle.js
extension: $(BUILD)/manifest.json
extension: $(BUILD)/client/build
extension: $(BUILD)/client/app.html
extension: $(BUILD)/client/sidebar-api-relay.js
extension: $(BUILD)/client/sidebar-debug-log.js
extension: $(BUILD)/client/notebook.html
extension: $(BUILD)/client/profile.html
extension: $(BUILD)/unload-client.js
extension: $(BUILD)/LICENSE
extension: $(BUILD)/NOTICE.md
extension: $(BUILD)/licenses
extension: $(BUILD)/pdfjs-init.js
extension: $(addprefix $(BUILD)/,$(EXTENSION_SRC))

$(BUILD)/extension.bundle.js: src/background/*.ts rollup.config.js $(BUILD)/settings.json
	$(ROLLUP) -c rollup.config.js
$(BUILD)/manifest.json: src/manifest.json.mustache $(BUILD)/settings.json
	$(MUSTACHE) $(BUILD)/settings.json $< > $@
$(BUILD)/client/build: node_modules/hypothesis/build/manifest.json
	@mkdir -p $@
	cp -R node_modules/hypothesis/build/* $@
	@# The client's tests, which its test run leaves in its build.
	rm -f $@/scripts/test-inputs.js $@/scripts/tests.bundle.*
	@# The client's license, which its BSD 2-Clause terms ask a build to carry (NOTICE.md).
	cp node_modules/hypothesis/LICENSE $(dir $@)LICENSE
	@# Replace boot template with extension-specific URLs.
	node tools/render-boot-template.js $@/boot-template.js $@/boot.js
	rm $@/boot-template.js
	@# We can't leave the client manifest in the build or the Chrome Web Store
	@# will complain.
	rm $@/manifest.json
$(BUILD)/client/app.html: src/sidebar-app.html.mustache $(BUILD)/client $(BUILD)/settings.json
	tools/template-context-app.js $(BUILD)/settings.json | $(MUSTACHE) - $< >$@
$(BUILD)/client/sidebar-api-relay.js: src/sidebar-api-relay.js $(BUILD)/client/build
	cp $< $@
$(BUILD)/client/sidebar-debug-log.js: src/sidebar-debug-log.js $(BUILD)/client/build
	cp $< $@
$(BUILD)/client/notebook.html: $(BUILD)/client/app.html
	cp $< $@
$(BUILD)/client/profile.html: $(BUILD)/client/app.html
	cp $< $@
# The extension's own license, which its BSD 2-Clause terms ask a build to carry, and where it came from.
$(BUILD)/LICENSE: LICENSE
	cp $< $@
$(BUILD)/NOTICE.md: NOTICE.md
	cp $< $@
# The notices of the packages the bundles hold (licenses/): fails if a bundle holds one without.
.PHONY: $(BUILD)/licenses
$(BUILD)/licenses: $(BUILD)/extension.bundle.js $(BUILD)/client/build
	node tools/third-party.js check
$(BUILD)/unload-client.js: src/unload-client.js
	cp $< $@
$(BUILD)/pdfjs-%.js: src/pdfjs-%.js
	cp $< $@
$(BUILD)/pdfjs: src/vendor/pdfjs
	cp -R $< $@
$(BUILD)/%: src/%
	@mkdir -p $@
	cp -R $</* $@

# From no archive: zip would keep the files an earlier one holds and this build doesn't.
$(DIST)/%.zip $(DIST)/%.xpi: extension
	rm -f $@
	cd $(BUILD) && find . -not -path '*/\.*' -type f | zip -q -@ $(abspath $@)

################################################################################
# Signing, by Mozilla, for the fork's own installs: unlisted, never on
# addons.mozilla.org's listings. The API key and secret come from the
# environment, as web-ext reads them: WEB_EXT_API_KEY and WEB_EXT_API_SECRET
# (addons.mozilla.org's "Manage API Keys" page). The `sign` Nx target fills them
# from 1Password with `op run` (project.json).

# What a reviewer rebuilds the extension from (SOURCE.md), from the repository's
# last commit: the extension and the workspace's files, and the Hypothesis client, a
# submodule, at the commit the repository points at. `git archive` leaves a
# submodule out, so the two archives are made apart and put together.
REPO_ROOT := $(shell git rev-parse --show-toplevel)
CLIENT := packages/annotator/hypothesis-client/client
SOURCE_PATHS := packages/annotator/extension \
	package.json pnpm-lock.yaml pnpm-workspace.yaml .nvmrc

.PHONY: source
source:
	@mkdir -p $(DIST)
	@cd $(REPO_ROOT) && test -z "$$(git status --porcelain -- $(SOURCE_PATHS) $(CLIENT))" || \
		(echo "Commit the extension's and the client's changes first: its source archive is the last commit's." && exit 1)
	rm -rf $(DIST)/source $(DIST)/annotator-extension-source.zip && mkdir -p $(DIST)/source
	cd $(REPO_ROOT) && git archive HEAD -- $(SOURCE_PATHS) | tar -x -C $(abspath $(DIST)/source)
	cd $(REPO_ROOT) && git -C $(CLIENT) archive --prefix=$(CLIENT)/ "$$(git rev-parse HEAD:$(CLIENT))" | \
		tar -x -C $(abspath $(DIST)/source)
	cd $(DIST)/source && zip -q -r -X ../annotator-extension-source.zip .
	rm -rf $(DIST)/source

.PHONY: sign
sign: extension source
	@test -n "$$WEB_EXT_API_KEY" -a -n "$$WEB_EXT_API_SECRET" || \
		(echo "Set WEB_EXT_API_KEY and WEB_EXT_API_SECRET, addons.mozilla.org's API key and secret." && exit 1)
	node_modules/.bin/web-ext sign --source-dir $(BUILD) --artifacts-dir $(DIST) \
		--channel unlisted --upload-source-code $(DIST)/annotator-extension-source.zip

.PHONY: lint
lint: node_modules/.uptodate $(BUILD)/settings.json
	$(ESLINT) .
	pnpm run typecheck

.PHONY: checkformatting
checkformatting: node_modules/.uptodate
	$(PRETTIER) --check '**/*.{ts,js,cjs}'

.PHONY: format
format: node_modules/.uptodate
	$(PRETTIER) --list-different --write '**/*.{ts,js,cjs}'

.PHONY: test
test: node_modules/.uptodate
	pnpm exec gulp test

.PHONY: sure
sure: checkformatting lint test

# Dependencies come from the workspace's `pnpm install`, at the repository's root.
node_modules/.uptodate: package.json
	@test -d node_modules || (echo "Run pnpm install at the repository's root first." && exit 1)
	@touch $@
