# Individual tool acceptance audit — 27 November 2026

Live Preview target 4265d8c; prior 4d9be8d retained for rollback. Source only UI changes, no provider/algorithm changes. CI 45919564630: 243 unit tests, mobile browser, real portrait, synthetic daily scope, 42 immutable CDN files PASS. Full complex-product gate FAIL 0/3 threshold. Live Gemini shared-frame runtime is not accessible to this connector. Owner screenshots on earlier version confirm mount, not all tool operations. Earlier isolated b81c28a screenshots confirm limited text and image generation, not acceptance of this revision. Do not mark tools ready based on form visibility or mocks. No paid provider, secret, license, production or pointer change in this audit commit.

## Priority findings
- P0: Real Gemini bridge capability reports method presence, not actual model/account availability or quota. 401/403/404/429/timeouts must be distinguished; no automatic retries or billing workarounds.
- P0: Complex product separation failed 0/3 threshold; default daily route deliberately refuses uncertain backgrounds. Test plain-background products first; do not claim perfect preservation. Local portrait has limited real benchmark evidence, not all photos.
- P1: Prompt-only identity protection (including hair, expression, try-on, angle) is not pixel enforcement. Review every real result. Do not market guarantees.
- P1: Text structure checks warn, not truth verification; no fabricated offers or search-volume claims.
- P1: Existing Chromium test opens all 41 forms but exercises only selected local/mock output paths. New all-tool direct-client contract audit tests routing, required fields, slot order, one request and 429 recovery. This is synthetic, not real provider or export acceptance.
- P1: Source shows potential competing prompt directives on authorized transformations; investigate with actual examples, not blanket changes.
- P1: Shared frame/keyboard, memory on low-end devices, two-photo upload, downloads, and guest-account restrictions require actual device tests.

## Per-tool manual acceptance
All rows NOT RUN for revision 4265d8c unless owner evidence is recorded. Use non-sensitive sample inputs; one request per chosen test, no bulk provider calls, stop on denied access/quota. Record tool ID, version, device, step (open/input/process/review/export), visible error, expected vs actual and optional screenshot. No secrets or personal source images in public repository. Reproduce and fix one root cause at a time. Do not require owner to test all in one sitting.

