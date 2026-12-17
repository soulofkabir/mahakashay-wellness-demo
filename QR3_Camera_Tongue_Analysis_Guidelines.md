# QR³ Camera-Based Tongue Analysis Guidelines

Use this specification to assess the visible tongue surface immediately after capture. Generate a single-session report for every usable capture. Add a comparison when a matched baseline is available. The QR³ source defines the observation framework. The capture statuses, evidence fields and one-session report below adapt its paired-photo workflow for an online camera.

## 1. Capture and quality checks

- Ask for two views. First, capture the full tongue frontally with the camera at mouth height. Then take a slightly downward-angled photo to clarify coating. Use a lateral close-up only to clarify a specific feature. Retain the full, unedited originals.
- Ask the participant to sit upright, hold their head neutral and gently extend the tongue without straining. Include the tip, both margins and as much of the rear tongue as is comfortably visible. Use bright, indirect neutral light, a clean lens and no flash, filters, beautification or enhancement. Use the same phone and camera for repeat sessions when feasible.
- Prefer morning before food, tea or coffee and tongue brushing or scraping. If morning is impractical, the source suggests a consistent time, ideally at least 2–3 hours after food. Match time, lighting, angle, distance, extension and preparation across sessions.
- Log participant or session ID, capture date and time, view, last food or drink, hydration, oral cleaning, and any recent illness, oral symptoms or medication changes supplied. Unknown context stays unknown.
- Verify identity and check framing, focus, neutral color, exposure, glare, pose and obstruction by lips or teeth. Papillae, coating and margins should be distinguishable. Check root visibility separately.
- Return `retake_required` with a specific reason and a corrective prompt when no usable analysis can be made. Example: “Move into indirect daylight and retake with both tongue edges in the frame.” When the frontal capture is otherwise usable but the rear or angled view is missing, report supported findings, mark affected features `not_assessable` and request the missing view if it would resolve the limitation.
- At each feature, record whether it was observed, explicitly checked and not seen, or not assessable. Missing visibility is never evidence of absence.

## 2. What the engine measures

Inspect in the order shown. Use participant-relative left and right, accounting for mirrored camera previews. Tag observations with one or more regions: tip, anterior third behind the tip, central body, left margin, right margin and posterior/root. Mark each region visible, partly visible or not visible.

| Layer | Record from the image | Evidence checks |
|---|---|---|
| 1. Body color | Predominant hue and distribution. Record localized redness, red dots, pallor, lateral darkening, purple or dusky areas and dark spots by region. | Judge body color on visible tissue, accounting for coating, food staining, cast and exposure. Record color confidence. |
| 2. Shape and apparent tone | Relative width, thin or swollen appearance, bulging margins, edge waviness or scalloping, tooth marks, flat tip, asymmetry, midline deviation, grooves, central ridge and fissures. | Record side and extent. Compare only with similar extension and angle. Tone is a visual impression from contour and posture. |
| 3. Coating | Color, area or coverage, distribution, apparent thickness and density, and texture such as fine, compact, greasy-looking or sticky-looking. Identify central and posterior coating where visible. | Record coverage, thickness and texture independently. Use the angled view to clarify ambiguous coating. |
| 4. Apparent moisture | Dry-looking, slightly moist or wet-looking, including visible saliva pooling and its location. | Record obvious saliva and relevant hydration context. Flag glare and ambiguous wetness. |
| 5. Sheen and surface clarity | Apparent luster, surface clarity, smoothness and uneven gloss. | Distinguish diffuse luster from glare or saliva reflection where possible. A wet, glossy surface with bulging or swelling warrants a mixed description. |
| Additional visible findings | Discrete patches, sores or visible surface abnormalities, with location and appearance. | Use descriptive wording and flag concerning findings for professional review. Time course and symptoms come from participant history. |

For every finding, keep the layer, region, status, description, visible extent or severity if supportable, confidence, source image/view and limiting artifacts. Use qualitative estimates unless a numeric method has been calibrated. The source gives no camera thresholds for color, coverage, fissure depth, shape or glare. Apparent thickness and wetness are visual categories. The source’s reference appearance is pale red or light pink, with no marked thinning or swelling, a thin relatively even light coating, slight moisture and clear luster. Use it as a descriptive reference without assigning a healthy/unhealthy label to a person.

## 3. What the engine returns after capture

