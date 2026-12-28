# iRehab Care — Unified Design System

**Version:** 1.3
**Status:** Brand and UI foundation
**Scope:** Marketing website, audiologist dashboard, patient portal, admin panel, and future mobile applications.

**What changed in 1.3:** the logo and its navy and burgundy colours are documented (section 2), with burgundy reserved for future accents.

**What changed in 1.1:** the four contrast fixes found in review are adopted into the palette (section 2); new sections cover focus, motion, elevation, doctor cards, content and tone, consent patterns, and Indian-language text; section 14 lists what is still open. The change log is at the end.

---

## Quick reference

If you read nothing else, follow these ten rules.

1. One brand blue (`#285AE8`) for the main action, links and the active state. Nothing else is blue by default.
2. Red means error or delete. Nothing else is red.
3. Each screen has **one** main button. Everything else is secondary or a link.
4. Headings in Manrope, everything else in Inter. Sentence case.
5. White cards on a `#F5F7FB` page, `1px` border, no shadow by default.
6. Spacing from the 4px scale; radius 8px for controls, 12px for cards.
7. Inputs are at least 44px tall, have a visible label, and have a border you can actually see (`#8391A6`).
8. Every interactive element has a visible keyboard focus ring.
9. No gradients, no decorative colour, no invented content (testimonials, ratings, badges that are not true).
10. Check contrast with real values before shipping. Colour is never the only signal.

---

## 1. Brand direction

iRehab Care is a modern healthcare network connecting audiologists with patients.

The visual identity should feel:

- Modern and confident
- Clinically credible without looking like a hospital
- Approachable and human
- Clear, calm, and accessible
- Consistent across every product surface

**Design principle:** One brand, one colour system, one typographic system. Layouts may change by product area, but the visual identity must remain recognisably iRehab Care.

**Avoid:**

- Blue-to-purple gradients (and blue-to-cyan ones)
- Neon accents and excessive decoration
- Generic medical stock illustrations
- Excessive shadows, glassmorphism, and oversized rounded cards
- Introducing a new accent colour for every module

---

## 2. Core colour palette

### Brand colours

| Token | Hex | Use |
| --- | --- | --- |
| `color.brand.primary` | `#285AE8` | Primary actions, links, active states, brand emphasis |
| `color.brand.primary-hover` | `#204BCC` | Hover state for primary actions |
| `color.brand.primary-pressed` | `#193FAF` | Pressed state |
| `color.brand.primary-light` | `#EAF0FF` | Selected backgrounds, subtle highlights |
| `color.brand.ink` | `#17243A` | Main headings and high-emphasis text |

### Logo colours and burgundy (reserved)

The iRehabCare logo (`/logo.webp` on the site, `/logo.png` kept for search engines and old links, the brain mark with the "iRehabCare" wordmark) is navy and burgundy. Colours below are read from the logo file, so confirm the exact hex with the brand source before using them in new work.

| Token | Hex (approx.) | Use | Contrast on white |
| --- | --- | --- | --- |
| `color.logo.navy` | `#001A4A` | The logo only. Interface text keeps using ink `#17243A` | 16.85 |
| `color.brand.burgundy` | `#8A0A2D` | The logo now. Reserved for future brand accents (see below) | 9.71 |

Rules:

- The interface stays blue (`#285AE8`). Burgundy is **not** used for buttons, links or the active state, and it never replaces red for errors.
- The logo is shown as the supplied image (`BrandWordmark`). Do not recolour, stretch or redraw it. On dark backgrounds it sits in a white pill, with no shadow.
- Burgundy shades may be introduced later, but only as a deliberate, documented decision: add the full scale here (base, hover, pressed, light) with checked contrast, and say which jobs it takes (for example brand moments, illustrations or a secondary emphasis). Until then, do not use burgundy anywhere except the logo.
- Keep burgundy visibly different from the error red (`#C93636`) so a burgundy accent is never read as an error. Colour is still never the only signal.

### Neutral colours

| Token | Hex | Use |
| --- | --- | --- |
| `color.background` | `#F5F7FB` | App and page background |
| `color.surface` | `#FFFFFF` | Cards, dialogs, forms, navigation surfaces |
| `color.surface-subtle` | `#F8FAFC` | Subtle secondary surfaces, table headers |
| `color.text.primary` | `#17243A` | Main text |
| `color.text.secondary` | `#475569` | Supporting text |
| `color.text.muted` | `#5F6F86` | Hints, metadata, placeholders |
| `color.border` | `#E2E8F0` | Dividers and the edges of cards and panels (decorative) |
| `color.border-strong` | `#CBD5E1` | Emphasised dividers and panel edges |
| `color.border-input` | `#8391A6` | The edge of any control: text fields, selects, checkboxes, radio buttons |
| `color.disabled-bg` | `#EEF2F7` | Disabled control background |
| `color.disabled-text` | `#8A97AB` | Disabled control text and icons |

