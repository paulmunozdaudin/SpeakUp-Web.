import { existsSync } from "node:fs";
import { join } from "node:path";

/** What the guide of the first questions does in each picture. */
export const GESTURES = ["hello", "point", "thumb", "cheer"] as const;
export type Gesture = (typeof GESTURES)[number];
export type GuidePictures = Partial<Record<Gesture, string>>;

/** The pictures of the guide there are: public/guide/hello.webp (or .png),
 *  point, thumb and cheer. Looked up when the site is built, so adding the
 *  files is enough; a gesture without one shows the mark of Eloq. */
export function guidePictures(): GuidePictures {
  const found: GuidePictures = {};
  for (const gesture of GESTURES) {
    const file = ["webp", "png"].map((type) => `${gesture}.${type}`).find((name) => existsSync(join(process.cwd(), "public", "guide", name)));
    if (file) found[gesture] = `/guide/${file}`;
  }
  return found;
}
