# Design system

How the site looks and behaves, and why. One spacing scale, one type scale, one set of widths, used by every page and component. It draws on six published systems, read on 24 December 2026. Apple's Human Interface Guidelines (HIG) decide usability and accessibility. The other five were compared for spacing, grid, type and responsive layout.

- [`app.css`](../tools/site_src/assets/app.css) holds the tokens and components. [`landing.css`](../tools/site_src/assets/landing.css) adds the parts only the landing page has, and may use the tokens but not define any.
- `python3 tools/check_design.py` fails on any value outside these rules, and on any token below whose value differs from the stylesheet.
- `python3 tools/check_site.py` checks target sizes and sideways scrolling in a real browser.
- [DESIGN.md](../DESIGN.md) is about the risk method, not the interface.

## The rules in brief

1. Space comes from eight steps: 4, 8, 12, 16, 24, 32, 48, 64. Nothing in between, and no second scale.
2. Text comes from five sizes: 14, 16, 20, 24, 32. Only the page title goes larger. Each size has one line height.
3. The layout changes at 600, 840 and 1200px, and once more at 1600px for the third pane.
4. Every page uses the same 1280px container and the same margins, so the header always lines up with the content.
5. Everything that can be pressed is at least 44 by 44px. Filter chips alone drop to 32px high, and only for a mouse.
6. Text is at least 4.5:1 against every surface it sits on, in both themes. Edges of controls are at least 3:1.
7. A selected item looks the same everywhere: accent tint plus an accent edge. Its weight never changes, so nothing moves.

## What the six systems say

| | Apple HIG | Material 3 | Fluent 2 | Carbon | Atlassian | Ant Design |
|---|---|---|---|---|---|---|
| **Base unit** | None published | 8 | 4 | 8 (mini unit) | 8 | 8 in the layout page, 4 in the newer design file |
| **Spacing steps** | None. About 12pt around controls with a border, 24pt around those without | 0, 2, 4, 6, 8, 10, 12, 14, 16, 20, 24, 32, 36, 40, 48, 56, 64, 72 | 0, 2, 4, 6, 8, 10, 12, 16, 20, 24, 28, 32, 36, 40, 48, 52, 56 | 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 160 | 0, 2, 4, 6, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80 | 4, 8, 16, 24, 32 |
| **Grid** | Layout guides and safe areas. No column grid for web | Panes: one, then two, then up to three | 12 columns are common; gutters are multiples of 4 | 4, 8 then 16 columns; 32 gutter | 2, 6 then 12 columns; 12 then 16 gutter | 24 columns; gutter 16 + 8n |
| **Page margin** | System margins | 24 at 840 to 1199 | Not given | 0, 16, 24 | 16, then 32 | A minimum, not given |
| **Width breakpoints** | Two size classes, compact and regular, with no pixel value | 600, 840, 1200, 1600 | 480, 640, 1024, 1366, 1920 | 672, 1056, 1312, 1584 | 480, 768, 1024, 1440, 1768 | 576, 768, 992, 1200, 1600, 1920 |
| **Body text** | 17pt on iPhone, 13pt on Mac; minimum 11 and 10 | Scale built from 14 | 14/20 | 14/20, or 16/24 for reading | 14/20, or 16/24 for reading | 14/22 |
| **Headings used in apps** | 20, 22, 28, 34 | Ratio 1.125 | 16, 20, 24, 28, 32, 40 | 14, 16, 20, 28, 32 | 14, 16, 20, 24, 28, 32 | 16, 20, 24, 30, 38 |
| **Weights** | Regular to bold; avoid thin | Baseline and emphasised | 400, 600, 700 | 300, 400, 600 | 400, 500, 600, 653 | 400 and 600 only |
| **Line length** | Limit width for reading | 40 to 60 characters | Not given | Not given | Not given | Not given |
| **Press target** | 44 by 44 | 48 touch, 44 pointer, 8 apart | 44 on iPhone and web | Not read | 32 or more | Control height 32 |
| **Contrast** | 4.5:1, aim for 7:1 with custom colours | Not read | 4.5:1, 3:1 large text and controls | 4.5:1, 3:1 large text and controls | WCAG 2.2 AA | 7:1 for body text; notes that some defaults miss 4.5:1 |
| **Motion** | Brief, optional, not on frequent actions | Not read | Short; larger things take longer | 70 to 700ms | 50 to 600ms; exits faster | 100, 200, 300ms |

"Not given" means the pages read do not say. "Not read" means the page that would say was not opened, so nothing is claimed.