### Semantic colours

Use semantic colours consistently. They are for meaning and status, not decoration.

| Token | Hex | Use |
| --- | --- | --- |
| `color.success` | `#16845B` | Completed, verified, positive status (icons, borders, text on white) |
| `color.success-light` | `#E8F5EE` | Success background |
| `color.success-text` | `#0F6B49` | Text on `success-light` (badges, banners) |
| `color.warning` | `#A86408` | Attention needed, pending (icons, borders, text on white) |
| `color.warning-light` | `#FFF4DF` | Warning background |
| `color.warning-text` | `#8A5206` | Text on `warning-light` (badges, banners) |
| `color.error` | `#C93636` | Errors, destructive actions |
| `color.error-light` | `#FDECEC` | Error background |
| `color.info` | `#285AE8` | Informational messages |
| `color.info-light` | `#EAF0FF` | Information background |

**Colour usage guidance:** Keep the interface predominantly neutral. Use brand blue for meaningful interactions and emphasis. Do not make every card, section, or icon blue. Semantic colours should only communicate status.

### Which text colour goes on which surface

| Surface | Allowed text colours |
| --- | --- |
| White, `#F5F7FB`, `#F8FAFC` | primary, secondary, muted, brand blue (links) |
| `primary-light` `#EAF0FF` | primary, secondary, brand blue. **Not muted** (4.48:1 fails) |
| `success-light` / `warning-light` | `success-text` / `warning-text`, or primary text |
| `error-light` | `color.error`, or primary text |
| Brand blue `#285AE8` | white only |
| Disabled | `disabled-text` on `disabled-bg` (not required to pass contrast, but must stay legible) |

---

## 3. Colour usage by interface

The same tokens apply everywhere.

| Interface element | Treatment |
| --- | --- |
| Website background | `#F5F7FB` or white |
| Dashboard background | `#F5F7FB` |
| Cards and panels | White, `#E2E8F0` border |
| Main navigation | App screens: white surface, `#17243A` text. Marketing pages: no background, sitting on the page colour and scrolling away with the page |
| Active navigation item | `#EAF0FF` background with `#285AE8` text/icon |
| Primary buttons | `#285AE8` |
| Secondary buttons | White with `#CBD5E1` border |
| Links | `#285AE8`, underlined inside paragraphs |
| Page headings | `#17243A` |
| Body copy | `#475569` |
| Form borders | `#8391A6` |
| Focus ring | `#285AE8`, 2px, with a 2px offset |
| Disabled controls | `disabled-bg` background and `disabled-text` |

Do not create separate colour themes for the marketing website, audiologist dashboard, patient portal, admin panel, or mobile app.

Dark mode is not part of version 1. Colours are named by role (not by shade) so a dark set can be added later without renaming anything.

---

## 4. Typography

### Typeface system

- **Headings:** Manrope
- **Body and interface:** Inter

Both are free, open fonts. Use the **variable** versions so intermediate weights such as 650 are real weights, not rounded to 600 or 700.

- **Manrope:** page titles, section headings, hero headlines, prominent metrics.
- **Inter:** paragraphs, labels, navigation, buttons, form controls, tables, and dense dashboard content.

Use the same font files and weights across the entire product.

### Font stacks

Inter and Manrope cover Latin text only. The platform lists doctors who speak Hindi, Telugu, Tamil, Kannada, Malayalam, Gujarati and other Indian languages, so every stack needs an Indian-script fallback. Without one the browser picks an arbitrary font that clashes in size and weight.

```css
--font-heading: "Manrope", "Noto Sans", "Noto Sans Devanagari", "Noto Sans Telugu", "Noto Sans Tamil",
                "Noto Sans Kannada", "Noto Sans Malayalam", "Noto Sans Gujarati", system-ui, sans-serif;
--font-body:    "Inter", "Noto Sans", "Noto Sans Devanagari", "Noto Sans Telugu", "Noto Sans Tamil",
                "Noto Sans Kannada", "Noto Sans Malayalam", "Noto Sans Gujarati", system-ui, sans-serif;
```

Load a script's font only on pages that show text in that script.