| # | Tool | Runtime | Acceptance check | Live result |
|---|---|---|---|---|
| 1 | product-photo — Foto Produk Profesional | Local preserve / AI optional | Foreground preserved; boundary/label check; complex object beta | NOT RUN |
| 2 | food-photo — Foto Makanan Profesional | Local preserve / AI optional | Foreground preserved; boundary/label check; complex object beta | NOT RUN |
| 3 | ai-model — Buat Model AI | text-to-image | Check requested subject, composition, ratio and export | NOT RUN |
| 4 | virtual-try-on — Virtual Try-On | image-to-image | Two ordered refs; identity and garment fidelity | NOT RUN |
| 5 | background — Ubah Background | Local preserve / AI optional | Foreground preserved; boundary/label check; complex object beta | NOT RUN |
| 6 | sharpen — Pertajam Foto | Local | Local clarity; compare crop, text, halos; no AI call | NOT RUN |
| 7 | poster — Generator Poster & Banner | AI background + local typography | Generate background + literal text overlay; exact heading and CTA | NOT RUN |
| 8 | seo-caption — Deskripsi Produk SEO & Caption | text-to-text | Five distinct keyword suggestions; no invented claims | NOT RUN |
| 9 | formal-photo — Foto Formal Profesional | Local preserve / AI optional | Foreground preserved; boundary/label check; complex object beta | NOT RUN |
| 10 | product-mockup — Studio Mockup Produk | Local preserve / AI optional | Foreground preserved; boundary/label check; complex object beta | NOT RUN |
| 11 | restore — Restorasi Foto | image-to-image | Compare reference and output; review and export | NOT RUN |
| 12 | logo — Generator Logo | text-to-image | Check requested subject, composition, ratio and export | NOT RUN |
| 13 | thumbnail — Thumbnail Pro | AI background + local typography | Generate background + literal text overlay; exact heading | NOT RUN |
| 14 | tiktok-ideas — Ide Konten TikTok | text-to-text | Complete output, factual accuracy and requested structure | NOT RUN |
| 15 | ad-script — Script Story Iklan | text-to-text | Contiguous shot durations, exact selected total | NOT RUN |
| 16 | content-calendar — Kalender Konten | text-to-text | Exact day count; no false claims | NOT RUN |
| 17 | sketch-catalog — Sketsa ke Katalog | image-to-image | Compare reference and output; review and export | NOT RUN |
| 18 | studio-review — Studio Review Produk | image-to-image | Two ordered refs; exact product and model; no false testimonial | NOT RUN |
| 19 | photo-booth — Photo Booth | image-to-image | Compare reference and output; review and export | NOT RUN |
| 20 | portrait-aesthetic — Foto Profil & Estetik | image-to-image | Compare reference and output; review and export | NOT RUN |
| 21 | hair-style — Ganti Gaya Rambut | image-to-image | Only hair changes; face, accessories unchanged | NOT RUN |
| 22 | expression-edit — Ubah Ekspresi | image-to-image | Only expression changes; facial identity unchanged | NOT RUN |
| 23 | vehicle-custom — Modifikasi Kendaraan | image-to-image | Compare reference and output; review and export | NOT RUN |
| 24 | podcast-studio — Studio Podcast | image-to-image | Compare reference and output; review and export | NOT RUN |
| 25 | object-eraser — Hapus Objek | image-to-image | Compare reference and output; review and export | NOT RUN |
| 26 | outpaint — Perluas Foto | image-to-image | Compare reference and output; review and export | NOT RUN |
| 27 | id-photo-color — Pas Foto Warna | image-to-image | Correct uniform background, identity; not official-document guarantee | NOT RUN |
| 28 | angle-edit — Ganti Angle Foto | image-to-image | No hallucinated unseen surfaces | NOT RUN |
| 29 | style-match — Samakan Gaya | image-to-image | Two ordered refs; source identity, style only | NOT RUN |
| 30 | lesson-module — Modul Ajar & LKPD | text-to-text | Complete output, factual accuracy and requested structure | NOT RUN |
| 31 | quiz-rubric — Soal Latihan & Rubrik | text-to-text | Exact count, keys, total weights 100 | NOT RUN |
| 32 | education-visual — Ilustrasi & Poster Edukasi | text-to-image | Check requested subject, composition, ratio and export | NOT RUN |
| 33 | learning-explainer — Peringkas & Penjelas Materi | text-to-text | Complete output, factual accuracy and requested structure | NOT RUN |
| 34 | news-article — Artikel Berita & Feature SEO | text-to-text | Complete output, factual accuracy and requested structure | NOT RUN |
| 35 | news-headline — Headline & Angle Berita | text-to-text | Complete output, factual accuracy and requested structure | NOT RUN |
| 36 | editorial-image — Ilustrasi Editorial Berita | text-to-image | Check requested subject, composition, ratio and export | NOT RUN |
| 37 | avatar-style — Avatar 3D, Anime & Karikatur | image-to-image | Compare reference and output; review and export | NOT RUN |
| 38 | miniature-world — Foto Miniatur & Fantasi | image-to-image | Compare reference and output; review and export | NOT RUN |
| 39 | comic-strip — Komik Strip 4 Panel | text-to-image | Check requested subject, composition, ratio and export | NOT RUN |
| 40 | creative-writing — Lirik, Puisi, Pantun & Cerita | text-to-text | Complete output, factual accuracy and requested structure | NOT RUN |
| 41 | roi-calculator — Kalkulator ROI Iklan | Local | Known inputs and exact output; zero network AI calls | NOT RUN |
| 42 | hpp-calculator — Kalkulator HPP, Margin & BEP | Local | Exact cost, yield, margin and BEP; no AI | NOT RUN |
| 43 | business-sop — Generator SOP & Checklist Usaha | text-to-text | Opening/closing, task roles, sanitation and explicit owner review | NOT RUN |
| 44 | wa-promo-copy — Copywriting Promo WhatsApp | text-to-text | Three distinct messages, correct offer facts, no invented urgency | NOT RUN |
| 45 | address-label — Smart Address Parser & Label Pengiriman | Local | Unassigned lines, edits, confirmation, download and physical 58mm/A6 print | NOT RUN |
| 46 | photo-promo — Poster Promo Foto & Copywriting WA | Local PNG + optional text AI | Source fit, literal prices, both ratios, three factual messages, asset chaining | NOT RUN |
| 47 | qris-poster — Poster QRIS Meja | Local | Source pixel equality, user scan, recipient verification and A5/A6 print | NOT RUN |
| — | Asisten AI (separate from catalog) | text-to-text | First send, follow-up, failure, new chat, scroll and copy | NOT RUN |

