import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";

const fromMobile = createRequire(new URL("../apps/mobile/package.json", import.meta.url));
// Both encoders are already locked dependencies of the Expo CLI toolchain.
const { toQR } = fromMobile("toqr");
const { PNG } = fromMobile("pngjs");
const [address, output] = process.argv.slice(2);
if (!address || !output || !/^exp:\/\/[\d.]+:8086$/.test(address)) {
  throw new Error("Indiquer l’adresse Expo de la preview et le fichier de sortie PNG.");
}

const matrix = toQR(address);
const size = Math.sqrt(matrix.length);
const border = 4;
const scale = 10;
const width = (size + border * 2) * scale;
const png = new PNG({ width, height: width });
for (let row = 0; row < width; row++) {
  for (let column = 0; column < width; column++) {
    const x = Math.floor(column / scale) - border;
    const y = Math.floor(row / scale) - border;
    const black = x >= 0 && x < size && y >= 0 && y < size && matrix[y * size + x];
    const pixel = (row * width + column) * 4;
    png.data.fill(black ? 0 : 255, pixel, pixel + 3);
    png.data[pixel + 3] = 255;
  }
}
writeFileSync(output, PNG.sync.write(png));
