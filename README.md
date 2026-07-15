# Origamoo

Origamoo is a static Next.js website for learning and exploring origami in an interactive 3D space. It is inspired by the supplied Digital Origami Studio references and rebuilt as an original, responsive experience.

## Included

- Editorial landing page with a live 3D crane
- Free-fold studio with crease axis, direction, and angle controls
- Guided 3D model viewer with paper colors and shape presets
- Searchable and filterable lesson library
- Six-step interactive crane lesson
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
