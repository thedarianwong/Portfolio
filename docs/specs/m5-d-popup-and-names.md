# M5-D: the centre pop-up in every room, and the new names

Approved by Darian 2026-12-28 from the mockup (docs/design/popup-mockup.html; open it with ?room=work or ?room=research
for the other colours). "Perfect for all rooms... everything is the right amount... apply to all pages."
The content structure will change later: Darian is preparing a folder with all details.

## 1. Names
| Where | Was | Now |
| --- | --- | --- |
| The site: jumbotron, ring lights, page titles, front door, line under Darian's name, press wall, fallbacks | Hall of Fame | MyCareer |
| The projects room: tunnel sign, menus, page titles, headings, ring words, skip link | Walk of Fame | Hall of Fame |
- Both change together. Exact letters: "MyCareer" (capitals only where a surface is all capitals already, like the press wall).
- Routes, ids and file names stay (`/projects`, `projects`). Front door title is exactly "MyCareer"; others are "<page> | MyCareer".
- Our own lettering; nothing that copies the NBA 2K logo.

## 2. The pop-up (motion mode)
- **Which pages:** every page that opens over a room: projects, categories (Real Consumers, Data, Software), jobs and
  leadership, studies, schools, interests, and the "In this room" lists. Same layout everywhere.
- **Place:** centred. Laptop 760 px wide at most, 640 px high at most. Phone: nearly the whole screen (18 px at the sides).
- **Look:** as the mockup. Broken glowing bars outside the panel, boxed title, one-line text, facts box with icons, story,
  links. Only slightly see-through (the mockup's values) so text keeps 4.5:1 over the brightest part of any room.
- **Room behind:** dimmed and softly blurred, whole room visible round the panel. The top bar hides while it is open.
- **Colours** come from one small token set per room: projects gold on red (Texturina), work violet, research pink,
  education gold and cream, personal court blue, press silver. Fonts stay as each room has them now.
- **Title** stays at the top while the rest scrolls. Long titles wrap; no sideways scroll at 320 px.
- **Close:** X (44 px), Escape, a tap on the room, browser back. Focus goes in on open, stays inside while open, and
  returns to what opened it. `role="dialog"`, `aria-modal`, named by the title. Status chips keep their ADR-002 colours.
- **Opening:** the mockup's short unfold and glow; none under reduced motion.
- **Speed:** the blur must not cost frames on a phone. If a blurred live canvas does, hold the room's last frame while the
  pop-up is open, or dim without blur on the low tier.
- **Press Conference:** the question stays docked along the bottom so the reporter is seen, and gets the same frame and facts look.
- **Simple mode:** a plain page as now, with the new names and the facts list. No dialog, no blur.

## 3. No extra room title
The visible title over the Hall of Fame room goes (the dropdown names the room). The h1 stays for screen readers.
No other room shows a title over the scene.

## 4. Facts
Markup, the contract between content-dev and ui-dev, in place of `.year`, `.role` and `.org` on exhibit pages:
```html
<article class="exhibit">
  <h1>Title</h1>
  <p class="one-line">...</p>
  <dl class="facts"><div data-fact="year"><dt>Year</dt><dd>2026</dd></div>...</dl>
  <section class="story">...</section> <links and see-also as now>
</article>
```
- `data-fact`: `year`, `status` (its dd holds the existing chip), `kind` (the project's frame), `role`, `built-with`, `result`.
- Labels: Year ("Dates" in the locker room), Status, Kind, My role ("Title" in the locker room, "Studied" for schools), Built with, Result.
- A fact without a value is left out. The live site never shows "To be added" and never invents one.
- `builtWith` and `result` are new optional text fields on Exhibit; both are empty until Darian's content arrives.
- Icons are inline SVG or CSS masks set by ui-dev from `data-fact`, hidden from screen readers.

## 5. Lanes
content-dev: src/data, scripts. ui-dev: src/ui. scene-dev: src/scene and its tests. Lead: types, main.ts, index.html, merges.
Not here: glass cases, brighter Hall of Fame, Blender for the rooms (next spec).

## 6. Checks
1. No "Walk of Fame" in any built page or on any 3D surface; "Hall of Fame" only names the projects room.
2. Each page kind in all six rooms at 1280x800, 390x844 and 320x640: centred, no sideways scroll, title stays, all of it reachable.
3. Close four ways; focus in, trapped, back. Deep link to an exhibit opens the pop-up over the room.
4. axe: no A or AA violations in motion and simple mode. Contrast measured on the brightest room.
5. Frame rate with the pop-up open is no lower than the room alone, low tier.
6. Reduced motion: no unfold. Simple mode: no canvas, same content, same URL.
7. JS before the shot stays under 200 KB gzip; lint, types, unit tests and build pass.
