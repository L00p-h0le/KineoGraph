# KineoGraph

A site that shows React components. Drop a component's files into a folder and it gets a card, a live page with settings and code, and a sheet in the book on the home page.

You need Node 24. Recording previews also needs Chrome and [ffmpeg](https://ffmpeg.org/download.html).

```
npm install
npm run dev        the site, at http://localhost:3000
npm run record     records previews of new and changed components
npm run build      checks everything and builds the site for publishing
npm test           tests for the scripts
npm run test:browser   tests in a real browser
```

## Add a component

1. Put its files in one of the six folders in `components/`: `animations`, `text-animations`, `micro-interactions`, `backgrounds`, `components` or `hairline`. Shaders go in `backgrounds`, line drawings in `hairline`, and ready-made parts of a page, such as forms and card stacks, in `components`.
   - A folder is one component: `backgrounds/spectrum-ring/SpectrumRing.tsx` and the files it uses.
   - A loose `.tsx` file is one too, together with the loose files it imports.
2. With `npm run dev` running, it appears straight away. If something is missing, its card says what and in which file.
3. Before publishing, run `npm run record`, then commit the component together with `data/` and `public/previews/`.

Everything a component uses must be in its own folder or be an npm package. Install its packages here with `npm install`.

Everything in `components/` is published for free, with its code. Keep anything you do not want to share somewhere else.

## meta.ts

Names, props, settings and defaults are read from the code. Add a `meta.ts` in the component's folder only to change something. For a loose file, name it `Name.meta.ts`. Everything in it is optional.

```ts
import type { Meta } from "@/lib/types"

export default {
  name: "Spectrum Ring",
  description: "One sentence under the name.",
  props: { text: "Hello" },          // values to show it with; needed for required props
  controls: {
    "settings.width": { label: "Thickness", min: 50, max: 150, step: 1, unit: "%", default: 100 },
    paused: false,                   // hides a setting
  },
  background: "#0d0d0e",             // behind a component that has none of its own
  height: "24rem",                   // for components that fill their container
  needs: ["Tailwind CSS 4"],         // requirements the imports do not show
} satisfies Meta
```

## Previews

While recording, the pointer crosses the component and clicks its centre. If that does not show it well, put your own `preview.mp4` in its folder, or `Name.preview.mp4` beside a loose file, and run `npm run record` again.

## Before publishing

- `site.config.ts`: the site's address, and its name and texts.
- `LICENSE.md`: read it, then replace "Your name here" in both places. The draft note on `/license` disappears when you do.
- `app/(site)/opengraph-image.png`: the picture shown when the home page is shared.
- `npm run build` stops and says why if a component has a problem or no up-to-date preview.