## What was chosen, and what was turned down

**Spacing: the steps the systems share.** 4, 8, 12, 16, 24, 32, 48 and 64 are all in Carbon, Atlassian and Material. Fluent has all but 64, and Ant's five steps are a subset. Mixing the full scales would have put 20, 28, 36, 40, 52, 56 and 72 side by side, too close to tell apart.
- *2, 6 and 10 were turned down.* Fluent has them to make up for padding inside its own icons, and Material calls them nested units. This site draws its own icons, so it has no use for them. They were the most common stray values here.
- *20, 28, 36 and 40 were turned down.* Each sits between two steps that already work.

**Breakpoints: Material's.** It is the only set stated for the web that also says how many panes fit at each width, which is the question this site asks. Apple asks for layouts based on the space available, not the device, and these widths do that. Carbon, Fluent, Atlassian and Ant each cut elsewhere; taking a number from each is how the site came to have about 16 of them.

**Grid: 12 columns** (Atlassian and Fluent), because halves, thirds and quarters all come out whole. Carbon's 16 and Ant's 24 are finer than three or four panes need.

**Type: 14, 16, 20, 24, 32.** All five sizes are in Fluent and Atlassian, and Ant and Carbon share most of them. Line heights are rounded to 4px, as Fluent, Carbon and Atlassian do. The former 13px captions became 14px: two sizes 1px apart do not read as a hierarchy, and Material warns against small differences.
- *Apple's 17pt body was not used.* It is set for San Francisco on a phone. Public Sans is wider with a larger x-height, and 16px keeps text in step with the browser's own default when someone enlarges it.
- *12px and under was not used*, although four systems allow it. It passes Apple's minimum but is hard work in a catalogue this dense. Key names such as Esc, at 12.25px, are the one exception.

**Targets: Apple's 44, for a mouse as well as a finger.** Material's 48 is larger than Apple needs, and Atlassian's 32 is too small to touch. Filter chips keep 32px for a mouse, above Apple's 28pt Mac default, because 13 of them share a panel.

**Where the site departs from Apple.** The HIG advises against an appearance setting inside an app. The site keeps its Light, Dark and System choice, because it is light by default and dark is for those who ask for it. System follows the device.

## Tokens

The check compares this table with the stylesheet, so change both together.

### Space

| Token | Value | Use |
|---|---|---|
| `--s-1` | `4px` | Inside a tag or a list panel; between an item and its own detail |
| `--s-2` | `8px` | Between a label and its field, and between controls in a row |
| `--s-3` | `12px` | Inside a list row or notice; between parts of one group |
| `--s-4` | `16px` | Inside a panel on small screens; between panels |
| `--s-5` | `24px` | Inside a panel at 1200px and up; between groups; grid gutter |
| `--s-6` | `32px` | Between sections on small screens |
| `--s-7` | `48px` | Between sections at 840px and up. On the landing page, above and below each section, because some have their own background |
| `--s-8` | `64px` | At the foot of a page |

Related things sit closer together than unrelated things: item to its detail 4, control to control 8, group to group 24, section to section 32 or 48. A panel's own padding is never smaller than the gaps inside it.

Not spacing, so not on the scale: hairlines (1px), focus rings (2px), the selected edge (3px), icon drawing and the 2px nudge that centres a tick box on its line of text.

### Type

| Token | Value | Use |
|---|---|---|
| `--t-footnote` | `.875rem` | 14px. Labels, buttons, tags, counts, help text |
| `--l-footnote` | `1.25rem` | 20px |
| `--t-body` | `1rem` | 16px. Reading text, fields, item names, h4 |
| `--l-body` | `1.5rem` | 24px |
| `--t-title3` | `1.25rem` | 20px. h3, and the opening paragraph at 840px and up |
| `--l-title3` | `1.75rem` | 28px |
| `--t-title2` | `1.5rem` | 24px. h2, and figures |
| `--l-title2` | `2rem` | 32px |
| `--t-title1` | `2rem` | 32px. The three catalogue counts at 840px and up; on the landing page, section titles at 840px and up, and the two link counts |
| `--l-title1` | `2.5rem` | 40px |
| `--t-page` | `2rem` | h1. 32px, then 40px at 840px and 48px at 1200px |
| `--l-page` | `2.5rem` | 40px, then 48px and 56px |
| `--t-code` | `.875em` | Code and key names, relative to the text around them |
| `--w-body` | `400` | Text |
| `--w-strong` | `600` | Labels, buttons, item names, emphasis |
| `--w-head` | `700` | Titles and figures |
| `--tr-head` | `-.015em` | Titles of 20 and 24px, and figures |
| `--tr-page` | `-.03em` | The page title. All other text has no tracking |

