"""Shared helpers for the court models (Blender 5.3, headless).

Everything is modelled in glTF axes: metres, +y up, the model faces -z, origin on the floor unless a model says
otherwise. Blender's own axes are only used at the very end, when the parts are turned into objects.

Look: one vertex-colour material per model, with ambient occlusion baked into the colours by ray casting
(no textures, so nothing to compress except the geometry). Direct light stays live in the scene.
"""
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

LAYER = "Col"
SHARP_FLAT = math.radians(35)
SHARP_BEVEL = math.radians(50)


def out_dir():
    argv = sys.argv
    return argv[argv.index("--") + 1] if "--" in argv else os.getcwd()


def lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgb(hexstr, mul=1.0):
    """'#rrggbb' (sRGB) to a linear RGBA tuple."""
    h = hexstr.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return (lin(r) * mul, lin(g) * mul, lin(b) * mul, 1.0)


def mat_t(c=(0, 0, 0), r=(0, 0, 0), s=(1, 1, 1)):
    """Translate, rotate (degrees, XYZ), scale."""
    rot = Matrix.Rotation(math.radians(r[2]), 4, "Z") @ Matrix.Rotation(math.radians(r[1]), 4, "Y") @ Matrix.Rotation(math.radians(r[0]), 4, "X")
    sc = Matrix.Diagonal((s[0], s[1], s[2], 1.0))
    return Matrix.Translation(Vector(c)) @ rot @ sc


def dir_rot(d):
    """Rotation taking +z to the direction d."""
    return Vector((0, 0, 1)).rotation_difference(Vector(d).normalized()).to_matrix().to_4x4()


