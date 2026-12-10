import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dataUrlToBlob,
  inferDownloadFilename,
  isPdfDocumentUrl,
  isPreviewableImageDoc,
  isPreviewableImageUrl,
} from './documentViewerUrl';

test('isPreviewableImageUrl and isPreviewableImageDoc detect Data URL images and HTTP images accurately', () => {
  assert.equal(isPreviewableImageUrl('data:image/jpeg;base64,/9j/4AAQ'), true);
  assert.equal(isPreviewableImageUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isPreviewableImageUrl('data:application/pdf;base64,JVBERi0xLjQ='), false);
  assert.equal(isPreviewableImageUrl('/uploads/foto-sermig.jpg'), true);
  assert.equal(
    isPreviewableImageDoc({
      arquivoUrl: 'data:image/jpeg;base64,/9j/4AAQ',
      arquivoMimeType: 'image/jpeg',
      arquivoNome: 'Titular_Fotografia_SERMIG.jpg',
    }),
    true,
  );
  assert.equal(
    isPreviewableImageDoc({
      arquivoUrl: 'data:application/pdf;base64,JVBERi0xLjQ=',
      arquivoMimeType: 'application/pdf',
      arquivoNome: 'Titular_Passaporte.pdf',
    }),
    false,
  );
});

test('isPdfDocumentUrl identifies PDF Data URLs, MIME types, and file names', () => {
  assert.equal(isPdfDocumentUrl('data:application/pdf;base64,JVBERi0xLjQ='), true);
  assert.equal(isPdfDocumentUrl('/uploads/passaporte.pdf'), true);
  assert.equal(isPdfDocumentUrl('data:image/jpeg;base64,/9j/4AAQ'), false);
});

test('dataUrlToBlob decodes base64 PDF and JPEG Data URLs into typed Blobs', async () => {
  const pdfBlob = dataUrlToBlob('data:application/pdf;base64,JVBERi0xLjQK');
  assert.ok(pdfBlob);
  assert.equal(pdfBlob.type, 'application/pdf');
  const text = await pdfBlob.text();
  assert.equal(text, '%PDF-1.4\n');

  assert.equal(dataUrlToBlob('https://example.com/file.pdf'), null);
});

test('inferDownloadFilename preserves valid extensions and appends proper .jpg or .pdf otherwise', () => {
  assert.equal(
    inferDownloadFilename({
      arquivoNome: 'Titular_Fotografia_SERMIG_FundoBranco_20261209.jpg',
      arquivoMimeType: 'image/jpeg',
      arquivoUrl: 'data:image/jpeg;base64,/9j/',
      nomeDocumento: 'Fotografia digital recente',
    }),
    'Titular_Fotografia_SERMIG_FundoBranco_20261209.jpg',
  );
  assert.equal(
    inferDownloadFilename({
      arquivoNome: '',
      arquivoMimeType: 'image/jpeg',
      arquivoUrl: 'data:image/jpeg;base64,/9j/',
      nomeDocumento: 'Fotografia SERMIG',
    }),
    'Fotografia_SERMIG.jpg',
  );
  assert.equal(
    inferDownloadFilename({
      arquivoNome: '',
      arquivoMimeType: 'application/pdf',
      arquivoUrl: 'data:application/pdf;base64,JVBERi0=',
      nomeDocumento: 'Passaporte válido',
    }),
    'Passaporte_valido.pdf',
  );
});
