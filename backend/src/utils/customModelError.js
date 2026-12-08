class CustomModelError extends Error {
  /** @param {string} model @param {string} message @param {string} [errorCode] @param {number} [statusCode] @param {Record<string,string[]>} [fieldErrors] */
  constructor(model, message, errorCode = 'VALIDATION_ERROR', statusCode = 422, fieldErrors = {}) {
    super(message); this.name = 'CustomModelError'; this.model = model;
    this.errorCode = errorCode; this.statusCode = statusCode;
    this.fieldErrors = fieldErrors;
  }
}
module.exports = CustomModelError;
