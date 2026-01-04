export interface FontVariant {
  name: string;
  file: string;
  format: string;
}

export type FontCategory =
  | "serif"
  | "sans-serif"
  | "monospace"
  | "display"
  | "handwriting"
  | "other";

export interface Font {
  family: string;
  variants: FontVariant[];
  category: FontCategory;
}
