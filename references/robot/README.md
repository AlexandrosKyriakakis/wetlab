# Franka Research 3 · visual reference

The [side elevation](https://download.franka.de/documents/Datasheet%20Franka%20Research%203_R02212_1.2_EN.pdf#page=4) shows how the shoulder and elbow align in the horizontal pose. Compare it with the [Bielefeld side view](https://www.uni-bielefeld.de/__uuid/4b79af5b-b8c0-416f-a9d5-053b24455082/franka3c.jpg) and [oblique view](https://www.uni-bielefeld.de/__uuid/4b9b4e51-c0c9-4ae2-8cfc-760da0d6f58c/franka2c.jpg). The live model uses the earlier dark trim and lettering seen at Bielefeld. The manufacturer's more recent all-white product photographs show a different finish.

## Sources and scope

The [catalogue](index.json) contains the manufacturer’s drawing, product page, eight arm photos, ten surface meshes, two university photographs and four images from the [Franka Hand product page](https://franka.de/franka-hand). The links open the photos and drawings at their publishers. Their credits and source URLs are in the catalogue. The manufacturer’s page gives an 855 mm maximum reach at the flange. The span of the mesh in one pose measures something different.

The [visual meshes](https://github.com/frankarobotics/franka_description/tree/7aeeddc449edf8d62b594f9e36a81da53e7796f9/meshes) are the original files from Franka Robotics. The ten DAE files and both license files match the Git object IDs at the pinned revision. These visual surfaces do not contain a device interface. Position, material appearance, seam placement, finger opening and motion in the exhibit are illustrative. No particular real installation was surveyed.

## Local display files

| Asset | Triangles | Size | Intended use |
| --- | ---: | ---: | --- |
| [fr3-lite.glb](fr3-lite.glb) | 66,940 | 2.23 MB | In-room display |
| [fr3.glb](fr3.glb) | 240,411 | 6.24 MB | Close inspection |

The high-resolution model in its initial display pose spans about 753 × 813 × 259 mm across the image plane, vertically and in depth, including the hand. The base alone spans approximately 226 × 189 mm on the table and rises 140 mm. These figures come from mesh bounds. The measured exterior width of the base includes its projecting rear portion.

Both GLB files use metres, with Y up and X pointing along the outstretched arm. Both passed Khronos glTF Validator with zero errors and zero warnings. Their profiles were checked in Three.js using front, rear, oblique, base and hand views.

The [room renderer](../../src/scene/arm.js) adds a separate layer of detail to these surfaces for the walkthrough and room export. The recessed fasteners, casing seams, finger pads and slotted display plate follow the [Bielefeld photographs](https://www.uni-bielefeld.de/__uuid/4b79af5b-b8c0-416f-a9d5-053b24455082/franka3c.jpg). The [wrist close-up](https://franka.de/hs-fs/hubfs/_Frank%20Robotics0304%201_resized.jpg?width=999&name=_Frank%20Robotics0304%201_resized.jpg) informs the brushed-metal finish and small markings. The room preserves the red tab orientation of the source mesh, which differs from the university photographs. Plinth details, cable paths and print are approximations. The small identification label uses public product names and omits the individual unit's tracking data.

## Attribution and changes

The COLLADA model files are © 2024 Franka Robotics GmbH, licensed under Apache 2.0. Their source package carries a separate 2023 copyright notice. Preserve [LICENSE](LICENSE) and [NOTICE](NOTICE) with copies of the GLBs. Names and marks identify the reference hardware. No endorsement is implied.

The GLBs are local derivatives. The conversion script transforms the source surfaces into a static display pose, assigns approximate finishes, normalizes normals and removes degenerate geometry. The compact copy also reduces the triangle count with meshoptimizer. After installing the Wetlab Node dependencies in the project root, run the following from this folder to rebuild the display assets. Python 3 requires NumPy.

```sh
python3 convert.py
node simplify.mjs
```