| Output | Required content |
|---|---|
| Capture result | `usable`, `usable_with_limitations` or `retake_required`, with reasons, view availability, region coverage, and a specific retake prompt when useful. |
| User-facing tongue appearance report | Capture date and method, the full photo(s), 4–6 short observations when the evidence supports them, and a five-layer findings table with regions and uncertainty. Use fewer findings when evidence is sparse. Include a concise summary and any professional-review flag. |
| Structured engine record | Session ID, timestamp, submitted capture context, view and image references, quality status and reasons, regional visibility, five-layer findings, confidence and review flags. Each summary statement should trace to a finding and source view. |
| Follow-up comparison, when available | Side-by-side full baseline and follow-up images, dates, pair quality and feature-by-feature change. Explain which observations changed, which persisted and which were indeterminate. |
| Practitioner interpretation, when requested and reviewed | Source-backed traditional hypotheses linked to specific observations, with uncertainty and reviewer approval. See Section 5. |

For a failed capture, return quality feedback and retake instructions. For a single session, describe current appearance. Use “not assessable” for hidden or ambiguous features, and avoid inferring a change from a single session.

Example single-session summary:

> A light coating is visible across the center and appears denser toward the visible rear portion. Mild scalloping is visible along both edges. The tip appears redder than the central body. Saliva reflection limits assessment of surface sheen. The root is partly obscured.

## 4. Baseline comparison rules

- Match participant ID and dates. Annotate each session independently, then compare the same feature, region and view where possible.
- Grade the photo pair **A** comparable, **B** interpretable with reservations, **C** limited comparison, or **D** not interpretable. Check lighting, exposure, pose, extension, camera distance, visibility and capture context. Qualify or omit changes in affected features when comparability is weak.
- Record visible change in plain terms such as “less dense,” “more pronounced,” “unchanged,” “newly observed” or “not assessable.” A feature qualifies as newly observed only when that same area was adequately visible at baseline. Preserve mixed findings, such as less coating with persistent redness. Prominent unchanged features belong in the summary.
- Use the source's interpretive response categories only in the reviewed workflow. They are clear positive, subtle vitality-level improvement, partial/mixed, stable unresolved, potential deterioration and indeterminate. Strong confidence in a paired interpretation requires comparable images, reproducible findings and corroboration by history or a second assessor.

## 5. Traditional interpretation and review safeguards

The automatic report describes visible characteristics. For a reviewed practitioner report, the source gives these candidate associations. Keep each linked to the documented observation and version of the mapping used.

| Visible observation | Candidate interpretation in the QR³ source |
|---|---|
| Pale, thin appearance | Possible Vāta or traditional spleen/blood-deficiency pattern. |
| Red tip or anterior dots | Possible traditional heat or heart–chest pattern. |
| Red lateral margins | Possible Pitta/heat or traditional liver/gallbladder network pattern. Side mappings vary across the original notes. |
| Purple or dusky areas | Possible traditional stagnation, Vāta or blood-stasis association. Surface abnormalities also warrant review when concerning. |
| Bulging margins with a wet or glossy surface | Possible Kapha/dampness or excess-moisture pattern. |
| Wavy or scalloped edges | Possible traditional low-tone or spleen-Qi pattern. Extension, pressure and mechanical indentations can affect appearance. |
| Deep central ridge or fissures | Possible traditional digestive or fluid-deficiency pattern. |
| Central or posterior white coating | Possible traditional Agni–Āma or dampness association. Consider location, texture and thickness. |
| Thick, sticky-looking yellow root coating with red dots | Possible traditional lower-jiao damp-heat pattern. |
| Dry-looking, fissured surface | Possible traditional Vāta, heat or fluids pattern. Consider hydration and medication context. |
| Red body with coating or without coating | Possible traditional excess-heat or deficiency-heat association respectively. Interpret with regional findings and history. |
| Clear luster without excess wetness | Low-certainty exploratory vitality observation, dependent on image quality. |

Route concerning visible abnormalities or reported symptoms to professional review using the source’s clinical safeguards. Examples include a persistent sore, non-healing red or white patch, unexplained bleeding, a growing lump, significant pain or swallowing difficulty. Withhold automated diagnoses, organ-function claims, HRV or coherence readings, and 0–10 energetic or wellness scores. The source makes the scores practitioner-assigned and exploratory and requires documented calibration for scored reports.

**Source**  
QR³ *Bio-Energetic Evaluation through Tongue Analysis*, version 1.0, especially §§ 2–6, 8–10 and Appendices A–B. Camera workflow statuses and record fields above are implementation choices. The source is a practitioner framework with no validated camera decision thresholds.
