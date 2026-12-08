# morb1d

A bilingual digital identity site with a procedural Three.js sculpture, a simulated Linux terminal and a custom vinyl player. The site uses Vite, vanilla JavaScript and static assets.

## Local development

Use Node.js 24 and npm. Run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. To build and serve the production output locally, run:

```sh
npm run build
npm run preview
```

## Edit content

| File | Content |
| --- | --- |
| [src/config/site.js](src/config/site.js) | Site name, personality type, EN/RU personal statement, optional Latin quotation, EN/RU closing line, Discord, email, TikTok and SoundCloud destinations. Unset destinations appear disabled. SoundCloud fills both the Connections entry and the separate link to your music. |
| [src/config/translations.js](src/config/translations.js) | English and Russian copy and interface labels. |
| [src/config/tracks.js](src/config/tracks.js) | Curated playlist of other artists. Each entry takes `{ id, title, artist, cover, audio }`. Start with a unique ID and add cover and audio paths after obtaining permission to publish the files. |
| [public/art](public/art) | Local artwork, including the static fallback rendered from the Three.js sculpture. |

Put authorized track files and artwork under `public/media/`, then use paths such as `media/cover.webp` and `media/track.ogg`. Paths resolve relative to the deployed site. The playlist starts empty. With multiple tracks, a rightward drag or swipe selects the next track and a leftward gesture selects the previous one. Focus the player and use the arrow keys for the same controls.

## GitHub Pages

1. Push the project to the repository's `main` branch.
2. In **Settings → Pages → Build and deployment**, choose **GitHub Actions** as the source.
3. Run **Deploy site to GitHub Pages** from the **Actions** tab if the first push ran before Pages was enabled. The workflow builds with `npm ci` and deploys `dist/`.
4. Open the published URL shown by the successful deploy job.

Vite uses a relative base. Hash links open individual screens and preserve browser history. A single build can serve from the domain root or a repository subpath.

Inter is bundled under the [SIL Open Font License](src/fonts/OFL-Inter.txt).
