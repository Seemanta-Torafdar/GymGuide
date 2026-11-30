# GymGuide 3D Anatomy Assets (`public/models/`)

This directory is reserved for GLB/GLTF 3D human anatomy mesh assets (e.g. `public/models/human-anatomy.glb`) loaded via Three.js / React Three Fiber (`@react-three/fiber` and `@react-three/drei`).

## Current Visual & Interactive Fallback
- No raw `.glb` / `.gltf` 3D mesh file was present in the original repository.
- To ensure **zero breaking changes**, GymGuide retains its existing high-precision 3D anatomical character cutouts (`/images/character/character-front-cutout.png?v=9`, `character-back-cutout.png?v=9`, `character-side-cutout.png?v=9`, `character-side-left-cutout.png?v=9`) paired with exact SVG Bezier sub-muscle hit-testing (`InteractiveMuscleMap.jsx`, `MiniMuscleDiagram.jsx`) and the real-time articulated 2.5D biomechanical rig (`AnatomicalPerformerCanvas.jsx`, `gymGuide2DRig.js`).
- **Required Asset Specification for Full 3D GLB Mesh Upgrade**:
  - File path: `frontend/public/models/gymguide-male-anatomy.glb`
  - Format: Draco-compressed glTF 2.0 binary (`.glb`)
  - Named sub-meshes matching `SUB_MUSCLE_CATALOG` / `MUSCLES` slugs (`chest`, `front-deltoids`, `side-deltoids`, `rear-deltoids`, `latissimus-dorsi`, `trapezius`, `lower-back`, `biceps`, `triceps`, `forearms`, `rectus-abdominis`, `obliques`, `glutes`, `quadriceps`, `hamstrings`, `calves`) for raycast selection and `#18C978` primary / `#76CBB3` secondary material emissive highlighting.