The heading level decides the style: h1 page, h2 title 2, h3 title 3, h4 body strong. The landing page alone sets h2 at title 1 from 840px, because each one opens a full-width section and has no other title near it. Inside the details panel and the diagram columns, h3 is body strong, because the panel already has a title. Sentence case throughout, no capitals for emphasis, left aligned. `--measure` keeps a line to about 75 characters, inside the 80 that WCAG sets at its strictest level. Material prefers 40 to 60, which would leave the wide pages half empty.

### Shape and layout

| Token | Value | Use |
|---|---|---|
| `--radius-sm` | `4px` | Tags and key names |
| `--radius` | `8px` | Buttons, fields, notices, list rows |
| `--radius-lg` | `12px` | Panels, popovers, the sheet |
| `--radius-full` | `999px` | Filter chips, progress bar |
| `--page` | `80rem` | Container, margins included |
| `--measure` | `34em` | Longest line of text |
| `--tap` | `44px` | Least height and width of anything pressed, and the height of fields |
| `--chip-h` | `32px` | Filter chips with a mouse; 44px on a touch screen |

A row inside a panel has 8px corners and sits 4px in from the panel's 12px corners, so the curves run parallel.

| Width | Margin | Header | Layout |
|---|---|---|---|
| Under 600 | 16 | 56, menu | One column |
| 600 to 839 | 24 | 56, menu | One column; definition lists and the About diagram go side by side |
| 840 to 1199 | 32 | 64, links | Two columns for the mapper, About and the introduction. The diagram has its three columns; the typology list sits above it |
| 1200 and up | 32 | 64, links | The list sits beside the diagram, 3 columns to 9, and details open at the side |
| 1600 and up | 32 | 64, links | List, diagram and details together. Between 1200 and 1599 the list steps aside while details are open |

Page layouts sit on 12 columns with a 24px gutter: introduction 7 and 5, list and diagram 3 and 9, mapper 6 and 6, About 4 and 8, page not found 7 and 5, landing page 7 and 5 for the opening and 6 and 6 after it. The space for the header when jumping to a section is `--stick`, never a typed number.

Write widths as ranges, such as `(width>=840px)`, and use the same numbers in `matchMedia`.

### Colour

| Token | Value | Use |
|---|---|---|
| `--bg` | `light-dark(#f6f9fc,#0b1220)` | Page |
| `--panel` | `light-dark(#fff,#121a2b)` | Panels, fields, buttons |
| `--panel-2` | `light-dark(#eef2f7,#1a2436)` | Hover, excluded items |
| `--ink` | `light-dark(#0a2540,#f6f9fc)` | Main text |
| `--ink-2` | `light-dark(#425466,#c5d0dc)` | Supporting text |
| `--ink-3` | `light-dark(#5b6577,#93a2b6)` | Captions, counts, placeholders |
| `--link` | `light-dark(#4f46e5,#a5b4fc)` | Links and any text in the accent colour |
| `--accent` | `light-dark(#635bff,#8b85ff)` | Fills, selected edges, connectors, focus. Not for text |
| `--on-accent` | `light-dark(#fff,#0b1220)` | Text on the accent |
| `--rule-strong` | `light-dark(#76869a,#7588a0)` | Edges of fields and other controls |
| `--warn` | `light-dark(#9a3412,#fbbf24)` | Draft and unverified notices |
| `--flag` | `light-dark(#c42b45,#ff8097)` | Indicators in the landing page's drawings, against the accent for controls. Always with a label or a side of its own. Not for errors or notices |

Every text colour is at least 4.5:1 on the page, on both panel colours and on the selected tint. `--rule-strong` and `--accent` are at least 3:1 on the same four. Colour is never the only sign: a selected item also has an edge, a tick or an underline, and a warning tag says what it warns about.

### Motion

| Token | Value | Use |
|---|---|---|
| `--d-press` | `100ms` | Press feedback |
| `--d-fast` | `150ms` | Hover and selection; closing the details panel |
| `--d-base` | `200ms` | Something appearing |
| `--d-slow` | `250ms` | The details panel opening, the largest thing that moves |
| `--d-reveal` | `400ms` | The About diagram, and landing page sections as they arrive, once each |

