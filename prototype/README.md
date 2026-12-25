# Routeprint UI prototype

Source of the clickable UI prototype (landing page + planner, desktop and mobile, light and dark;
round 2 frames light only),
built as a Claude Design canvas from [../docs/prototype-prompt.md](../docs/prototype-prompt.md).

Mock data only; decisions it led to are recorded in [../docs/design.md](../docs/design.md).

| Path | Content |
|---|---|
| [routeprint.css](routeprint.css) | Design tokens (CSS custom properties, light + dark) and components — the porting target for Astro |
| [canvas/Main.dc.html](canvas/Main.dc.html) | The whole UI as one component: markup, mock data, interaction logic |
| `canvas/B-*.dc.html` | Thin frames that render `Main` per page, width and theme |
| [canvas/canvas.json](canvas/canvas.json) | Canvas layout and notes |
| [r2.css](r2.css) | Round 2 styles on top of `routeprint.css`: budget year, flow |
| [canvas/R2-Flow.dc.html](canvas/R2-Flow.dc.html) | **Current reference:** landing → planner (budget year + round-1 side panel) → share, in one frame; `R2-Flow-Mobile` renders it at phone width |
| `canvas/R2-Budget-Year*.dc.html`, `R2-Boarding-Pass`, `R2-Compare` | Round 2 experiments A, B and D |
| `canvas/R2-Ruler.dc.html` | Experiment C, rejected (too complicated); kept for the record |

- The `.dc.html` files use the Design canvas format (`<x-dc>`, `{{holes}}`, `<sc-if>`, `<sc-for>`,
  `DCLogic`) and only run inside the canvas; they are a reference, not production code.
- In the canvas the stylesheets are loaded from uploaded assets (`/_blob/…` in each frame's
  `<head>`); this folder's `routeprint.css` and `r2.css` are the same files.
- Round 2 uses the D3 yearly budget: 1.7 t CO2e per person in 2030 (Hot or Cool Institute 2025).
- Inter (and IBM Plex Mono in R2-Flow and R2-Boarding-Pass) are loaded from Google Fonts in the
  canvas only. Do not port those links: production self-hosts the fonts or uses the system
  stack, so "No tracking" holds (design.md D7).
- Values marked "example" in the UI (stop factor, per-aircraft factors, take-off/landing split)
  are placeholders, not sourced data.
- Where the frames and [design.md](../docs/design.md) differ, design.md applies, e.g. the "matches"
  wording in the Google TIM cross-check and figures from before the engine existed.
