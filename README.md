# julianp-cs.dev

Personal site of **Julian P.** — computer vision & robotics researcher, founder of Auriel Systems.

Built with [Astro](https://astro.build) (static output), [Three.js](https://threejs.org) with hand-written GLSL, and [Lenis](https://lenis.darkroom.engineering). Deployed on Vercel.

## Highlights

- **Cinematic intro** — a ray-marched Schwarzschild black hole (null geodesics, lensed accretion disk with relativistic beaming) that you fall into, reality shattering into a Voronoi tear, a procedural wormhole, and floating objects that settle into an isometric bedroom diorama. All 3D objects are modeled in code except two public-domain museum scans. See `src/scenes/hero/`.
- **Adaptive quality** — GPU tiering, reduced-resolution ray-march target, frame-time-based downgrade, render pausing off-screen, and a static fallback for `prefers-reduced-motion` / no WebGL.
- **Pages** — capabilities (Florida sunset + launch), projects (neon cloudscape with David), Auriel Systems, Fxcheux virtual photography, about (night sky), contact.

## Develop

```bash
npm install
npm run dev        # http://localhost:4321
npm run build      # astro build + privacy check
npm run preview
```

Requires Node 22+.

## Content

| What | Where |
| --- | --- |
| CV, research, publications, skills | `src/data/cv.ts` |
| Projects | `src/data/projects.ts` + `src/assets/projects/` |
| **Auriel Systems updates** | add a Markdown file to `src/content/auriel-updates/` (see the README in that folder) |
| Art gallery | drop images in `src/assets/art/portrait/` or `src/assets/art/landscape/` |
| Site links / nav | `src/data/site.ts` |

## Contact form

The form posts to [Web3Forms](https://web3forms.com). Create a free access key and set `PUBLIC_WEB3FORMS_KEY` in Vercel → Project → Settings → Environment Variables (see `.env.example`). Without a key the form shows a polite notice and links to LinkedIn.

## Privacy guard

`scripts/privacy-check.mjs` runs after every build and fails it if the owner's surname appears anywhere in `src/`, `public/`, or `dist/` (paths or contents), or if any built JPEG carries GPS EXIF data.

## Credits

3D model credits are in `public/models/CREDITS.md` and on `/colophon`. Typefaces are licensed under the SIL Open Font License.
