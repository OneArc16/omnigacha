export type DetectedImage = {
  mimeType: string;
  extension: string;
};

type ImageSignature = DetectedImage & {
  matches: (buffer: Buffer) => boolean;
};

const startsWith = (buffer: Buffer, offset: number, expected: number[]) =>
  buffer.length >= offset + expected.length &&
  expected.every((byte, index) => buffer[offset + index] === byte);

const hasAscii = (buffer: Buffer, offset: number, text: string) =>
  startsWith(buffer, offset, [...Buffer.from(text, 'latin1')]);

/**
 * Raster formats accepted for catalog media, identified by their leading
 * bytes. Markup formats such as SVG are deliberately absent: they can embed
 * scripts that would run on the origin serving the uploads.
 */
const SIGNATURES: ImageSignature[] = [
  {
    mimeType: 'image/png',
    extension: '.png',
    matches: (buffer) =>
      startsWith(buffer, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  },
  {
    mimeType: 'image/jpeg',
    extension: '.jpg',
    matches: (buffer) => startsWith(buffer, 0, [0xff, 0xd8, 0xff]),
  },
  {
    mimeType: 'image/gif',
    extension: '.gif',
    matches: (buffer) =>
      hasAscii(buffer, 0, 'GIF87a') || hasAscii(buffer, 0, 'GIF89a'),
  },
  {
    mimeType: 'image/webp',
    extension: '.webp',
    matches: (buffer) =>
      hasAscii(buffer, 0, 'RIFF') && hasAscii(buffer, 8, 'WEBP'),
  },
  {
    mimeType: 'image/avif',
    extension: '.avif',
    matches: (buffer) =>
      hasAscii(buffer, 4, 'ftyp') &&
      (hasAscii(buffer, 8, 'avif') || hasAscii(buffer, 8, 'avis')),
  },
];

export const SUPPORTED_IMAGE_MIME_TYPES = SIGNATURES.map(
  ({ mimeType }) => mimeType,
);

/** Identifies the image format from the file content, or `null` if unsupported. */
export function detectImageType(buffer: Buffer): DetectedImage | null {
  const signature = SIGNATURES.find(({ matches }) => matches(buffer));
  return signature
    ? { mimeType: signature.mimeType, extension: signature.extension }
    : null;
}
