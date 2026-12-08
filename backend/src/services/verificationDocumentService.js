const {PDFDocument, PDFDict, PDFArray, PDFStream, PDFName} = require('pdf-lib');
const CustomModelError = require('../utils/customModelError');

const activeKeys = new Set([
  'JS', 'JavaScript', 'OpenAction', 'AA', 'AcroForm', 'XFA',
  'EmbeddedFiles', 'EF', 'AF', 'RichMedia', 'RichMediaContent', 'RichMediaSettings'
]);
const activeActions = new Set([
  'JavaScript', 'Launch', 'URI', 'GoToR', 'GoToE', 'SubmitForm',
  'ImportData', 'Rendition', 'Movie', 'Sound', 'RichMediaExecute'
]);

/** Check decoded PDF objects, including compressed and escaped names.
 * @param {PDFDocument} pdf */
function rejectActiveContent(pdf) {
  const pending = pdf.context.enumerateIndirectObjects().map(([, object]) => object);
  const visited = new Set();
  while (pending.length) {
    const object = pending.pop();
    if (!object || visited.has(object)) continue;
    visited.add(object);
    if (visited.size > 100000) throw new Error('PDF complexity limit');
    if (object instanceof PDFStream) pending.push(object.dict);
    if (object instanceof PDFArray) pending.push(...object.asArray());
    if (object instanceof PDFDict) {
      for (const [key, value] of object.entries()) {
        const name = key.decodeText();
        if (activeKeys.has(name)) throw new Error('Active PDF content');
        const resolved = pdf.context.lookup(value);
        if (name === 'S' && resolved instanceof PDFName && activeActions.has(resolved.decodeText())) {
          throw new Error('Active PDF action');
        }
        pending.push(value);
      }
    }
  }
}

/** Rebuild passive verification pages. Also used when serving older documents.
 * @param {Buffer} buffer @returns {Promise<Buffer>} */
async function sanitizeVerificationPdf(buffer) {
  try {
    if (buffer.length < 4 || buffer.length > 5242880) throw new Error('PDF size limit');
    const source = await PDFDocument.load(buffer);
    if (source.isEncrypted || source.getPageCount() < 1 || source.getPageCount() > 30) {
      throw new Error('Invalid PDF');
    }
    rejectActiveContent(source);
    const clean = await PDFDocument.create();
    const pages = await clean.copyPages(source, source.getPageIndices());
    for (const page of pages) {
      // Verification requires the visible pages, never interactive annotations.
      page.node.delete(PDFName.of('Annots'));
      clean.addPage(page);
    }
    const output = Buffer.from(await clean.save());
    if (output.length > 5242880) throw new Error('Rebuilt PDF size limit');
    return output;
  } catch {
    throw new CustomModelError('CompanyProfile',
      'Usa un PDF de hasta 30 páginas, sin contraseña, formularios, enlaces, adjuntos ni contenido activo, o una imagen.',
      'DOCUMENT_INVALID', 422);
  }
}

module.exports = {sanitizeVerificationPdf};
