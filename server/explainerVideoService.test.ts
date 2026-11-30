import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  deleteValidatedExplainerVideo,
  MAX_EXPLAINER_VIDEO_BYTES,
  saveValidatedExplainerVideo,
} from './explainerVideoService.ts';

function makeTempUploadDir(): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'dm-explainer-test-'));
}

test('saves valid MP4 container inside uploads/explainers and deletes it cleanly', () => {
  const dir = makeTempUploadDir();
  try {
    const mp4Header = Buffer.from([
      0x00, 0x00, 0x00, 0x18,
      0x66, 0x74, 0x79, 0x70, // ftyp
      0x6d, 0x70, 0x34, 0x32, // mp42
      0x00, 0x00, 0x00, 0x00,
    ]);
    const saved = saveValidatedExplainerVideo({
      buffer: mp4Header,
      declaredMime: 'video/mp4',
      uploadDir: dir,
    });
    assert.equal(saved.ok, true);
    if (!saved.ok) return;
    assert.match(saved.url, /^\/uploads\/explainers\/guia_\d+_[a-f0-9]+\.mp4$/);
    assert.equal(saved.mimeType, 'video/mp4');

    const storedPath = path.join(dir, 'explainers', saved.filename);
    assert.equal(fs.existsSync(storedPath), true);

    const deleted = deleteValidatedExplainerVideo({ filename: saved.filename, uploadDir: dir });
    assert.equal(deleted, true);
    assert.equal(fs.existsSync(storedPath), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('rejects disguised HTML payload claiming to be video/mp4', () => {
  const dir = makeTempUploadDir();
  try {
    const htmlPayload = Buffer.from('<html><script>alert(1)</script></html>', 'utf8');
    const saved = saveValidatedExplainerVideo({
      buffer: htmlPayload,
      declaredMime: 'video/mp4',
      uploadDir: dir,
    });
    assert.equal(saved.ok, false);
    if (saved.ok) return;
    assert.equal(saved.statusCode, 400);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('rejects oversized buffers beyond 25 MB limit', () => {
  const dir = makeTempUploadDir();
  try {
    const oversized = Buffer.alloc(MAX_EXPLAINER_VIDEO_BYTES + 1);
    const saved = saveValidatedExplainerVideo({
      buffer: oversized,
      declaredMime: 'video/mp4',
      uploadDir: dir,
    });
    assert.equal(saved.ok, false);
    if (saved.ok) return;
    assert.equal(saved.statusCode, 413);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('blocks path traversal on deleteValidatedExplainerVideo', () => {
  const dir = makeTempUploadDir();
  try {
    assert.throws(() => {
      deleteValidatedExplainerVideo({ filename: '../secret.mp4', uploadDir: dir });
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