### Type scale

| Style | Desktop | Mobile | Weight | Line height |
| --- | --- | --- | --- | --- |
| Hero | 48px | 32px | 700 | 1.12 |
| Display / page title | 32px | 26px | 700 | 1.2 |
| Section heading | 24px | 22px | 650 | 1.3 |
| Card heading | 18px | 18px | 600 | 1.35 |
| Body large | 16px | 16px | 400 | 1.6 |
| Body default | 15px | 15px | 400 | 1.55 |
| Button / navigation | 14px | 14px | 600 | 1.4 |
| Label | 13px | 13px | 500 | 1.4 |
| Caption / metadata | 12px | 12px | 400 | 1.4 |

Rules:

- Use sentence case rather than all caps for most interface labels. Do not use very light font weights for important information.
- **Text typed into a form field is at least 16px on mobile.** Smaller text makes iPhone browsers zoom the page when the field is tapped.
- Nothing is smaller than 12px. Anything a person must read to make a decision (prices, dates, warnings, consent text) is at least 14px.
- Tabular numbers (`font-variant-numeric: tabular-nums`) for fees, times and table columns.

### Font loading

Self-host the fonts. In this codebase use `next/font` (it downloads the fonts at build time and serves them from this site):

```js
import { Inter, Manrope } from 'next/font/google'

const inter = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' })
const manrope = Manrope({ subsets: ['latin'], variable: '--font-heading', display: 'swap' })
```

Do **not** use the Google Fonts `@import` from `fonts.googleapis.com`. It sends every visitor's IP address to Google on each page load, which conflicts with the privacy policy, and it adds a request that blocks rendering.

---

## 5. Layout and spacing

Use a consistent 4px spacing scale.

| Token | Value |
| --- | --- |
| `space.1` | 4px |
| `space.2` | 8px |
| `space.3` | 12px |
| `space.4` | 16px |
| `space.5` | 20px |
| `space.6` | 24px |
| `space.8` | 32px |
| `space.10` | 40px |
| `space.12` | 48px |
| `space.16` | 64px |

**Guidance:**

- Use 24px as a common card padding.
- Use 24–32px between major content sections.
- Keep dashboard content aligned to a consistent grid.
- Use generous whitespace on marketing pages.
- Avoid cramped forms and tables.
- Keep line lengths comfortable for reading (60–75 characters).

### Content widths

- Marketing content: approximately 1120–1200px maximum.
- Dashboard content: flexible, with a consistent page gutter.
- Long-form reading: approximately 680–760px.
- Forms: use a readable constrained width where appropriate (about 480px for single-column forms).

### Breakpoints and page gutters

| Name | From | Page gutter | Columns |
| --- | --- | --- | --- |
| Mobile | 0 | 16px | 4 |
| `sm` | 640px | 16px | 4 |
| `md` (tablet) | 768px | 24px | 8 |
| `lg` (desktop) | 1024px | 32px | 12 |
| `xl` | 1280px | 32px | 12 |

These match Tailwind's defaults. Column gutters are 16px on mobile and 24px from `md`.

---

## 6. Shape, borders, elevation and layers

### Border radius

| Component | Radius |
| --- | --- |
| Small controls, tags | 6px |
| Inputs and buttons | 8px |
| Cards and panels | 12px |
| Dialogs and larger surfaces | 16px |
| Pills | 999px |

Use rounded corners consistently, but do not make every component excessively rounded.

### Borders

- Card and panel edge: `1px solid #E2E8F0` (decorative; it does not need to reach 3:1).
- Emphasised divider: `1px solid #CBD5E1`.
- **Control edge: `1px solid #8391A6`.** The edge of a text field, select, checkbox or radio button is what tells people where to tap, so it must reach 3:1 against its background. On hover use `#64748B`.

### Elevation

Prefer borders over shadows. Use only these three levels, tinted with the ink colour:

| Token | Value | Use |
| --- | --- | --- |
| `shadow.none` | none | Cards and panels (default) |
| `shadow.sm` | `0 1px 2px rgba(23, 36, 58, 0.06)` | Sticky headers while scrolled |
| `shadow.md` | `0 4px 12px rgba(23, 36, 58, 0.10)` | Menus, popovers, toasts |
| `shadow.lg` | `0 12px 32px rgba(23, 36, 58, 0.14)` | Dialogs |

Avoid heavy, dark, or coloured shadows.

### Layers (z-index)

