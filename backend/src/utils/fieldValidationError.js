const CustomModelError = require('./customModelError');
/** @param {string} model @param {import('zod').ZodError} error */
module.exports = (model, error) => {
  const fields = new Map();
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field !== 'string' || !/^[a-zA-Z][a-zA-Z0-9]*$/.test(field)) continue;
    const messages = fields.get(field) || [];
    messages.push(issue.code === 'invalid_type' || issue.code === 'invalid_union' ? 'Completa este campo con un valor válido.' : issue.message);
    fields.set(field, messages);
  }
  return new CustomModelError(model, 'Revisa los campos señalados.', 'VALIDATION_ERROR', 422, Object.fromEntries(fields));
};
