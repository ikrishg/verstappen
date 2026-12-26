# Verstappen

Download images from a URL, optimize them with [sharp](https://sharp.pixelplumbing.com/), and either save to disk or get a `Buffer` back.

**Verstappen** is the GitHub project name ([`ikrishg/verstappen`](https://github.com/ikrishg/verstappen), formerly `azelf`). The npm package is still [`azelf`](https://www.npmjs.com/package/azelf); the public API export is `azelf` until an npm rename is decided separately.

## Install

Runs on Node 18.17+, 20.3+ or 21 and newer. Working on this repository needs Node 20.8.1 or newer, because of its development tools.

> **The npm release is behind this repository.** `azelf@1.1.0` (January 2023) has no `output: 'buffer'`, and it exits your process when a download fails instead of throwing. Until a new version is published, use a clone for everything below.

From this repository:

```bash
git clone https://github.com/ikrishg/verstappen.git
cd verstappen
yarn install
yarn build
```

From npm (older, see above):

```bash
npm install azelf
```

## Usage

```js
const path = require('path')
const { azelf } = require('azelf')

;(async () => {
  await azelf('https://example.com/photo.jpg', 'photo.webp', {
    quality: 80,
    webp: true,
    directory: path.join(__dirname, 'images')
  })
})().catch(console.error)
```

Creates `images/photo.webp` (and creates `directory` if it is missing). Photos are rotated upright using their EXIF orientation, and other metadata is dropped. Animated images keep only their first frame.

The promise rejects if the download fails, is cut off, is over 50 MiB, or is not an image.

### Return a buffer

```js
const { azelf } = require('azelf')

;(async () => {
  const buffer = await azelf(
    'https://example.com/photo.jpg',
    'photo.webp',
    {
      quality: 80,
      webp: true,
      output: 'buffer'
    }
  )
  console.log(buffer.length)
})().catch(console.error)
```

### Options

| Option | Default | Description |
| --- | --- | --- |
| `quality` | `80` | Compression quality (1–100) for webp/jpeg/png output |
| `webp` | `true` | Convert to WebP; when `false`, format follows the `name` extension: `.png` or `.webp`, otherwise JPEG |
| `directory` | `process.cwd()` | Output folder when `output` is `'file'` |
| `output` | `'file'` | `'file'` writes to disk; `'buffer'` returns a `Buffer` |

## Usage (this repo, before publish)

After `yarn build`, load the compiled entry from the repo root:

```js
const { azelf } = require('./dist')
```

See `examples/index.js`.

## Development

```bash
yarn install
yarn test
node examples/index.js
```

## Support

- [Issues](https://github.com/ikrishg/verstappen/issues)
