# Pipwood

3D dice on a wooden table, for any game. Free, no ads, works offline.

**Play:** https://pipwood.pages.dev

![Six dice on a wooden table](src/static/share.jpg)

- Roll 1 to 6 dice. They tumble, bounce and knock into each other.
- Hold a die to freeze it while the rest are rolled.
- Cover the roll with a dice cup, hold to peek, swipe to uncover.
- See each number, the total and the last ten rolls.
- Share it from the phone's own menu, or show a QR code to people at the table.
- In Spanish (Argentina and Spain), Catalan, Galician, Basque, English, Portuguese (Portugal and Brazil), French, Italian and German.

## How it works

No dependencies. One WebGL fragment shader draws the table, the dice and the cup. Each number is drawn with `crypto.getRandomValues` before the roll starts, and the animation is planned to land on it. The knocks are synthesized on the device, with no audio files.

Settings and history stay in the browser. There are no accounts, cookies or analytics. Nothing is loaded from other sites.

## Run it

You need Node 18 or later.

```sh
node build.mjs
```

This writes the site to `dist/`. Serve that folder with any static server.

| File | What it holds |
| --- | --- |
| `src/app.js` | Shader, movement, sound and gestures |
| `src/i18n.json`, `src/flags.json` | Every text and flag, by language |
| `src/index.html`, `src/style.css` | Page and styles |
| `src/sw.js` | Offline support |
| `build.mjs` | Builds one page per language |

To add a language, copy a block in `src/i18n.json`, translate it and draw its flag in `src/flags.json`.

## License

[MIT](LICENSE). The lettering, `src/static/slab.woff`, is a subset of [Alfa Slab One](https://github.com/google/fonts/tree/main/ofl/alfaslabone) under the [SIL Open Font License](src/static/slab-license.txt).