Only transform, opacity and clip-path move. Nothing loops. The landing page's 3D model follows the same rule: it moves in answer to a scroll, a drag or a choice, then stops. With reduced motion it does not move at all. Opening takes longer than closing. Keyboard actions do not animate. With reduced motion on, only short fades remain.

## Component states

| State | Treatment |
|---|---|
| Hover (mouse only) | `--panel-2` fill, and `--rule-strong` on an outlined control. Text links underline |
| Pressed | 60% opacity at once; buttons also shrink to 97%. Reduced motion keeps only the opacity |
| Selected | `--sel` fill (10% accent) with an accent edge: a 3px left edge in lists, an outline on tabs, tiles and chips |
| Related, when tracing a link | The 3px edge at half strength. Unrelated names turn `--ink-3` |
| Focus | 2px `--focus` ring, 2px clear of the control, or 2px inside where a container would clip it. Never removed |
| Disabled | 45% opacity, and the reason in words beside it |
| Excluded | `--panel-2` fill, struck-through name and an "Excluded from export" tag |
| Empty, loading, failed | A sentence that says which, and a button where there is something to do |

## Components

- **Buttons.** Three looks at one height: accent fill for the likeliest action, outline for the rest, plain text for lesser actions. One filled button in a view, as Apple advises using style and not size to mark the preferred choice.
- **Fields and menus.** 44px high, so a field and a button in one row line up. Always a visible label; the placeholder is only an example.
- **Tags and filter chips.** Tags state a fact, have 4px corners and cannot be pressed. Chips filter, are pill shaped and can.
- **Lists.** Rows have 8 by 12 padding and touch each other, so there is no dead gap between targets.
- **Details panel.** A sheet from the bottom under 1200px, with a grabber, a Close button, swipe to dismiss and up to 56% of the height, so the item it describes stays in view. A side panel from 1200px.
- **Notices.** Warm tint, 8px corners. The draft notice shows on every page.

## Changing something

1. Use an existing token. If none fits, the design is usually what needs to change.
2. If a rule has to change, change it here and in `app.css` in one pull request, and say why.
3. Run `python3 tools/check_design.py`, then the steps in the [verify skill](../.claude/skills/verify/SKILL.md).

## Sources and limits

Pages read on 24 December 2026:

- **Apple HIG:** [layout](https://developer.apple.com/design/human-interface-guidelines/layout), [typography](https://developer.apple.com/design/human-interface-guidelines/typography), [accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility), and the pages on buttons, colour, dark mode, disclosure controls, focus and selection, lists and tables, motion, popovers, search fields, segmented controls, sheets, text fields and toggles.
- **Material 3:** [breakpoints](https://m3.material.io/foundations/layout/breakpoints/overview), [spacing tokens](https://m3.material.io/styles/spacing/tokens), [type scale](https://m3.material.io/styles/typography/type-scale-tokens), [structure and target sizes](https://m3.material.io/foundations/designing/structure).
- **Fluent 2:** [layout](https://fluent2.microsoft.design/layout), [typography](https://fluent2.microsoft.design/typography), [accessibility](https://fluent2.microsoft.design/accessibility), [motion](https://fluent2.microsoft.design/motion).
- **Carbon:** [spacing](https://carbondesignsystem.com/building-blocks/foundations/spacing/overview/), [2x grid](https://www.carbondesignsystem.com/building-blocks/foundations/2x-grid/overview), [type sets](https://www.carbondesignsystem.com/building-blocks/foundations/typography/type-sets), [colour accessibility](https://www.carbondesignsystem.com/building-blocks/foundations/accessibility/color), [motion](https://carbondesignsystem.com/elements/motion/overview/).
- **Atlassian:** [spacing](https://atlassian.design/foundations/spacing/), [grid](https://atlassian.design/foundations/grid), [typography](https://atlassian.design/foundations/typography), [design file](https://atlassian.design/DESIGN.md).
- **Ant Design:** [layout](https://ant.design/docs/spec/layout/), [font](https://ant.design/docs/spec/font), [grid](https://ant.design/components/grid/), [design file](https://ant.design/design.md).

Some of these pages keep values in pictures or panels that could not be read as text: the pixel sizes of Material's type styles, Ant's two arrays of layout sizes, and Atlassian's type scale diagram (its sizes come from the typography page instead). Nothing above fills those in from memory. Fluent, Carbon, Atlassian and Ant were read through a tool that summarises a page and may serve a copy up to three months old, so check the live page before quoting one of their figures elsewhere.
