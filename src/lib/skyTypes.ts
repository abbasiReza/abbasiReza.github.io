/** Types for content/demo/clip-sky.json, shared by the server validator and the client island. */

export type Vec3 = [number, number, number];

export interface SkyCredit {
  author: string;
  /** The photo's page (e.g. on Unsplash); optional for the site owner's own photos. */
  url?: string;
}

export interface SkyPair {
  id: string;
  caption: string;
  /** Path under public/, e.g. /sky/1003.webp. */
  photo: string;
  credit: SkyCredit;
  /** Where CLIP puts the photo and its caption, on the unit sphere. */
  image: Vec3;
  text: Vec3;
}

export interface ClipSkyData {
  model: string;
  pretrained: string;
  created: string;
  env: Record<string, string>;
  /** One line on how the coordinates were computed. */
  method: string;
  pairs: SkyPair[];
  /** Markdown for the "What am I looking at?" note, written by hand. */
  note: string;
}
