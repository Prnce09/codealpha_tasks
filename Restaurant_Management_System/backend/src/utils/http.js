export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function reply(res, message, data, status = 200) {
  return res.status(status).json({ success: true, message, data });
}

export function requireFound(document, label) {
  if (!document) throw new HttpError(404, `${label} not found`);
  return document;
}