Status vocabulary: NOT RUN, PASS, FAIL, BLOCKED (permission/quota/network), PARTIAL (output requires correction). Live evidence may differ by account/device. CI does not replace real test.

## 29 November 2026 — candidate-only HPP module
Exact previous Preview fd0b0f3 run 45921196322: 284/284 unit tests, 42 immutable CDN files, browser and portrait PASS; complex product 0/3 FAIL. Pages loader there mounted 4265d8c. Loader-hardening run 45921513805 subsequently verified published Pages/Raw parity and exact fd0b0f3 Chromium mount at 360px; overall test still failed complex gate. No automatic merge of branch histories. Candidate docs/channel.json synchronized to existing published pointer, no pointer publication. New local HPP tool covers batch ingredients/production, theoretical vs saleable portions, packaging, contribution, fixed costs, monthly BEP, target turnover and estimated profit. Not an accounting ledger or tax calculation. No AI/network/storage. Tests cover arithmetic and browser workflow, pending CI and real Canvas acceptance. Catalog now 42 entries in candidate only (40 registry + 2 local). Existing advertising calculator preserved. Full quality gate unchanged. No release promotion.


## 29 November 2026 — Linggau design alignment candidate
Owner requested alignment with the three GO LIVE products before continuing module expansion. Source references: Linggau Design System V1.2, portfolio public/admin CSS, Bakso Len 1 catalog CSS, Dapur Vibe Coder css/site.css. Adopt neutral paper/ink, warm restrained accent #a44913, fine borders, 12–16px panels, ink primary actions, 244px desktop sidebar, clear typography and 44px touch targets. Adapt to task workspace: fixed three mobile destinations Asisten/Alat/Hasil; all seven categories remain accessible through explicit filters; search and welcome action reach all 42 tools. Preserve two-pane workspace, input/result tabs, compact chat and safe-area host clearance, local HPP/ROI, segmentation gates, prompts, bridge, asset workflow and support link. Omit landing-page gradient/physics/3D and heavy Neo-Brutalist shadows. No new network fonts/assets or host shell changes. Existing system fonts used when Geist/Plus Jakarta Sans unavailable. CI and real Canvas visual acceptance pending. Preview/Stable untouched. Rollback candidate baseline c1bb1f2. HPP baseline run 46274831004: 291/291 unit, browser 42 workspaces, CDN 43, pointer PASS; full complex threshold 0/3 FAIL.


## Prompt & skill hardening — candidate only
Strengthen source fidelity and narrow exceptions, untrusted data boundaries, craft gate across 40 registered tools, chat guidance, local background and hybrid poster prompts (actual 44% typography panel), duplicate calendar topics and distinct ordered MCQ options. No extra AI inference, retries, billing, keys or changes to pixel/segmentation gates. Candidate tests pending CI and real output review. Preview remains fd0b0f3. Design candidate fde3fdf mount observed in owner screenshot; visual acceptance incomplete.

Output UI: display actual local checks on result card, expand warnings by default and disclose scope. No claim of independent factual/visual verification. Results remain user-reviewable; existing reference acceptance gate unchanged.

## 30 November 2026 — UMKM operations candidate
Doc 07 active priority: business-sop and wa-promo-copy added to central registry, presets, rules, professional skills and text contracts; 42 AI tools + 2 local calculators. SOP checklist and WA exact duplicate checks are structural only. Live provider and owner acceptance NOT RUN. Integrated photo poster, local address/label and complex product quality remain open. No pointer or production change.

