const {test} = require('node:test');
const assert = require('node:assert/strict');
const {PDFDocument, PDFName, PDFString} = require('pdf-lib');
const {sanitizeVerificationPdf} = require('../src/services/verificationDocumentService');

test('verification preserves readable passive pages and discards annotations and catalog data', async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage().drawText('Company verification');
  pdf.addPage();
  pdf.setTitle('Untrusted metadata');
  const note = pdf.context.obj({Type:'Annot', Subtype:'Text', Rect:[0, 0, 20, 20], Contents:PDFString.of('Note')});
  pdf.getPage(0).node.set(PDFName.of('Annots'), pdf.context.obj([pdf.context.register(note)]));
  const result = await PDFDocument.load(await sanitizeVerificationPdf(Buffer.from(await pdf.save())));
  assert.equal(result.getPageCount(), 2);
  assert.equal(result.getTitle(), undefined);
  assert.equal(result.getPage(0).node.has(PDFName.of('Annots')), false);
  assert.ok(result.getPage(0).node.Contents());
});

test('verification rejects JavaScript inside compressed PDF objects', async () => {
  const pdf = await PDFDocument.create();
  pdf.addPage();
  pdf.addJavaScript('test', 'app.alert("unsafe")');
  await assert.rejects(sanitizeVerificationPdf(Buffer.from(await pdf.save())), {errorCode:'DOCUMENT_INVALID',statusCode:422});
});

test('verification rejects escaped PDF action names and indirect action types', async () => {
  for (const indirect of [false, true]) {
    const pdf = await PDFDocument.create();
    pdf.addPage();
    const action = pdf.context.obj({S:indirect ? pdf.context.register(PDFName.of('URI')) : PDFName.of('JavaScript')});
    pdf.context.register(action);
    const bytes = Buffer.from(await pdf.save({useObjectStreams:false}));
    const escaped = Buffer.from(bytes.toString('latin1').replace('/JavaScript', '/Java#53cript'), 'latin1');
    await assert.rejects(sanitizeVerificationPdf(escaped), {errorCode:'DOCUMENT_INVALID'});
  }
});

test('verification rejects page actions, forms, embedded files and launch actions', async () => {
  for (const key of ['AA', 'OpenAction', 'AcroForm', 'XFA', 'EmbeddedFiles', 'EF', 'RichMedia']) {
    const pdf = await PDFDocument.create();
    pdf.addPage().node.set(PDFName.of(key), pdf.context.obj({}));
    await assert.rejects(sanitizeVerificationPdf(Buffer.from(await pdf.save())), {errorCode:'DOCUMENT_INVALID'});
  }
  const pdf = await PDFDocument.create();
  pdf.addPage();
  pdf.context.register(pdf.context.obj({S:PDFName.of('Launch'), F:PDFString.of('program.exe')}));
  await assert.rejects(sanitizeVerificationPdf(Buffer.from(await pdf.save())), {errorCode:'DOCUMENT_INVALID'});
});

test('verification rejects malformed, empty, oversized and excessive-page PDFs', async () => {
  const empty = await PDFDocument.create();
  const many = await PDFDocument.create();
  for (let page=0; page<31; page++) many.addPage();
  for (const buffer of [Buffer.from('%PDF-fake'), Buffer.alloc(5242881), Buffer.from(await empty.save({addDefaultPage:false})), Buffer.from(await many.save())]) {
    await assert.rejects(sanitizeVerificationPdf(buffer), {errorCode:'DOCUMENT_INVALID'});
  }
});