class Part:
    """One output mesh: a single draw call, built in a bmesh, in glTF axes."""

    def __init__(self, model, name, material, occluder=True, uv=False, colored=True, keep_winding=False):
        self.model, self.name, self.material, self.occluder = model, name, material, occluder
        self.keep_winding = keep_winding  # open shells (screens): do not let Blender re-guess which side is out
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.float_color.new(LAYER) if colored else None
        self.uv = self.bm.loops.layers.uv.new("UVMap") if uv else None
        self.kind = self.bm.faces.layers.int.new("kind")  # 1 = bevel surface
        self.smooth_all = False
        self.export = True  # False: only occludes (ambient occlusion), is not written
        self.default_segs = 2  # a part may cap its bevels at 1 segment to save triangles

    def _paint(self, faces, color, kind=0):
        for f in faces:
            f[self.kind] = kind
            f.smooth = True
            if self.col is None:
                continue
            for lp in f.loops:
                lp[self.col] = color

    def _new_faces(self, before):
        return [f for f in self.bm.faces if f not in before]

    def _bevel(self, verts, offset, segs):
        if offset <= 0:
            return set()
        vs = set(verts)
        edges = []
        for v in verts:
            for e in v.link_edges:
                o = e.other_vert(v)
                if o in vs and e not in edges and len(e.link_faces) == 2:
                    if e.link_faces[0].normal.dot(e.link_faces[1].normal) < 0.7:
                        edges.append(e)
        if not edges:
            return set()
        res = bmesh.ops.bevel(self.bm, geom=edges, offset=offset, offset_type="OFFSET", segments=segs, profile=0.5, affect="EDGES", clamp_overlap=True)
        return set(res["faces"])

    def _finish(self, before, bev, color):
        new = self._new_faces(before)
        self._paint(new, color)
        for f in bev:
            f[self.kind] = 1
        return new

    # -- primitives (glTF coordinates) -------------------------------------------------------------
    def box(self, c, s, color, bevel=0.01, segs=None, r=(0, 0, 0)):
        segs = self.default_segs if segs is None else min(segs, self.default_segs)
        before = set(self.bm.faces)
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mat_t(c, r, s))
        bev = self._bevel(res["verts"], min(bevel, min(s) * 0.45), segs)
        return self._finish(before, bev, color)

    def beam(self, p0, p1, w, h, color, bevel=0.008, segs=1, roll=0):
        """Box from p0 to p1 with a w x h cross-section."""
        a, b = Vector(p0), Vector(p1)
        d = b - a
        m = Matrix.Translation((a + b) / 2) @ dir_rot(d) @ Matrix.Rotation(math.radians(roll), 4, "Z") @ Matrix.Diagonal((w, h, d.length, 1))
        before = set(self.bm.faces)
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=m)
        bev = self._bevel(res["verts"], min(bevel, min(w, h) * 0.45), segs)
        return self._finish(before, bev, color)

    def cyl(self, c, r, h, color, axis="y", segs=16, r2=None, bevel=0.0, bsegs=1, caps=True, tilt=None):
        """Cylinder or cone along axis 'x', 'y' or 'z', or along the direction `tilt`."""
        rot = {"z": Matrix.Identity(4), "y": Matrix.Rotation(math.radians(-90), 4, "X"), "x": Matrix.Rotation(math.radians(90), 4, "Y")}[axis]
        if tilt is not None:
            rot = dir_rot(tilt)
        m = Matrix.Translation(Vector(c)) @ rot
        before = set(self.bm.faces)
        res = bmesh.ops.create_cone(self.bm, cap_ends=caps, cap_tris=False, segments=segs, radius1=r, radius2=r if r2 is None else r2, depth=h, matrix=m, calc_uvs=False)
        bev = self._bevel(res["verts"], bevel, bsegs)
        return self._finish(before, bev, color)

    def sphere(self, c, r, color, segs=16, rings=10, s=(1, 1, 1)):
        before = set(self.bm.faces)
        bmesh.ops.create_uvsphere(self.bm, u_segments=segs, v_segments=rings, radius=r, matrix=mat_t(c, (0, 0, 0), s), calc_uvs=False)
        return self._finish(before, set(), color)

    def torus(self, c, R, r, color, axis="y", u=24, v=8):
        """Ring of major radius R, minor radius r, around the given axis."""
        rot = {"y": Matrix.Identity(4), "x": Matrix.Rotation(math.radians(90), 4, "Z"), "z": Matrix.Rotation(math.radians(90), 4, "X")}[axis]
        m = Matrix.Translation(Vector(c)) @ rot
        vs = []
        for i in range(u):
            a = 2 * math.pi * i / u
            for j in range(v):
                b = 2 * math.pi * j / v
                vs.append(self.bm.verts.new(m @ Vector(((R + r * math.cos(b)) * math.cos(a), r * math.sin(b), (R + r * math.cos(b)) * math.sin(a)))))
        faces = []
        for i in range(u):
            for j in range(v):
                a, b = i * v + j, ((i + 1) % u) * v + j
                c2, d = ((i + 1) % u) * v + (j + 1) % v, i * v + (j + 1) % v
                faces.append(self.bm.faces.new((vs[a], vs[d], vs[c2], vs[b])))
        self._paint(faces, color)
        return faces

    def poly(self, pts, color, uvs=None, smooth=False):
        """One polygon from points (counter-clockwise seen from the front)."""
        vs = [self.bm.verts.new(Vector(p)) for p in pts]
        f = self.bm.faces.new(vs)
        self._paint([f], color)
        f.smooth = smooth
        if uvs and self.uv:
            for lp, uv in zip(f.loops, uvs):
                lp[self.uv].uv = uv
        return f

    def prism(self, profile, x0, x1, color):
        """A solid from a polygon given as (z, y) points, extruded from x0 to x1. Flat shaded, one piece (no seams between steps)."""
        a = [self.bm.verts.new(Vector((x0, y, z))) for z, y in profile]
        b = [self.bm.verts.new(Vector((x1, y, z))) for z, y in profile]
        n = len(profile)
        faces = [self.bm.faces.new(a), self.bm.faces.new(list(reversed(b)))]
        for i in range(n):
            j = (i + 1) % n
            faces.append(self.bm.faces.new((a[i], a[j], b[j], b[i])))
        self._paint(faces, color)
        for f in faces:
            f.smooth = False
        bmesh.ops.recalc_face_normals(self.bm, faces=faces)
        return faces

    def mesh(self, verts, faces, color, smooth=True):
        """Raw triangles or quads. `color` may be a function of the face centre returning RGBA."""
        vs = [self.bm.verts.new(Vector(p)) for p in verts]
        out = []
        for idx in faces:
            f = self.bm.faces.new([vs[i] for i in idx])
            col = color(sum((Vector(verts[i]) for i in idx), Vector()) / len(idx)) if callable(color) else color
            self._paint([f], col)
            f.smooth = smooth
            out.append(f)
        return out


