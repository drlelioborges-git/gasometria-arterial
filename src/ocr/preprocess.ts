/** Grayscale and contrast stretch. Runs only in the browser, on a copy of the photo. */
export async function contrastImage(file: Blob): Promise<HTMLCanvasElement> {
  const bitmap = await createImageBitmap(file);
  const minWidth = 1200;
  const maxWidth = 1800;
  let scale = 1;
  if (bitmap.width < minWidth) scale = minWidth / bitmap.width;
  if (bitmap.width * scale > maxWidth) scale = maxWidth / bitmap.width;
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    bitmap.close();
    return canvas;
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const image = context.getImageData(0, 0, width, height);
  const pixels = image.data;
  const gray = new Uint8Array(width * height);
  const histogram = new Uint32Array(256);
  for (let index = 0, pixel = 0; index < pixels.length; index += 4, pixel += 1) {
    const value = Math.round(pixels[index] * 0.299 + pixels[index + 1] * 0.587 + pixels[index + 2] * 0.114);
    gray[pixel] = value;
    histogram[value] += 1;
  }
  const total = gray.length;
  let low = 0;
  let seen = 0;
  for (let shade = 0; shade < 256; shade += 1) {
    seen += histogram[shade];
    if (seen >= total * 0.02) {
      low = shade;
      break;
    }
  }
  let high = 255;
  seen = 0;
  for (let shade = 255; shade >= 0; shade -= 1) {
    seen += histogram[shade];
    if (seen >= total * 0.02) {
      high = shade;
      break;
    }
  }
  if (high <= low) high = Math.min(255, low + 1);
  const span = high - low;
  for (let index = 0, pixel = 0; index < pixels.length; index += 4, pixel += 1) {
    let value = ((gray[pixel] - low) * 255) / span;
    if (value < 0) value = 0;
    if (value > 255) value = 255;
    const stretched = value < 170 ? value * 0.9 : value;
    const out = Math.max(0, Math.min(255, Math.round(stretched)));
    pixels[index] = out;
    pixels[index + 1] = out;
    pixels[index + 2] = out;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}