| Layer | Value |
| --- | --- |
| Page content | 0 |
| Sticky header | 30 |
| Side navigation drawer | 40 |
| Menus and popovers | 50 |
| Dialogs and their backdrop | 60 |
| Toasts | 70 |

Environment badges (such as the PRE-PROD marker) sit at 70. Do not invent other values.

---

## 7. Motion

Motion explains what changed; it never decorates.

| Token | Value | Use |
| --- | --- | --- |
| `motion.fast` | 120ms | Hover, press, focus |
| `motion.base` | 200ms | Menus, accordions, toggles |
| `motion.slow` | 300ms | Dialogs and drawers opening |
| `motion.ease` | `cubic-bezier(0.2, 0, 0, 1)` | Everything |

- Animate only `opacity` and `transform`.
- Respect `prefers-reduced-motion: reduce`: replace movement with an instant change or a fade.
- Never use motion as the only way to show something (a spinner needs a text label such as "Loading doctors…").
- No looping or auto-playing animation, apart from loading indicators.

---

## 8. Component standards

### Buttons

**Primary**

- Background: `#285AE8`
- Text: `#FFFFFF`
- Hover: `#204BCC`
- Pressed: `#193FAF`
- Radius: 8px
- Font: Inter, 14px, 600
- Minimum height: 44px (40px is acceptable only in dense desktop tables)

**Secondary**

- Background: `#FFFFFF`
- Text: `#17243A`
- Border: `#CBD5E1`
- Hover background: `#F8FAFC`

**Tertiary**

- Transparent background
- Text: `#285AE8`
- No prominent border

**Destructive**

- Use semantic error red.
- Reserve for actions such as delete or remove.
- Make destructive intent clear before confirmation, and ask for confirmation (see dialogs).

**Rules**

- One primary button per screen or card. Two buttons of the same size and style say "equal choices"; use style, not size, to show the preferred one.
- Buttons must have visible hover, focus, pressed, disabled, and loading states. Do not communicate state by colour alone. A loading button keeps its width, shows a spinner and the word "Saving…", and ignores further clicks.
- Labels start with a verb and say what happens: "Save changes", "Book appointment", not "Submit" or "OK".
- A disabled primary button must be explained (a hint next to it, or a validation message), not just grey.

### Links

- Colour `#285AE8`; underlined when inside a sentence, plain when it is a standalone navigation item.
- Hover darkens to `#204BCC`. Visited links are not restyled.
- Link text says where it goes ("Read the privacy policy"), never "click here".

### Inputs and forms

- Background: white
- Text: `#17243A`
- Border: `#8391A6` (hover `#64748B`)
- Radius: 8px
- Minimum height: 44px
- Label: Inter, 13px, 500, above the field
- Placeholder: `#5F6F86` (an example of the answer, never the label)
- Help text: 13px, `#5F6F86`, below the field
- Focus: `#285AE8` border plus the 2px focus ring
- Error: `#C93636` border, an error icon, and a message below the field that says what is wrong and how to fix it ("Enter a 10-digit phone number")
- Disabled: `disabled-bg` surface and `disabled-text`

Always use persistent labels. Do not rely on placeholders as the only labels.

Rules:

- Mark optional fields "(optional)" rather than marking required ones with a star.
- Set `autocomplete`, `inputmode` and `type` correctly (`email`, `tel`, `numeric`) so phones show the right keyboard.
- Validate when the person leaves the field, not on every keystroke. After a failed submit, move focus to the first error and list all errors at the top of long forms.
- Checkboxes, radio buttons and toggles have a 44 × 44px hit area including their label text.
- Never pre-fill a password. Never clear what someone typed when an error appears.

### Focus

Every interactive element shows a visible focus indicator for keyboard use.

- `outline: 2px solid #285AE8; outline-offset: 2px;` using `:focus-visible`.
- On a blue or dark surface, use a white inner ring plus the blue outer ring.
- Never remove the outline without replacing it.

### Cards

- Background: white
- Border: `1px solid #E2E8F0`
- Radius: 12px
- Padding: 20–24px
- Shadow: none by default

Use cards to group related information, not to wrap every individual element. Do not nest cards inside cards.

### Doctor card

The doctor card is the most-seen component, so it has its own rules.

