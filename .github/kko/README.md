# Public KKO catalog

This workflow publishes approved official card faces to kartomantik-assets.pages.dev on changes to the main catalog, card art or this builder. It is independent of the DeckomantiK website. The website continues to use its bundled files. No API credentials are required to build images locally.

- The assets-only branch codex/kko-public-assets holds the shared sprites, 150 Italian originals from the Kartomantik Codex, and reviewed French renderings. Its commit is pinned in the workflow. Do not merge this branch into main.
- approved.json lists each allowed card, set and number. Unknown IDs are ignored. To release a new set, first clear its public assets for distribution, then extend the registry, data loader, renderer, inventory assertions and client catalog. Never commit private beta material to this public repository.
- Original images have priority. Unchanged French cards use the reviewed proofs. Changing French text or printed characteristics triggers composition with the current renderer. Missing translations, overflow in generated effects or broken images fail the build. After a template change, run the manual workflow with rerender enabled and refresh the approved proofs before the next release.
- The publication job receives only the completed site and deploys to the main Pages branch. Its Cloudflare credential comes from KKO_CLOUDFLARE_API_TOKEN and the account ID from KKO_CLOUDFLARE_ACCOUNT_ID. The workflow does not run on pull requests.

For local verification use Node 24, clone the assets branch into .github/kko/assets at the exact revision in the workflow, run npm ci in .github/kko, install Chromium with Playwright, then run node .github/kko/build.cjs out at the repository root with a fresh output directory. Set RERENDER=true to test the full composition path. Use the resulting catalog.json and cards folder to refresh the optional KKO offline fallback. Sources for the Italian expansion are listed in sources-it.json.
