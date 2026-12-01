# Linggau AI Studio — restricted release candidate & owner UAT

**Development / NO-GO — proposal, not release authorization.** 
Baseline Batch 06 `1011ce7a50b263596f6d1883706d9196efa88d09`, CI [46615047903](https://github.com/cuan74468-ux/linggau-ai-wrapper/actions/runs/46615047903): 348 unit PASS, browser/portrait/synthetic/CDN/Pages PASS; full product 0/3 FAIL, reserved 3/5 FAIL, new samples 3/5 FAIL. A 99.22% model agreement yielded 7.28% IoU on row 44. Agreement does not verify intended product.

## Proposed scope (owner decision still required)

Daily scope: assistant; local calculators and document-like output; photo/portrait processing with transparent or simple backgrounds and user-guided selection when necessary; AI creative/text tasks subject to provider availability and manual review. No guarantee of all 47 outputs, photorealism, exact identity or commercial availability. Complex product automatic remains OFF by default, opt-in advanced experiment; not offered as primary recovery. Guided selection is not universally accurate either. Existing full/reserved/new quality gates remain strict and failing; a restricted scope must be expressly approved and have its own positive acceptance evidence. No false green CI or bypass. No paid provider, access-control claim, stable/public promotion or original Canvas edit.

## Isolated test package

Use the `owner-canvas-qa` artifact from the exact candidate CI run, after test and immutable-CDN checks pass. Verify REVISION.txt equals the intended full SHA; open owner-qa.html as text, copy to a NEW isolated Gemini Canvas with the original Canvas left untouched. Do not paste into production/share link. Shell key remains empty; candidate pins full immutable SHA. Screenshot the short revision in the application. Artifact generation is not Canvas deployment, real provider execution, commercial access control, signature enforcement or release approval. If identity differs or loader fails, stop. Rollback: close isolated test and return to prior QA Canvas, no public pointer change.

## Manual acceptance protocol

For every case record SHA, account alias A/B (no email), device/browser, width, scenario ID, PASS/FAIL/BLOCKED, observed outcome and screenshot of non-sensitive test data; for AI record model/status/duration when shown. Do not put customer data, private photos, QR credentials or secrets in logs. No auto retries. Test first account and second independently with consent; no attempt to bypass quotas. A failed case remains failed until tested again on a reviewed revision.

| ID | Scope | Manual acceptance |
|---|---|---|
| U01 | Loader | Correct pinned revision, reopen, failure/recovery, no original/public pointer mutation |
| U02 | Navigation | 320/360/768/1280 widths; three mobile destinations, 47 tools, search/favorite, keyboard/focus, host overlay and no clipping |
| U03 | Asisten | Actual Indonesian reply, context, copy, new chat; clear session; quota/error manual recovery |
| U04 | product-photo | Own package image, white/beige, exact readable lettering and source details, review before download |
| U05 | food-photo | Own food image, natural presentation; serving/ingredients/plate unchanged where required; complex recovery via point/area, not beta as primary |
| U06 | background, formal-photo | Portrait/transparent sources; compare identity, crop, headwear, edge detail, protected pixels on working image |
| U07 | product-mockup | Real product + external context; verify source not sent to AI in precision mode, no fake label |
| U08 | sharpen | Local detail, no regenerated text/face, compare source/output |
| U09 | ai-model, virtual-try-on | Fictional adult creation; consenting adult reference + garment; verify role order, clothing/face/body, rejection and reuse |
| U10 | poster, thumbnail, logo | Real generation; 1:1/9:16 and readable supplied text; logo raster only, no trademark guarantee |
| U11 | photo-promo, wa-promo-copy | Exact Rp15.000 on poster, two ratios; three natural WA texts with stated price, no invented offer/contact; no automatic sending |
| U12 | business-sop | Realistic kitchen opening/closing, task roles/evidence, hygiene and owner checks; no invented compliance |
| U13 | hpp-calculator, roi-calculator | Compare known totals and rounding, 26 operating days, invalid input and no AI |
| U14 | address-label | Simulated WA chat with ambiguous sender fields; review/edit, actual 58 mm/A6 print/download; no customer data persisted |
| U15 | qris-poster | Owner-approved authentic QRIS only, A5/A6 layout, scan printed output with payment app, verify merchant manually; no transaction needed, no new QR generation |
| U16 | seo-caption, tiktok-ideas, ad-script, content-calendar | Supplied facts, real copy; exact duration/day counts and shot mapping; no invented metrics |
| U17 | sketch-catalog, studio-review, photo-booth, portrait-aesthetic, hair-style, expression-edit | Per-tool source/reference boundary and review, compare actual result |
| U18 | vehicle-custom, podcast-studio, object-eraser, outpaint, id-photo-color, angle-edit, style-match, restore | Named change only, preserve reference details, reject unsupported geometry or misleading output |
| U19 | lesson-module, quiz-rubric, education-visual, learning-explainer | Topic, age, activity duration, answer/rubric weights and correctness checked by competent reviewer |
| U20 | news-article, news-headline, editorial-image | No invented facts/quotes; illustration not documentary evidence |
| U21 | avatar-style, miniature-world, comic-strip, creative-writing | Source identity and original creative concept, four panels/genre contract |
| U22 | Error/privacy | Unsupported file, oversize, invalid prompt, interrupted network/401/403/429 if naturally encountered, no key/billing, no automatic retries; clear session and note provider retention unknown |
| U23 | Experimental only | Complex automatic on separate consented test, compare intended target, refusals/misses/leaks and memory; record separate, cannot qualify daily scope |

**Gate:** U01–U16 first, then U17–U22 before claiming all tools ready. U23 separate. Real HP memory/latency, provider/account entitlement and terms/quota commercial review open. Existing automated gates are NOT waived. Owner must accept exact scope and SHA separately before publication. No launch until release decision recorded.