## 30 November 2026 — local address and label candidate
Smart Address Parser and Label (address-label) adds a 45th workspace (42 AI + 3 local). Explicit labels and conservative line extraction only; unknown and conflicting lines remain visible. Manual confirmation required and invalidated by edits. HTML offline print export: 58mm roll (52mm content, driver length), A6 105x148mm. No provider, persistent storage, geocoding, postal lookup or automatic print. Printer/Canvas download and long-label physical UAT pending; QRIS tabletop poster and photo promo integration remain separate gaps. Do not claim verified addresses or universal printer compatibility.

## 30 November 2026 — integrated photo promotion candidate
photo-promo adds a 46th workspace (42 registry AI, 3 local, 1 hybrid). Local PNG poster 1080×1080 or 1080×1920; whole photo contain geometry, no generative edit, literal product/price/CTA with fitted text and overflow rejection. Optional independent WA generation uses existing wa-promo-copy and text only; three structural checks, individual copy, no auto-send or retry. Both results invalidate on input changes. Session asset reuse and explicit save supported; no claim of pixel identity after resampling or fact verification. Physical Canvas download and real provider UAT pending. QRIS tabletop poster remains separate backlog. No pointer/production change.

## 30 November 2026 — local QRIS tabletop poster
qris-poster adds a 47th workspace (42 registry, 4 local, 1 hybrid). Accepts an existing user-supplied merchant image only; A5/A6 PNG, native source rectangle, opaque only, decoded PNG export pixel equality required. No QR generation, decoder, payment, network, AI or asset-session retention. User must confirm source ownership and manually scan preview/check recipient before download, then scan printed output before use. Not merchant or QRIS validity verification. Synthetic fixture only, real QRIS scan, printer and Gemini download UAT remain NOT RUN. No pointer changes.

## 30 November 2026 — quality-first audit (Doc 07 §9, §10.5, §12.2)
Inventory reconciled: 42 registry entries (including local sharpen route), plus five dedicated local/hybrid workspaces, 47 catalog entries; Assistant separate. Individual acceptance rows now include all additions, not live PASS. Confirmed baseline 940d737 run 46331139360: 318 unit PASS, mobile 47, CDN/Pages PASS, full-product-quality FAIL. Existing parameter-by-parameter semantic/preset checks and mock transport tests already cover every registry feature. Found stale active results after source/parameter/mask edits; bind result context to field values, ordered source object references and mode/mask revision, reject pending review on change, retain previously saved history. Present feature-specific manual review before acceptance and in results, fix missing local elapsed time. No changes to segmentation thresholds, no provider call or publication. Real UAT still required. Favorite navigation, broader per-feature actual outputs and holdout segmentation remain open; no feature readiness claim.

## 30 November 2026 — owner UAT 01 and simplified photo recovery
Owner screenshot actual QA 756c2fd: generative route returned a plausible white background food visual, but changed framing/appearance; strict route on cluttered Bakso photo refused with PRODUCT_COMPLEX_BETA; correction UX confused owner and idle canvas clicks created polygon points. Status PARTIAL/FAIL for intended simple strict workflow. Candidate-only UX fix: preserve default strict, plain labels and fewer visible controls, recovery choices in result panel (explicit complex beta, single-click selection, another photo, explicit AI alternative with no automatic call); manual contour only after opt-in; idle clicks do not edit mask; no forced opening advanced on automatic failure; remove nested result scroll. No algorithm/quality threshold change; beta remains experimental; actual Canvas UAT on new candidate required. No publication.

## 1 December 2026 — reserved product benchmark and operational-day HPP (candidate only)
Baseline 1fd3b61; last full complex gate 0/3, candidate daily default still refuses uncertain scenes. Add separately reported fixed Finegrain rows 5,19,31,52,63, not present in the immediately preceding 0/12/64 benchmark. Prior training/tuning provenance and sample categories not yet independently established; do not claim a statistically representative or pristine holdout. Actual automatic experimental route only, no oracle/region diagnostics on reserved IDs, same IoU >= 0.90 and miss/leak <= 0.05 plus protected PNG verification. Per-row engine and elapsed time or refusal logged; no reliable device memory measurement yet. Existing full gate unchanged. No segmentation algorithm or model change. HPP now requires explicit 1–31 operating days; practical whole-portion per-day BEP and sales target rounded up, corresponding revenue separately displayed. No change to monthly math, AI calls or storage. Single lightweight Pustaka link in catalog. Unit and browser checks added, exact CI and actual Canvas UAT pending. No public pointer, QA pin or production change.

