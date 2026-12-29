# Blender sources

Scripts that build the models in `public/assets/court/`. Nothing here is imported by the site, so nothing here is published.

Run one with `/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python src/scene/blender/<name>.py -- <out dir>` (made with Blender 5.3.1), then optimise it with gltf-transform.

## Rebuild and check
`src/scene/blender/build.sh [name ...]` runs Blender (headless) for each script, then welds and meshopt-compresses the raw GLBs into `public/assets/court/` (`RAW` sets the raw folder). `common.py` holds the helpers: modelling in glTF axes, vertex colours with baked occlusion (ray casting, no GPU), export. No textures, so the scene needs `GLTFLoader` and `MeshoptDecoder` only (no KTX2, no Draco, no WebP).
`node tests/scene/glb-preview.mjs public/assets/court <out dir> hoop ball jumbotron:hung portal:portal bowl_half:bowl jersey:front ...` loads each GLB in a three.js page (headless Chromium) and saves three-quarter renders; `renders/` keeps one per model and `contact-sheet.png`.

## Models (origin, facing, parts)
| File | Origin and facing | Parts (one draw call each) |
| --- | --- | --- |
| hoop | floor under the pole; board faces -z; board 1.8 m, rim 2.18 m out, rim 3.05 m | hoop_body (vc), rim (glow), board_glass (glass, alpha) |
| ball | floor; centre at y 0.12 | ball (vc) |
| jumbotron | centre of the body (JUMBO x, y, z); front screen faces -z; hanging frame to +1.35 m | jumbo_frame (vc), light_bar (glow), screen_n, screen_s, screen_e, screen_w, screen_ring (material `screen`, UV 0..1, no vertex colour) |
| portal | world, right half (x >= 0), mirror with scale.x = -1: the two cuts in the stands (work in front, research behind) built from `layout.py`, the same numbers as bowl_half. Each tunnel's frame: x across, z minus the distance behind the mouth; walls from the front wall to the face at z -4.3, face with the 4 x 3.2 opening, slim sign bed (plane for the painted sign 0.02 in front of the face), corridor to z -9 | front_body, back_body (vc), front_strips, back_strips (glow, white: the opening's inner edge, the sign's rim, the corridor) |
| bowl_half | world: centre spot; right half (x >= 0), mirror with scale.x = -1 | bowl_terrace, bowl_seats (vc) |
| jersey | centre of the jersey; front -z | jersey (vc, tint with material.color) |
| scorer_table, announcer_table | floor, table centre; lit front faces -z, chairs at +z | table_body (vc), table_glow (glow) |
| bench | floor, centre of the chairs; ball rack at +x 3.1 | bench_body (vc) |
Materials are named `vc` (vertex colour x baked occlusion, roughness about 0.6), `glow` (emissive, set `emissive` per use), `glass`, `screen`, `label`. All `vc` parts can be merged into one mesh after their transforms are applied.

## Hoop facing (beyond doubt)
The hoop model stands with its pole at the origin and the **board on the -z side**: -z is the playing side, +z is the pole and the back of the hoop. Place the hoop with its origin at the pole base on the baseline. The hoop at z = -14.6 (in front of the visitor) needs a yaw of 180 degrees (its board then looks toward +z, centre court). The hoop at z = +14.6 needs **yaw 0** (unrotated: board toward -z, centre court). A hoop that shows its back to centre court is turned the wrong way. Positions across x: the model is symmetric.

## Courtside audience (audience.py)
| File | Parts | Triangles | Size |
| --- | --- | --- | --- |
| courtside_chair | `chair` | 44 | 3.2 KB |
| courtside_people | `p0_skin`, `p0_hair`, `p0_clothes` ... `p3_*` (p0 upright, p1 leans forward, p2 cheering, p3 turned to a neighbour at its -x side; mirror with scale.x = -1) | 262 to 282 per person (80 skin, 22 to 44 hair, 158 clothes; p0 and p3 short hair, p1 ponytail, p2 long hair) | 26.6 KB |
Origin on the floor at the chair, facing -z. A person sits exactly on the chair. Tint: all people parts carry a neutral light vertex colour times baked occlusion (trousers and shoes are baked near black inside `_clothes`: whatever the tint, they stay dark and different from the top; smooth shaded). Use `material.color = white` and one per-instance colour per mesh (`InstancedMesh.setColorAt` or a `BatchedMesh` instance colour): skin tone on `_skin`, hair on `_hair`, outfit on `_clothes`. That is three draw calls per variant, or three in all if the four variants are packed into one `BatchedMesh` per part kind.

## The cut in the stands (portal.py, bowl.py, layout.py)
`layout.py` holds the numbers both scripts share (oval, rows, CUT, FACE, SIGN, tunnels), copied from `courtLayout.ts` and checked by `tests/scene/court-models.test.ts`. The cut is 4.8 m wide between concrete walls 0.2 thick (the seats end at their outer face, 2.6 m from the axis), from 3 m before the mouth to the face 4.3 m behind it. Rows 0 to 5 are missing in the cut all the way back (they would stand in the corridor), row 6 only in front of the face, row 7 runs on over the tunnel. The walls step up with the rows, 0.2 above each tread, with a handrail, and are built from the same ring crossings the bowl is clipped with, so the rows and the walls meet exactly. Nobody sits in the three lowest rows right behind a hoop's stand (`HOOP_SIGHT`).
