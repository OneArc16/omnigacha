import { detectImageType } from './image-signature';

const bytes = (...values: number[]) => Buffer.from(values);
const ascii = (text: string) => Buffer.from(text, 'latin1');

describe('detectImageType', () => {
  it.each([
    [
      'PNG',
      bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00),
      { mimeType: 'image/png', extension: '.png' },
    ],
    [
      'JPEG',
      bytes(0xff, 0xd8, 0xff, 0xe0, 0x00),
      { mimeType: 'image/jpeg', extension: '.jpg' },
    ],
    [
      'GIF87a',
      ascii('GIF87a\x01\x00'),
      { mimeType: 'image/gif', extension: '.gif' },
    ],
    [
      'GIF89a',
      ascii('GIF89a\x01\x00'),
      { mimeType: 'image/gif', extension: '.gif' },
    ],
    [
      'WebP',
      ascii('RIFF\x24\x00\x00\x00WEBPVP8 '),
      { mimeType: 'image/webp', extension: '.webp' },
    ],
    [
      'AVIF',
      Buffer.concat([bytes(0x00, 0x00, 0x00, 0x1c), ascii('ftypavif\x00')]),
      { mimeType: 'image/avif', extension: '.avif' },
    ],
    [
      'AVIF sequence',
      Buffer.concat([bytes(0x00, 0x00, 0x00, 0x1c), ascii('ftypavis\x00')]),
      { mimeType: 'image/avif', extension: '.avif' },
    ],
  ])('detects %s from its signature', (_label, buffer, expected) => {
    expect(detectImageType(buffer)).toEqual(expected);
  });

  it.each([
    ['plain text', ascii('this is not an image')],
    ['HTML', ascii('<!doctype html><script>alert(1)</script>')],
    [
      'SVG (scriptable markup)',
      ascii('<svg xmlns="http://www.w3.org/2000/svg"><script/></svg>'),
    ],
    ['RIFF that is not WebP', ascii('RIFF\x24\x00\x00\x00WAVEfmt ')],
    [
      'ISO-BMFF that is not AVIF',
      Buffer.concat([bytes(0x00, 0x00, 0x00, 0x18), ascii('ftypmp42')]),
    ],
    ['truncated PNG signature', bytes(0x89, 0x50, 0x4e)],
    ['empty buffer', Buffer.alloc(0)],
  ])('rejects %s', (_label, buffer) => {
    expect(detectImageType(buffer)).toBeNull();
  });
});
