# void park

Static site at [voidpark.com](https://voidpark.com), built with [Eleventy](https://www.11ty.dev/) into `docs/`, which GitHub Pages serves. An Atom feed is published at `/feed.xml`.

### Setup

```sh
npm install
```

### Preview locally

```sh
npm run dev
```

Then open <http://localhost:8080>. The site rebuilds and the page reloads when you save.

### Adding media

Add an entry to `media.js`, in any order: the page groups entries by date, newest day first. The fields each `type` takes are documented on its renderer in `lib/render.js`.

- **Photos:** put the full-size file in `originals/` and set the entry's `src` to its file name. The build writes WebP copies in a few sizes to `docs/media/`. `originals/` is not committed, so keep your own backup of it.
- **Videos:** set `url` to the YouTube or Vimeo page link.
- **Galleries:** several photos and videos in one box that visitors swipe or click through. List them in `items`, in the order they show, each as `{ type: "photo", src, alt }` (file in `originals/`) or `{ type: "video", url }`. The box takes the first item's shape, kept within `GALLERY_RATIO_LIMITS` in `lib/site.js`; a video counts as `VIDEO_RATIO`. On a short window it gets no taller than `GALLERY_MAX_WINDOW_SHARE` of the window.
- **Files:** put downloads in `files/` (copied to the site as-is), or link to a GitHub release.

### Publishing

```sh
npm run build
```

Commit the source changes and `docs/` together, then push. GitHub Pages serves the `/docs` folder of `main` (Settings → Pages → Deploy from a branch).

Removing a photo leaves its old copies in `docs/media/`. To clear them out, delete `docs/` and build again; every photo is shrunk again from `originals/`.

### Layout

- `media.js`: every entry on the site
- `src/`: page, feed and stylesheet templates
- `lib/`: build code (grouping by day, video embeds, HTML for each media type)
- `eleventy.config.js`: build settings
