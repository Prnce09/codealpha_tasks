import { HttpError } from './http.js';

function invalid(field, expected) {
  throw new HttpError(400, `${field} must be ${expected}`);
}

export const string = (max, pattern, expected = 'a valid string') => (value, field) => {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max ||
      (pattern && !pattern.test(value.trim()))) invalid(field, expected + ` (max ${max} characters)`);
  return value.trim();
};

export const number = (min, max, precision = 0) => (value, field) => {
  const scale = 10 ** precision;
  if (!Number.isFinite(value) || value < min || value > max ||
      Math.round(value * scale) / scale !== value) {
    invalid(field, `a number from ${min} to ${max} with at most ${precision} decimal places`);
  }
  return value;
};

export function boolean(value, field) {
  if (typeof value !== 'boolean') invalid(field, 'a boolean');
  return value;
}

export function id(value, field = 'id') {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) invalid(field, 'a MongoDB ObjectId');
  return value.toLowerCase();
}

export const choice = (values) => (value, field) => {
  if (!values.includes(value)) invalid(field, `one of ${values.join(', ')}`);
  return value;
};

export const list = (parse, min = 0, max = 100) => (value, field) => {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    invalid(field, `an array with ${min} to ${max} entries`);
  }
  return value.map((entry, index) => parse(entry, `${field}[${index}]`));
};

export const object = (fields, required = [], nonempty = false) => (value, label = 'body') => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid(label, 'an object');
  const keys = Object.keys(value);
  if (nonempty && !keys.length) invalid(label, 'a nonempty object');
  for (const key of keys) {
    if (!Object.hasOwn(fields, key)) throw new HttpError(400, `Unknown field ${label}.${key}`);
  }
  for (const key of required) {
    if (!Object.hasOwn(value, key)) throw new HttpError(400, `Missing field ${label}.${key}`);
  }
  return Object.fromEntries(keys.map((key) => [key, fields[key](value[key], `${label}.${key}`)]));
};

export function uniqueEntries(entries, key) {
  if (new Set(entries.map((entry) => entry[key])).size !== entries.length) {
    throw new HttpError(400, `Duplicate ${key} entries`);
  }
}
