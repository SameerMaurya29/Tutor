# Flora — Design System

---

## 1. Visual Direction

Flora feels **calm, soft, academic, friendly, minimal, and personal**—inspired by pastel student stationery and clean conversational interfaces.

### Design Principles
- Generous whitespace and calm surface hierarchy.
- Compact, readable typography without giant headings or oversized response cards.
- Minimal message bubbles without heavy borders or drop shadows around every turn.
- Visuals appear purposefully when explaining or tracing Binary Search—no permanent empty visualizer panels.

### Anti-Patterns Explicitly Avoided
- Excessive purple gradients or neon accents.
- Glassmorphism everywhere.
- Dark developer-dashboard styling.
- Heavy drop shadows or thick card outlines on every element.
- Robotic AI illustrations, fake metrics, leaderboards, or generic ChatGPT/Gemini/Claude clones.

---

## 2. Colour Palette (Exact Tokens)

| Token | CSS Variable | Hex | Purpose |
|---|---|---|---|
| Warm Ivory | `--bg-canvas` | `#F8F5F0` | Main application background |
| Soft Lavender | `--bg-selected` | `#E9E1F3` | Selected surfaces and highlights |
| Lavender Accent | `--accent-lavender` | `#A995C9` | Decorative and secondary accents |
| Deep Lavender | `--accent-primary` | `#806A9E` | Primary actions and active states |
| Soft Green | `--bg-success` | `#DFEBDD` | Success and learning completion |
| Soft Pink | `--accent-pink` | `#F6E2EA` | Notebook accents and mascot |
| Soft Border | `--border-soft` | `#E9E3E0` | Dividers and outlines |
| Charcoal | `--text-primary` | `#302D35` | Primary text |
| Muted Grey | `--text-muted` | `#817987` | Secondary text |
| White | `--bg-surface` | `#FFFFFF` | Input surfaces and clean content areas |

---

## 3. Typography

### Font Families
- **Interface & Body:** `Inter` (weights 400, 500, 600)
- **Headings:** `DM Sans` (weights 500, 600)
- **Notebook Handwriting (selective headings & annotations only):** `Kalam` (weights 400, 700)
- **Code & Formulas:** `JetBrains Mono` (weights 400, 500)

### Dark Theme Tokens (Paired with Light Tokens)
| Token | CSS Variable | Dark Hex | Purpose |
|---|---|---|---|
| Warm Espresso | `--bg-canvas` | `#19171C` | Main dark canvas background |
| Elevated Plum | `--bg-surface` | `#221F26` | Input surfaces and cards |
| Muted Lavender Tint | `--bg-selected` | `#322B3D` | Selected surfaces and highlights |
| Soft Lavender | `--accent-lavender` | `#B8A6D9` | Decorative and secondary accents |
| Deep Lavender | `--accent-primary` | `#9F88C4` | Primary actions and active states |
| Sage Dark | `--bg-success` | `#233327` | Success and learning completion |
| Dusty Rose | `--accent-pink` | `#3B2932` | Notebook accents and mascot halo |
| Hairline Warm | `--border-soft` | `#332E38` | Dividers and outlines |
| Soft Cream | `--text-primary` | `#F3EFEA` | Primary text |
| Muted Mauve | `--text-muted` | `#A79FB0` | Secondary text |

### Theme Flash Prevention & Motion
- Apply `data-theme="light" | "dark"` via a tiny pre-hydration `<head>` script reading saved preference (`localStorage`) or `prefers-color-scheme`, ensuring zero flash of the wrong theme on load.
- Use clean Lucide icons throughout navigation and section headers—never emojis as section icons.

### Type Scale
| Element | Size | Line Height | Font |
|---|---|---|---|
| Main page title | `20–24px` | `1.3` | Inter / DM Sans |
| Section title | `16–18px` | `1.35` | Inter |
| AI response | `14–15px` | `1.6` | Inter |
| User message | `14–15px` | `1.55` | Inter |
| Composer text | `14–15px` | `1.5` | Inter |
| Secondary labels | `11–12px` | `1.4` | Inter |
| Notebook heading | `24–30px` | `1.25` | Kalam (handwritten) |
| Notebook body | `14–16px` | `1.65` | Inter |

---

## 4. Spacing & Layout

### Desktop (`>= 768px`)
- Compact left navigation rail (`~200–220px`, collapsible if desired) with 3 items: **Learn**, **My Notes**, **History**.
- Centered conversation column (`max-width: 760px`) with generous breathing room on `--bg-canvas` (`#F8F5F0`).
- Contextual Binary Search problem bar pinned cleanly or docked softly in Learn during assessment; interactive visual explainer expands cleanly inline or in a collapsible side/top panel only when active.

### Mobile (`< 768px`)
- Compact top header with slide-over/drawer navigation trigger + subtle Flora companion & active mode indicator.
- Full-width conversation column with zero horizontal overflow (`overflow-x-hidden`, horizontally scrollable array strip if narrow).
- Fixed bottom composer respecting safe-area insets.

---

## 5. Core Components

1. **Expandable Composer:**
   - Initial height: `64px` (within `60–70px` target).
   - Auto-expands smoothly with input up to `max-height: 180px`, then scrolls internally.
   - `Enter` sends; `Shift + Enter` inserts newline.
   - Attachment button + inline attachment chips (name, type, size, status, remove button).
   - Send button (`#806A9E`) activates only when text or valid attachment exists.
2. **Message Hierarchy:**
   - User messages: subtle soft surface (`#E9E1F3` / `#FFFFFF` tint), right-aligned or clean compact block, max width `80%`.
   - Flora AI messages: clean open typography on canvas with small Flora avatar badge, subtle formatted blocks for formulas (`JetBrains Mono`), definitions, and step tables.
3. **Flora Mascot (`FloraMascot.tsx`):**
   - Small (`36–44px` inline/header), fluffy pastel-pink cloud-like character (`#F6E2EA`) with rounded cream face (`#FFFDF9`), soft charcoal eyes/smile (`#302D35`).
   - Consistent SVG geometry across all 7 states:
     - `idle`: gentle vertical float + occasional blink
     - `listening`: slight attentive tilt
     - `thinking`: gentle bounce + moving 3-dot indicator
     - `explaining`: soft rhythmic pulse while streaming/rendering response
     - `generating-notes`: small pen/writing wiggle
     - `success`: tiny happy hop + soft green sparkle
     - `error`: gentle tilt + concerned expression
4. **Handwritten Digital Notebook (`My Notes`):**
   - Warm paper sheet (`#FFFDF9` over `#F8F5F0`) with subtle ruled/dot paper texture, subject & date pill at top, `Kalam` headings with SVG hand-drawn underline/highlight (`#F6E2EA` / `#E9E1F3`), `Inter` paragraphs, and `JetBrains Mono` algorithm logic.
5. **Revision Cards:**
   - Clean text-first flashcards (`max-width: 560px`), subtle `#E9E3E0` border, reveal-answer button, and "Mark as revised" toggle (`#DFEBDD` tint when revised).

---

## 6. Accessibility & Motion

- All interactive controls use semantic `<button>`, `<nav>`, `<main>`, `<textarea>`, `aria-label`, and keyboard focus rings (`#806A9E`).
- All CSS animations wrapped in `@media (prefers-reduced-motion: reduce)` fallbacks that disable bounce/float/pulse motion while preserving state readability.
- Colour contrast: `#302D35` on `#F8F5F0` and `#FFFFFF` exceeds WCAG AA (`> 11:1`).
