import { test } from '@japa/runner'
import { detectFileKind } from '#services/extraction/file_kind'

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

function png(width: number, height: number): Buffer {
  const header = Buffer.alloc(24)
  Buffer.from(PNG_MAGIC).copy(header)
  header.writeUInt32BE(13, 8)
  header.write('IHDR', 12, 'latin1')
  header.writeUInt32BE(width, 16)
  header.writeUInt32BE(height, 20)
  return header
}

function jpeg(width: number, height: number): Buffer {
  const app0 = Buffer.from([0xff, 0xe0, 0x00, 0x04, 0x00, 0x00])
  const frame = Buffer.alloc(9)
  frame.writeUInt16BE(0xffc0, 0)
  frame.writeUInt16BE(11, 2)
  frame.writeUInt8(8, 4)
  frame.writeUInt16BE(height, 5)
  frame.writeUInt16BE(width, 7)
  return Buffer.concat([Buffer.from([0xff, 0xd8]), app0, frame, Buffer.alloc(8)])
}

function bmp(width: number, height: number): Buffer {
  const header = Buffer.alloc(30)
  header.write('BM', 0, 'latin1')
  header.writeInt32LE(width, 18)
  header.writeInt32LE(-height, 22)
  return header
}

function webpExtended(width: number, height: number): Buffer {
  const header = Buffer.alloc(32)
  header.write('RIFF', 0, 'latin1')
  header.write('WEBP', 8, 'latin1')
  header.write('VP8X', 12, 'latin1')
  header.writeUIntLE(width - 1, 24, 3)
  header.writeUIntLE(height - 1, 27, 3)
  return header
}

test.group('file kind and image size', () => {
  test('the kind comes from the content, not from any extension', ({ assert }) => {
    assert.equal(detectFileKind(Buffer.from('%PDF-1.7 ...')), 'pdf')
    assert.equal(detectFileKind(png(1, 1)), 'image')
    assert.equal(detectFileKind(jpeg(1, 1)), 'image')
    assert.equal(detectFileKind(bmp(1, 1)), 'image')
    assert.equal(detectFileKind(webpExtended(1, 1)), 'image')
    assert.isNull(detectFileKind(Buffer.from('MZ not an invoice at all')))
    assert.isNull(detectFileKind(Buffer.alloc(0)))
  })
})