- **Header:** a 48px avatar (the doctor's photo when they have given one, otherwise their initials on `primary-light` with `primary` text), the name in card-heading style, and below it the specialty in secondary text.
- **Verified:** show a "Verified" status badge (green) **only** when the registration is actually verified. Never show it by default.
- **Facts line:** location, then years of experience as "9 years' experience". One neutral badge style everywhere; do not use a different colour per page.
- **Languages:** show up to three, then "+2 more". Keep them on one line.
- **Actions:** one primary button (the main way to start: for example **View profile**), and the contact methods (**Call**, **WhatsApp**) as secondary buttons. Phone and WhatsApp numbers appear only for doctors who agreed to show them.
- **Save** is an icon button (bookmark) with an accessible name and a filled state when saved.
- **Data display rules:** join only the parts that exist (no leading or double commas); never repeat the same word twice ("Speech therapist, Speech therapist"); show nothing for empty fields instead of a placeholder like "Test address"; keep tags on one line and truncate with a count. Doctors with incomplete or test profiles are not listed.

### Tables

- Header background: `#F8FAFC`
- Header text: `#5F6F86`
- Body text: `#17243A`
- Row divider: `#E2E8F0`
- Row hover: `#F5F7FB`
- Keep column alignment and spacing consistent (numbers right-aligned).
- Provide clear empty, loading, and error states.
- On mobile, turn each row into a stacked card or scroll horizontally with a visible cue; never shrink text below 12px to fit.

### Navigation

- Use `#17243A` for standard navigation text.
- Active item: `#EAF0FF` background and `#285AE8` text/icon, plus a 2px blue bar on the leading edge in the side menu.
- Keep active states consistent across desktop and mobile.
- Use the same icon family and stroke weight throughout.
- Mobile always has a visible way into the menu, including for signed-out visitors, and the header is never crowded: the logo, one text link and one button at most.

### Status badges

Use semantic colours with restrained backgrounds:

| Status | Text | Background |
| --- | --- | --- |
| Success / verified | `success-text` `#0F6B49` | `success-light` |
| Pending | `warning-text` `#8A5206` | `warning-light` |
| Error / failed | `error` `#C93636` | `error-light` |
| Informational | `primary` `#285AE8` | `primary-light` |
| Neutral | `text.secondary` `#475569` | `surface-subtle` |

Always include readable status text, not colour alone. Badges are 12–13px, 600 weight, 6px radius.

### Alerts, banners and toasts

- **Inline alert:** semantic light background, a 1px border in the semantic colour, an icon, a title and one sentence. The text uses the `-text` token (or primary text).
- **Toast:** white, `shadow.md`, bottom of the screen, auto-dismisses after 6 seconds, can be dismissed, and is announced to screen readers (`role="status"`). Never put the only copy of important information in a toast.
- **Errors that block work** stay on screen as an inline alert until fixed.

### Empty, loading and error states

- **Loading:** a skeleton that matches the layout, shown immediately. After 3 seconds add the text "Still loading…".
- **Empty:** say what this place is for and give the next step ("No appointments yet. Find a doctor to book your first one.") with one button.
- **Error:** say what went wrong, whether the person's data is safe, and what to do ("We couldn't load doctors. Check your connection and try again." with a **Try again** button). Never show a raw error message or code as the only content.

### Dialogs and modals

- White surface, 16px radius, `shadow.lg`
- Clear title and description
- Consistent button placement: the primary action on the right, cancel on its left
- Obvious close control
- Keyboard focus moves into the dialog, stays inside it, and returns to the trigger on close; `Esc` closes it
- A dialog holds one short task. Destructive confirmations name what will be removed and use the destructive button

---

## 9. Iconography and imagery

### Icons

Use one consistent outline icon family, such as Lucide.

- Use consistent stroke weight (1.75px).
- Standard sizes: 16px, 20px, and 24px.
- Use icons to support labels, not replace essential text. An icon-only button needs an accessible name (`aria-label`) and a tooltip.
- Avoid mixing filled, outlined, and decorative icon styles without a reason. Filled is allowed only for a selected or saved state.

### Photography and illustrations

Prefer authentic photography of audiologists, hearing-care professionals, and patients.

Photography should feel:

- Natural and respectful
- Bright, calm, and contemporary
- Diverse in age and background
- Relevant to real hearing-care experiences

Avoid generic AI-looking 3D characters, floating medical icons, exaggerated sound-wave graphics, and unrelated stock imagery.

Use real people only with their written permission. Every image has meaningful alt text, or empty alt text if it is purely decorative.

---

## 10. Content and tone

The interface speaks like a calm, knowledgeable person: plain, warm and direct.

- **Plain words.** Write for someone reading in their second or third language. Prefer "doctor" to "provider", "book" to "schedule an engagement". Avoid jargon and abbreviations. If a medical term is needed, explain it once.
- **Sentence case** for headings, buttons, menu items and labels ("Find a doctor", not "Find A Doctor"). Names and proper nouns keep their capitals.
- **Verbs on buttons**, and keep the same name through a flow: a "Book appointment" button leads to a screen titled "Book appointment" and ends with "Appointment booked".
- **Errors:** what happened, then what to do. No blame, no apology, no technical codes.
- **Numbers and dates:** `18 Nov 2026`, `6:30 pm`, `₹500` for India and `$40` for the US. Always show the time zone for appointments when the doctor and patient may be in different ones.
- **Do not give medical advice.** The product connects people with licensed professionals. Keep the disclaimer visible, at least 14px, on pages that suggest care.

### Honesty rules

These protect trust and are also legal requirements for health services.

- **Never invent social proof.** No made-up testimonials, ratings, doctor counts or "trusted by" claims. Show a testimonial only when a real person agreed in writing to be quoted, and show a rating only when it is calculated from real reviews.
- **Badges mean something.** "Verified" is shown only after verification. "Top rated" is used only if it is sorted by ratings (otherwise say "Most experienced").
- **Claims need evidence.** Do not promise outcomes ("cures", "guaranteed").
- **No fake urgency.** No countdown timers or "only 2 slots left" unless it is literally true.

---

## 11. Consent and privacy patterns

The product handles health information, so privacy choices follow the same rules everywhere.

- **Ask in context,** at the moment a choice matters, in plain words, saying what is shared, with whom and why.
- **Unticked by default.** Optional consent checkboxes start empty. Required consent (such as accepting the privacy policy to create an account) is a separate, clearly marked checkbox linked to the full text, never hidden in a "By continuing you agree…" sentence.
- **Two equal answers.** A consent question has two buttons of the same size and style ("Yes, share" and "No, keep private"). Declining is never made to look like a mistake.
- **Easy to change.** Every consent has a place in Settings where it can be switched off, and says so when it is given.
- **Show the effect.** If someone declines, show what that means ("Doctors will see only that a patient viewed their profile").
- **Destructive privacy actions** such as deleting an account say exactly what is erased and what is kept, and need a typed confirmation.
- **Analytics and cookies:** off until the visitor accepts, and never on sign-in, health, chat or video-call screens.

---

## 12. Accessibility

Accessibility is essential for a hearing-care platform and should be built into every interface.

- Maintain WCAG 2.2 AA contrast wherever possible: 4.5:1 for text, 3:1 for large text, icons, focus rings and the edges of controls.
- Do not use colour as the only way to communicate status or meaning.
- Use readable text sizes and comfortable line spacing. Layouts must work at 200% zoom and with the browser's larger text setting, without horizontal scrolling or overlapping.
- Provide visible keyboard focus indicators and a logical focus order. Offer a "Skip to main content" link.
- Ensure controls have accessible names and labels. Set the page language (`lang`) and mark passages in another language.
- Make touch targets at least 44 × 44px where practical, with at least 8px between neighbouring targets.
- Support keyboard navigation for every action, including menus, dialogs, and the video call.
- Use captions and transcripts for relevant audio/video content.
- Never rely on sound alone for important notifications. Pair every sound with a visible message, and the other way round for important visual alerts where it helps.
- Provide clear validation and error messages.
- **Video consultations:** show a clear on-screen state for connecting, connected, muted and ended; give a text chat alongside the call; make sure the controls can be operated with a keyboard; show who is speaking with a visible indicator; and allow either side to turn on captions when that feature is available.
- Honour `prefers-reduced-motion` and, where it is simple, `prefers-contrast`.

Check actual foreground/background contrast before shipping. In particular, use dark text on pale blue backgrounds and white text only on sufficiently dark blue surfaces.

---

## 13. Responsive behaviour

The design system must work consistently on desktop, tablet, and mobile.

- Use responsive layouts rather than fixed-width page structures. Design the phone layout first.
- Collapse desktop navigation appropriately on smaller screens.
- Keep forms and primary actions easy to use on mobile: one column, large targets, the primary action reachable with a thumb.
- Allow tables to adapt through responsive columns or deliberate horizontal scrolling.
- Preserve the same colours, typography, radii, and component states at every breakpoint. Only sizes and layout change.
- Do not introduce a separate mobile colour theme.
- Test at 360px, 390px, 768px, 1024px and 1440px wide.

---

## 14. Implementation

### Tokens

The CSS variables below are the single source of truth. Mirror them in `apps/web/tailwind.config.js` so components use named classes and never raw hex values.

```css
:root {
  /* Brand */
  --color-primary: #285AE8;
  --color-primary-hover: #204BCC;
  --color-primary-pressed: #193FAF;
  --color-primary-light: #EAF0FF;
  --color-ink: #17243A;

  /* Neutrals */
  --color-background: #F5F7FB;
  --color-surface: #FFFFFF;
  --color-surface-subtle: #F8FAFC;
  --color-text-primary: #17243A;
  --color-text-secondary: #475569;
  --color-text-muted: #5F6F86;
  --color-border: #E2E8F0;
  --color-border-strong: #CBD5E1;
  --color-border-input: #8391A6;
  --color-disabled-bg: #EEF2F7;
  --color-disabled-text: #8A97AB;

  /* Semantic */
  --color-success: #16845B;
  --color-success-light: #E8F5EE;
  --color-success-text: #0F6B49;
  --color-warning: #A86408;
  --color-warning-light: #FFF4DF;
  --color-warning-text: #8A5206;
  --color-error: #C93636;
  --color-error-light: #FDECEC;
  --color-info: #285AE8;
  --color-info-light: #EAF0FF;

  /* Typography (the font variables are set by next/font; see section 4) */
  --font-heading: "Manrope", "Noto Sans", system-ui, sans-serif;
  --font-body: "Inter", "Noto Sans", system-ui, sans-serif;

  /* Radius */
  --radius-sm: 6px;
  --radius-control: 8px;
  --radius-card: 12px;
  --radius-dialog: 16px;
  --radius-pill: 999px;

  /* Spacing */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;
  --space-16: 64px;

  /* Elevation */
  --shadow-sm: 0 1px 2px rgba(23, 36, 58, 0.06);
  --shadow-md: 0 4px 12px rgba(23, 36, 58, 0.10);
  --shadow-lg: 0 12px 32px rgba(23, 36, 58, 0.14);

  /* Motion */
  --motion-fast: 120ms;
  --motion-base: 200ms;
  --motion-slow: 300ms;
  --motion-ease: cubic-bezier(0.2, 0, 0, 1);
}
```

### Tailwind class names

| Token | Class suffix | Example |
| --- | --- | --- |
| `color.brand.primary` | `primary` | `bg-primary`, `text-primary` |
| `color.brand.primary-hover` / `-pressed` / `-light` | `primary-hover`, `primary-pressed`, `primary-light` | `hover:bg-primary-hover` |
| `color.brand.ink` | `ink` | `text-ink` |
| `color.background` / `surface` / `surface-subtle` | `page`, `surface`, `subtle` | `bg-page`, `bg-surface` |
| `color.text.*` | `text-primary`, `text-secondary`, `text-muted` | `text-secondary` |
| `color.border`, `border-strong`, `border-input` | `line`, `line-strong`, `line-input` | `border-line`, `border-line-input` |
| Semantic | `success`, `success-light`, `success-text`, `warning…`, `error…`, `info…` | `bg-success-light text-success-text` |
| Radius | `rounded-sm`, `rounded-control`, `rounded-card`, `rounded-dialog` | `rounded-card` |

### Migration notes for this codebase

1. **Replace the old colours.** The site currently uses `#1D689B` (primary blue) and `#D12B2C` (red accent) from `tailwind.config.js`, and many screens use stray colours (near-black buttons, green WhatsApp text, amber badges, a blue-to-cyan headline gradient). All of these map to the tokens above. The logo wordmark uses the old blue and its orange and green underlines, so the logo needs updating or it will clash.
2. **Red is for errors only.** The patient sidebar currently uses a red bar for the active item; it becomes `primary-light` with `primary` text.
3. **`color.info` equals `color.brand.primary`.** Informational banners and links look alike. That is acceptable because banners always carry an icon and a title, as section 8 requires.
4. **Fonts.** Switch to `next/font` (section 4) and add the Indian-script fallbacks.
5. **Environment badge.** The PRE-PROD badge on the test site should use the warning tokens (`warning-light` background, `warning-text` text) so it follows the palette.
6. **Order of work.** (a) tokens and fonts in Tailwind and global CSS; (b) shared components (button, input, card, badge, dialog); (c) high-traffic screens: home, find-doctors, doctor card, sign-in; (d) signed-in screens; (e) audit against the checklist below.

### Checklist for every new feature

Before shipping a new page or component, check:

- [ ] Uses the shared brand colour tokens, with no raw hex values.
- [ ] Uses Manrope for headings and Inter for interface text.
- [ ] Uses the established spacing and radius scale.
- [ ] Uses standard buttons, inputs, cards, and navigation patterns, with one primary button per screen.
- [ ] Includes hover, focus, disabled, loading, empty, and error states where relevant.
- [ ] Works on desktop, tablet, and mobile, and at 200% zoom.
- [ ] Meets accessibility requirements: contrast checked with real values, 44px targets, visible focus, keyboard use, labels.
- [ ] Does not introduce unnecessary gradients, colours, shadows, or decorative effects.
- [ ] Copy is plain, in sentence case, with verbs on buttons, and contains nothing invented or unproven.
- [ ] Consent and privacy choices follow section 11.
- [ ] Looks and behaves like part of the same iRehab Care product.

---

## 15. Final brand rule

Do not create a new visual identity for individual sections or user roles.

The marketing website, audiologist dashboard, patient portal, admin panel, and mobile applications must all use this same design system.

Different workflows may require different layouts. They must never feel like different brands.

**iRehab Care — one unified, modern healthcare experience.**

---

## Verified contrast (WCAG 2.2)

Ratios are computed from the hex values. Text needs 4.5:1. Large text (24px, or 18.5px bold) and the edges of controls, icons and focus rings need 3:1.

| Foreground | Background | Ratio | Use | Result |
| --- | --- | --- | --- | --- |
| `#17243A` primary text | White | 15.56 | Body, headings | Pass |
| `#17243A` | `#F5F7FB` page | 14.50 | Body on page | Pass |
| `#17243A` | `#EAF0FF` | 13.64 | Selected rows | Pass |
| `#475569` secondary | White | 7.58 | Supporting text | Pass |
| `#475569` | `#F5F7FB` | 7.07 | | Pass |
| `#475569` | `#EAF0FF` | 6.64 | | Pass |
| `#5F6F86` muted | White | 5.12 | Hints, placeholders | Pass |
| `#5F6F86` | `#F5F7FB` | 4.77 | | Pass |
| `#5F6F86` | `#F8FAFC` | 4.89 | Table headers | Pass |
| `#5F6F86` | `#EAF0FF` | 4.48 | | **Do not use muted on pale blue** |
| `#285AE8` primary | White | 5.65 | Links, buttons | Pass |
| `#285AE8` | `#F5F7FB` | 5.27 | | Pass |
| `#285AE8` | `#EAF0FF` | 4.95 | Active navigation | Pass |
| White | `#285AE8` / `#204BCC` / `#193FAF` | 5.65 / 7.14 / 8.86 | Primary button states | Pass |
| `#0F6B49` success-text | `#E8F5EE` | 5.82 | Success badge | Pass |
| `#0F6B49` | White | 6.52 | | Pass |
| `#8A5206` warning-text | `#FFF4DF` | 5.85 | Warning badge | Pass |
| `#8A5206` | White | 6.38 | | Pass |
| `#C93636` error | White | 5.17 | Error text | Pass |
| `#C93636` | `#FDECEC` | 4.52 | Error badge | Pass |
| `#8391A6` input border | White | 3.20 | Control edge | Pass (3:1) |
| `#8391A6` | `#F8FAFC` | 3.06 | | Pass (3:1) |
| `#285AE8` focus ring | White / `#F5F7FB` | 5.65 / 5.27 | Focus indicator | Pass (3:1) |
| `#8A97AB` disabled text | `#EEF2F7` | 2.63 | Disabled controls | Exempt, but keep legible |

---

## Change log

- **1.3** — New iRehabCare logo (navy and burgundy) used in headers, footer, sign-in and the call screen; documented logo colours and reserved burgundy for future brand accents. Logo sits in a white pill, without a shadow, on dark backgrounds.
- **1.2** — Marketing header has no background (it sits on the page colour). Landing search is plain fields on the page, not a card inside a card.
- **1.1** — Adopted the four contrast fixes: `color.text.muted` becomes `#5F6F86`; added `color.success-text` `#0F6B49`, `color.warning-text` `#8A5206` and `color.border-input` `#8391A6`. Added disabled tokens. New or expanded sections: quick reference, text-on-surface rules, font stacks with Indian-script fallbacks, mobile type scale, breakpoints, elevation and layers, motion, links, focus, doctor card, alerts, empty/loading/error states, content and tone, honesty rules, consent and privacy patterns, accessibility for video consultations, Tailwind class names and migration notes. Replaced the Google Fonts import with self-hosted `next/font`. Secondary buttons now use `#CBD5E1` for their border.
- **1.0** — Initial foundation.
