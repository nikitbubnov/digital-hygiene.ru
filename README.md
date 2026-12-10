# Digital Hygiene — isolated access preview

Deploy a Worker with the DB binding and apply the D1 migration. PREVIEW_OPEN=1 permits the temporary free questionnaire flow and test-code import. Keep it unset for a sale-only launch. TEST_CODE_HASHES is a comma-separated list of SHA-256 digests of test codes, server-only. Configure ADMIN_TOKEN as a secret. Do not copy test codes to production or upload the test batch to a marketplace.

Run `node worker/build.mjs && node worker/test.mjs` to validate. For operational issuance use `python3 worker/codes.py https://SITE issue 20 codes.xlsx`; the script prompts for the admin key. The `revoke` and `reissue` operations prompt for the code after the order is independently verified. Keep issued code sheets private. Confirm the marketplace import template before uploading. The XLSX export has one column named «Код».

Activation redeems once. The issued recovery key stays the same during normal transfers. A request on a new browser must be approved by the active session; the incoming browser then exchanges its five-minute request for access, invalidating the old session. The matching words are a visual check, not an access code. Cookies persist for 90 days. Answers stay local by default unless the user opts in to cross-device storage.

If the original session is unavailable, verify ownership in the marketplace order before running `python3 worker/codes.py https://SITE restore`. This replaces the recovery key, revokes the existing session and clears pending transfers while preserving the buyer's saved progress. Send the replacement privately; it can restore a session without approval for 15 minutes on its first use. Later transfers with that key again require approval. Do not use the code itself as proof of purchase.
