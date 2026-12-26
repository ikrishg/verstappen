const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const http = require('node:http')
const os = require('node:os')
const path = require('node:path')
const { after, before, test } = require('node:test')
const sharp = require('sharp')
const { azelf } = require('../dist')

let server, base, dir
const timeout = 10_000

before(async () => {
  dir = await fs.mkdtemp(path.join(os.tmpdir(), 'azelf-'))
  const image = sharp({
    create: { width: 40, height: 20, channels: 3, background: '#c00' }
  })
  const png = await image.clone().png().toBuffer()
  const rotated = await image.clone().withMetadata({ orientation: 6 }).jpeg().toBuffer()

  server = http.createServer((req, res) => {
    if (req.url === '/image.png') return res.end(png)
    if (req.url === '/rotated.jpg') return res.end(rotated)
    if (req.url === '/text') return res.end('not an image')
    if (req.url === '/cut-off') {
      res.writeHead(200, { 'content-length': png.length + 1000 })
      res.write(png.subarray(0, 40))
      return setTimeout(() => res.destroy(), 50)
    }
    if (req.url === '/declared-huge') {
      res.writeHead(200, { 'content-length': 60 * 1024 * 1024 })
      return res.write('x')
    }
    if (req.url === '/huge') {
      res.write(png)
      const chunk = Buffer.alloc(1024 * 1024)
      const send = () => {
        while (!res.destroyed) if (!res.write(chunk)) return res.once('drain', send)
      }
      return send()
    }
    res.writeHead(404).end()
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  server.unref() // Node 18 runs after() only once nothing keeps the process alive
  base = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  server.closeAllConnections()
  server.close()
  await fs.rm(dir, { recursive: true })
})

const format = async (input) => (await sharp(input).metadata()).format

test('saves WebP by default and creates the directory', async () => {
  const directory = path.join(dir, 'new', 'images')
  assert.equal(await azelf(`${base}/image.png`, 'a.webp', { directory }), undefined)
  assert.equal(await format(await fs.readFile(path.join(directory, 'a.webp'))), 'webp')
})

test('format follows the name when webp is false', async () => {
  for (const [name, expected] of [['a.png', 'png'], ['a.jpg', 'jpeg'], ['a.webp', 'webp']]) {
    const buffer = await azelf(`${base}/image.png`, name, { webp: false, output: 'buffer' })
    assert.equal(await format(buffer), expected)
  }
})

test('keeps photos upright', async () => {
  const buffer = await azelf(`${base}/rotated.jpg`, 'a.webp', { output: 'buffer' })
  const { width, height } = await sharp(buffer).metadata()
  assert.deepEqual([width, height], [20, 40])
})

test('uses the working directory at call time', async () => {
  const cwd = process.cwd()
  process.chdir(dir)
  try {
    await azelf(`${base}/image.png`, 'cwd.webp')
  } finally {
    process.chdir(cwd)
  }
  await fs.access(path.join(dir, 'cwd.webp'))
})

test('buffer output works without a working directory', async (t) => {
  t.mock.method(process, 'cwd', () => { throw new Error('ENOENT') })
  assert.ok(await azelf(`${base}/image.png`, 'a.webp', { output: 'buffer' }))
})

for (const [route, message] of [
  ['/missing', /404/],
  ['/text', /unsupported image format/],
  ['/declared-huge', /exceeds limit/],
  ['/huge', /size limit/],
  ['/cut-off', /./]
]) {
  for (const output of ['buffer', 'file']) {
    test(`${route} rejects (${output})`, { timeout }, async () => {
      await assert.rejects(
        azelf(base + route, 'bad.webp', { output, directory: dir }), message)
      await assert.rejects(fs.access(path.join(dir, 'bad.webp')))
    })
  }
}
