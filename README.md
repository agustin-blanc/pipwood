# Pipwood

3D dice on a wooden table, for any game. Free, no ads, works offline.

**Play:** https://pipwood.pages.dev

![Six dice on a wooden table](src/static/share.jpg)

- Roll 1 to 6 dice. They tumble, bounce and knock into each other.
- Hold a die to freeze it while the rest are rolled.
- Cover the roll with a dice cup, hold to peek, swipe to uncover.
- See each number, the total and the last ten rolls.
- Keep score for up to six players: free scoring, or a sheet for Generala, Ten Thousand, Liar's Dice, Pig, Ship, Captain and Crew, or High Roll. Picking a game sets up its dice and shows how it is usually played.
- Share it from the phone's own menu, or show a QR code to people at the table.
- In Spanish (Argentina and Spain), Catalan, Galician, Basque, English, Portuguese (Portugal and Brazil), French, Italian and German.

## How it works

No dependencies. One WebGL fragment shader draws the table, the dice and the cup. Each number is drawn with `crypto.getRandomValues` before the roll starts, and the animation is planned to land on it. The knocks are synthesized on the device, with no audio files.

The first visit stores every file on the device. From then on the app opens from that copy, with or without a connection. Each time it is opened it looks for a new version in the background. The new version applies on the spot if nothing has been touched yet, or else the next time. On iPhone and iPad the installed app keeps its own copy, apart from Safari, so it needs one online launch from its icon.

The score sheet only keeps points: it does not track turns or rolls, so every house can play its own way.

The table, settings, history and scores stay in the browser. There are no accounts, cookies or analytics. Nothing is loaded from other sites.

## Run it

You need Node 18 or later.

```sh
node build.mjs
```

This writes the site to `dist/`. Serve that folder with any static server.

| File | What it holds |
| --- | --- |
| `src/app.js` | Shader, movement, sound, gestures and score sheet |
| `src/i18n.json`, `src/flags.json` | Every text, game rule and flag, by language |
| `src/index.html`, `src/style.css` | Page and styles |
| `src/sw.js` | Offline support. To reuse it elsewhere, set the cache name and the file list |
| `src/start.js` | Opens the right language |
| `build.mjs` | Builds one page per language |

To add a language, copy a block in `src/i18n.json`, translate it and draw its flag in `src/flags.json`.

## License

[MIT](LICENSE). The lettering, `src/static/slab.woff`, is a subset of [Alfa Slab One](https://github.com/google/fonts/tree/main/ofl/alfaslabone) under the [SIL Open Font License](src/static/slab-license.txt).
