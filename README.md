# Mondrian Project

Piet Mondrian's "Composition No. III, with Red, Blue, Yellow and Black" from 1929 paints itself in thick oil, and then you can take hold of it. The black lines give way like rubber bands, and every area takes a new colour with a click.

Open it: https://krrish41.github.io/Mondrian-Project/

![A black line of the painting is pulled to the right, next to the title "Pull the lines."](.github/screenshot.jpg)

- Pull a line with the mouse or a finger, or choose it with Tab and move it with the arrow keys.
- Click an area to paint it over with the next colour.
- "New composition" makes up another picture after the same rules: mostly white, and each strong colour at most once.
- "Back to 1929" brings the original back.

The original was sold at Christie's in New York in May 2015 for [50.6 million dollars](https://news.artnet.com/market/record-50-6-million-mondrian-leads-christiee280s-impressionist-modern-sale-298680).

## Run it

```bash
git clone https://github.com/Krrish41/Mondrian-Project.git
cd Mondrian-Project
python -m http.server 8000
```

Then open http://localhost:8000. It is plain HTML, CSS and JavaScript, nothing has to be installed. Opening `index.html` directly doesn't work, because browsers load modules only from a server.

`npm test` checks the composition with Node.js 22 or later.

## How it works

- `src/composition.js` knows the picture as numbers: six lines, the nine areas between them, how far each line may go, and how a pulled line swings back. It draws nothing, so it can be tested without a browser.
- `src/shaders.js` works out linen, brush strokes and light for every pixel. No picture file is used. The light follows the mouse, so the ridges of the paint throw it back differently.
- `src/picture.js` hands the numbers to the graphics card with WebGL 2, without a library.
- `src/main.js` connects the two with the page. It draws only while something moves.

Without a graphics card the areas and lines are plain CSS, and everything can still be pulled and repainted. If the system asks for less motion, the finished painting is there at once.

Colours and proportions were matched by eye, and the brush strokes are invented. This is not a scan of the painting.

## Credits

The font is [Jost](https://fonts.google.com/specimen/Jost) under the SIL Open Font License. The license text is in `assets/fonts/`.

## License

My code is under the [MIT License](LICENSE).
