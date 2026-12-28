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
| portal | tunnel-local: mouth plane z 0, corridor to z -8, frame and label face +z | portal_body (vc), light_strips (glow, white), label_face (material `label`, UV 0..1) |
| bowl_half | world: centre spot; right half (x >= 0), mirror with scale.x = -1 | bowl_terrace, bowl_seats (vc) |
| jersey | centre of the jersey; front -z | jersey (vc, tint with material.color) |
| scorer_table, announcer_table | floor, table centre; lit front faces -z, chairs at +z | table_body (vc), table_glow (glow) |
| bench | floor, centre of the chairs; ball rack at +x 3.1 | bench_body (vc) |
Materials are named `vc` (vertex colour x baked occlusion, roughness about 0.6), `glow` (emissive, set `emissive` per use), `glass`, `screen`, `label`. All `vc` parts can be merged into one mesh after their transforms are applied.
