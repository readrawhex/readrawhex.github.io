# void park

Static site served by GitHub Pages at [voidpark.com](https://voidpark.com). The site entry point is `index.html`.

### Preview locally

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` directly from disk won't work, because browsers block module imports from `file://`.

### Adding media

Add an entry to `media.js`, in any order: the page groups entries by date, newest day first. Put photos (and any files you host yourself) in `media/`, or link out to a GitHub release. The fields each `type` takes are documented on its renderer in `js/renderers.js`.
