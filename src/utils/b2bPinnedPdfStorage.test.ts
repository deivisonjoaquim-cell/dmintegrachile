import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  B2B_PDF_CHUNK_BASE64_SIZE,
  computePdfSha256Hex,
  isValidPdfBytes,
  reassemblePdfBytesFromChunks,
  splitPdfBytesToChunks,
} from './b2bPinnedPdfStorage';

function makeSamplePdfBytes(totalBytes: number): Uint8Array {
  const bytes = new Uint8Array(Math.max(16, totalBytes));
  const header = '%PDF-1.7\n';
  for (let i = 0; i < header.length; i += 1) {
    bytes[i] = header.charCodeAt(i);
  }
  for (let i = header.length; i < bytes.length - 6; i += 1) {
    bytes[i] = 65 + (i % 26);
  }
  const footer = '\n%%EOF';
  for (let i = 0; i < footer.length; i += 1) {
    bytes[bytes.length - footer.length + i] = footer.charCodeAt(i);
  }
  return bytes;
}

describe('b2bPinnedPdfStorage — chunked PDF persistence & integrity', () => {
  it('validates %PDF- magic header and rejects non-PDF or empty payloads', () => {
    assert.equal(isValidPdfBytes(makeSamplePdfBytes(64)), true);
    assert.equal(isValidPdfBytes(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00])), false);
    assert.equal(isValidPdfBytes(new Uint8Array([])), false);
  });

  it('splits multi-chunk PDFs and reassembles byte-identical output even when chunks arrive out of order', async () => {
    // ~900 KB binary -> ~1.2M base64 chars -> 3 bounded chunks
    const original = makeSamplePdfBytes(900_000);
    const originalHash = await computePdfSha256Hex(original);
    assert.ok(originalHash && /^[a-f0-9]{64}$/.test(originalHash));

    const chunks = splitPdfBytesToChunks(original, 'v_20261208_01', '2026-12-08T10:00:00.000Z');
    assert.equal(chunks.length, 3);
    for (const chunk of chunks) {
      assert.ok(chunk.dataBase64.length <= B2B_PDF_CHUNK_BASE64_SIZE);
      assert.equal(chunk.versionId, 'v_20261208_01');
    }

    // Reverse order + mix in a stale chunk from an older version
    const mixed = [
      ...chunks.slice().reverse(),
      {
        id: 'chunk_00',
        versionId: 'v_old',
        chunkIndex: 0,
        dataBase64: 'JVBERi0xLjQ=',
        createdAt: '2026-12-01T00:00:00.000Z',
      },
    ];

    const restored = reassemblePdfBytesFromChunks(mixed, 'v_20261208_01', chunks.length);
    assert.ok(restored);
    assert.equal(restored.byteLength, original.byteLength);
    const restoredHash = await computePdfSha256Hex(restored);
    assert.equal(restoredHash, originalHash);
  });

  it('returns null when any chunk is missing from the expected sequence', () => {
    const original = makeSamplePdfBytes(900_000);
    const chunks = splitPdfBytesToChunks(original, 'v_missing_test');
    assert.equal(
      reassemblePdfBytesFromChunks(chunks.slice(0, chunks.length - 1), 'v_missing_test', chunks.length),
      null,
    );
  });
});
