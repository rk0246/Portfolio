// Makes the 480px and 960px WebP copies of the photos in static/about that
// HighlightItem's srcset asks for. Run `npm run about-images` after adding one.
import { readdir } from "node:fs/promises";
import sharp from "sharp";

const dir = "static/about";
for (const file of await readdir(dir)) {
  // Posters are video stills, loaded as they are.
  if (!/\.(jpe?g|png)$/i.test(file) || file.includes("-poster")) continue;
  for (const width of [480, 960]) {
    await sharp(`${dir}/${file}`)
      .rotate() // bake in the EXIF orientation
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 78 })
      .toFile(`${dir}/${file.replace(/\.\w+$/, `-${width}.webp`)}`);
  }
}