class Model:
    def __init__(self, name, floor=True):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.name, self.floor = name, floor
        self.parts = []
        self.mats = {}

    def material(self, key, rough=0.6, metal=0.0, emit=None, emit_strength=1.0, alpha=None, color=None, vc=True, double=False):
        m = bpy.data.materials.new(key)
        m.use_nodes = True
        nt = m.node_tree
        bsdf = nt.nodes["Principled BSDF"]
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        if vc:
            n = nt.nodes.new("ShaderNodeVertexColor")
            n.layer_name = LAYER
            nt.links.new(n.outputs["Color"], bsdf.inputs["Base Color"])
        else:
            bsdf.inputs["Base Color"].default_value = color or (0.05, 0.05, 0.05, 1)
        if emit:
            bsdf.inputs["Emission Color"].default_value = emit
            bsdf.inputs["Emission Strength"].default_value = emit_strength
        if alpha is not None:
            bsdf.inputs["Alpha"].default_value = alpha
        m.use_backface_culling = not double
        self.mats[key] = m
        return m

    def part(self, name, material, occluder=True, uv=False, colored=True, keep_winding=False):
        p = Part(self, name, material, occluder, uv, colored, keep_winding)
        self.parts.append(p)
        return p

    def bake_ao(self, dist=0.9, rays=32, floor_val=0.3, strength=1.0, skip=()):
        """Per-corner ambient occlusion, multiplied into the vertex colours."""
        verts, tris = [], []
        for p in self.parts:
            if not p.keep_winding:
                bmesh.ops.recalc_face_normals(p.bm, faces=p.bm.faces)
            p.bm.normal_update()
        for p in self.parts:
            if not p.occluder:
                continue
            base = len(verts)
            p.bm.verts.index_update()
            verts += [tuple(v.co) for v in p.bm.verts]
            for t in p.bm.calc_loop_triangles():
                tris.append(tuple(base + lp.vert.index for lp in t))
        if self.floor:
            k = len(verts)
            verts += [(-50, 0, -50), (50, 0, -50), (50, 0, 50), (-50, 0, 50)]
            tris += [(k, k + 3, k + 2), (k, k + 2, k + 1)]
        bvh = BVHTree.FromPolygons(verts, tris)
        samples = []
        n = rays
        for i in range(n):
            ct = max(math.sqrt(1 - (i + 0.5) / n), 0.26)  # cosine weighted, kept 15 degrees off the surface
            st = math.sqrt(1 - ct * ct)
            ph = i * 2.399963
            samples.append(Vector((st * math.cos(ph), st * math.sin(ph), ct)))
        for p in self.parts:
            if p.name in skip or p.col is None:
                continue
            bm = p.bm
            bm.verts.index_update()
            cache = {}
            for f in bm.faces:
                for lp in f.loops:
                    v = lp.vert
                    lim = SHARP_BEVEL if f[p.kind] == 1 else SHARP_FLAT
                    if p.smooth_all:
                        lim = math.pi
                    nsum = Vector()
                    for g in v.link_faces:
                        if g[p.kind] == f[p.kind] and g.normal.dot(f.normal) > math.cos(lim):
                            nsum += g.normal
                    nrm = nsum.normalized() if nsum.length > 0 else f.normal.copy()
                    key = (v.index, round(nrm.x, 2), round(nrm.y, 2), round(nrm.z, 2))
                    if key not in cache:
                        o = v.co + nrm * 0.006
                        tq = nrm.to_track_quat("Z", "Y")
                        acc = 0.0
                        for s in samples:
                            hit = bvh.ray_cast(o, tq @ s, dist)
                            if hit[0] is not None:
                                acc += 1.0 - hit[3] / dist
                        ao = 1.0 - strength * acc / n
                        cache[key] = floor_val + (1.0 - floor_val) * max(0.0, ao)
                    k = cache[key]
                    c = lp[p.col]
                    lp[p.col] = (c[0] * k, c[1] * k, c[2] * k, c[3])

    def build(self):
        to_blender = Matrix.Rotation(math.pi / 2, 4, "X")  # (x, y, z) -> (x, -z, y)
        objs, stats = [], []
        for p in self.parts:
            bm = p.bm
            if not p.export:
                bm.free()
                continue
            if not p.keep_winding:
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            bm.normal_update()
            for e in bm.edges:
                if len(e.link_faces) != 2:
                    e.smooth = True
                    continue
                a, b = e.link_faces
                if p.smooth_all:
                    e.smooth = True
                elif a[p.kind] != b[p.kind]:
                    e.smooth = False
                else:
                    e.smooth = a.normal.angle(b.normal) < (SHARP_BEVEL if a[p.kind] == 1 else SHARP_FLAT)
            bmesh.ops.transform(bm, matrix=to_blender, verts=bm.verts)
            if not p.keep_winding:
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            stats.append((p.name, len(bm.calc_loop_triangles())))
            me = bpy.data.meshes.new(p.name)
            bm.to_mesh(me)
            bm.free()
            me.materials.append(self.mats[p.material])
            if p.col is not None:
                me.color_attributes.active_color = me.color_attributes[LAYER]
                me.color_attributes.render_color_index = me.color_attributes.active_color_index
            ob = bpy.data.objects.new(p.name, me)
            bpy.context.scene.collection.objects.link(ob)
            objs.append(ob)
        self.stats = stats
        return objs

    def export(self, folder):
        objs = self.build()
        os.makedirs(folder, exist_ok=True)
        path = os.path.join(folder, self.name + ".glb")
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.ops.export_scene.gltf(
            filepath=path, export_format="GLB", use_selection=True, export_yup=True, export_apply=True,
            export_materials="EXPORT", export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_cameras=False,
            export_lights=False, export_extras=False, export_image_format="NONE",
        )
        tri = sum(t for _, t in self.stats)
        print(f"EXPORT {self.name}: {tri} triangles, parts {self.stats}, {os.path.getsize(path)} bytes -> {path}")
        return path


def finish(model, folder=None):
    return model.export(folder or out_dir())  # one file per Model; a script may build several in turn