## 1 December 2026 — semantic object selection and small-product guard (Batch 02 candidate)
Batch 01 81d6fd4, run 46610021808: 322 unit PASS, browser/portrait/daily/CDN/Pages PASS; reserved complex 2/5 and full complex 0/3 FAIL. Row 63 automatic chose a disjoint target with IoU 0; runtime UI also rejected all masks smaller than 3%, including small annotated products. Non-flat automatic beta now uses existing U2NetP saliency + interactive inference even when color contrast suggests a seed; require selected point and pre/post-cleanup agreement. Explicit point retains one interactive inference, rejects off-target masks. Single flat pack uses existing deterministic fast path in both modes; default uncertain complex refusal unchanged. Product minimum follows existing validateMask (>=0.5% opaque core and background); portrait 3% unchanged. Neither change alters IoU/miss/leak benchmark thresholds or PNG acceptance; no model download in flat path, no Gemini call, no automatic fallback. Browser mock saliency separate from real benchmark. More latency/memory possible on complex beta, no claim of semantic intent or accuracy; measure exact CI and real device before promotion. No public pointer or QA changes.

## 1 December 2026 — adaptive semantic seed and chat address extraction (Batch 03 candidate)
Baseline 49625be run 46610779491: 326 unit PASS, 0/3 full and 2/5 reserved FAIL; row 31 improved, row 52 regressed, wrong row 63 now refused. Existing contrast seed can be preferred only if its 3x3 neighborhood is confidently supported by saliency (alpha >=240); otherwise semantic interior seed. Same pre/post agreement, point checks, thresholds, one saliency + one interactive inference maximum, no fallback or oracle selection. Log seed route in benchmark. Address parser supports explicit separators, shorthand phone/area/address markers, WA bold labels and explicit 'atas nama'; unmarked names/postcodes and unknown lines remain unassigned; sender-context phone/postcode not assigned to recipient. No network, personal records, or storage. Confirmation/escaping unchanged. Exact CI and real print UAT pending. No publication or QA pin change.
Sender context follow-up: generic name/address/note labels following sender are also kept unassigned; only an explicit recipient marker reopens receiver context. Test uses fabricated data.
Compatibility correction after CI 46611735534 (331 PASS/1 FAIL): a generic explicit delivery note after sender name is accepted only when recipient fields were complete and no intervening ambiguous sender detail occurred. Otherwise it stays unassigned. Existing explicit-label fixture preserved; additional regression test. Exact new CI required.

## 1 December 2026 — favorite catalog and diagnostic method comparison (Batch 04 candidate)
Baseline 57b23a6 exact unit 333 PASS, full gate 0/3 FAIL; reserved startup failure rerun requested. Unified 47-entry catalog and sidebar, multiword search, category filters retain query/favorite state, accessible separate 44px star buttons in catalog and workspace, filter/empty state, three mobile destinations unchanged. Only allowlisted tool IDs stored per browser origin if storage available; session fallback on denial. No source photo/prompt stored; clear session preserves preferences. Separate diagnostic job compares direct saliency, semantic interior point and contrast point on development rows 5/31/52/63; labels used only for evaluation, no oracle input, no automatic export/quality claim. Reserved set now reused for development diagnostics, cannot be called untouched holdout; new independent samples needed before release. Actual runtime segmentation and thresholds unchanged. Exact CI/UAT pending; no publication.
Intermediate c012258 run 46612610159: 334 unit PASS/2 FAIL caused by legacy source-shape assertions expecting duplicated registry lookup and old function signature. Updated assertions to require shared catalog/sidebar filter and query retention; behavioral browser tests remain mandatory. Method diagnostic finished: saliency-only IoU row 31 99.13%, row 52 94.43%; both better than guided branches, but row 5 28.09%, row 63 2.33% poor. No runtime selection change. Reserved automatic 2/5 FAIL; full gate skipped because unit job failed. Exact follow-up CI required.
