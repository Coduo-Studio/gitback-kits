export const ACCEPTED_IMAGE_TYPES = ["image/png", "image/jpeg"];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export const IMAGE_REFUSED_LINE = "Use a PNG or JPEG under 5 MB.";

export type AttachedImage = { file: File; url: string };

export function canAttach(file: File) {
  return ACCEPTED_IMAGE_TYPES.includes(file.type) && file.size <= MAX_IMAGE_BYTES;
}
