# Origamoo

Origamoo is a static Next.js website for learning and exploring origami in an interactive 3D space. It is inspired by the supplied Digital Origami Studio references and rebuilt as an original, responsive experience.

## Included

- Editorial landing page with a live 3D crane
- Free-fold studio with crease axis, direction, and angle controls
- Precision mesh editor with click-anywhere local subdivision
- Custom two-point crease lines with side-based region folding
- Per-face hinge folds using selectable triangle edges
- Removable paper facets with undo and redo restoration
- Click-to-place localized X/Z bends in all three modes, with center/corner shortcuts and adjustable spread and depth
- One- or two-vertex X/Y/Z editing with shared-edge-safe movement and mesh undo/redo
- First-use and new-build paper sizing with common formats, custom dimensions, orientation swap, aspect scaling, and local persistence
- Guided 3D viewer with twelve shape presets and paper colors
- Searchable gallery with twelve complete step-by-step lesson routes
- Dedicated guides for crane, butterfly, lotus, fox, dragon, boat, rabbit, elephant, frog, star, heart, and penguin
- Client-side project download as JSON
- Fully static export with no API routes, authentication, or database

## Local development

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Production static export

```bash
npm run build
npm start
```

`npm run build` writes the deployable website to `out/`. The folder can be hosted by any static file server.

## Quality checks

```bash
npm run lint
npm run build
```
