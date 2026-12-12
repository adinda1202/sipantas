const ERRORS = Object.freeze({
  INVALID_NUMBER: "Invalid number",
  INVALID_PREFIX: "Invalid prefix",
  INVALID_EXISTING: "existingIds must be an array",
});

export const ID_PREFIX = Object.freeze({
  PASAR: "PSR",
  KOMODITAS: "KMD",
  SATUAN: "SAT",
  HARGA: "HGA",
  USER: "USR",
});

export function parseId(id) {
  if (typeof id !== "string") {
    return null;
  }

  const match = /^([A-Z]{2,})-(\d{3,})$/.exec(id);

  if (!match) {
    return null;
  }

  return {
    prefix: match[1],
    number: Number.parseInt(match[2], 10),
    raw: id,
  };
}

export function buildId(prefix, number) {
  if (typeof prefix !== "string" || prefix.length === 0) {
    throw new Error(ERRORS.INVALID_PREFIX);
  }

  if (!Number.isInteger(number) || number < 1) {
    throw new Error(ERRORS.INVALID_NUMBER);
  }

  return `${prefix}-${String(number).padStart(3, "0")}`;
}

export function extractMaxNumber(ids, prefix) {
  if (!Array.isArray(ids) || typeof prefix !== "string") {
    return 0;
  }

  let max = 0;

  for (const id of ids) {
    const parsed = parseId(id);

    if (parsed && parsed.prefix === prefix && parsed.number > max) {
      max = parsed.number;
    }
  }

  return max;
}

export function generateId(prefix, existingIds) {
  if (typeof prefix !== "string" || prefix.length === 0) {
    throw new Error(ERRORS.INVALID_PREFIX);
  }

  if (!Array.isArray(existingIds)) {
    throw new Error(ERRORS.INVALID_EXISTING);
  }

  const normalizedIds = [];

  for (const entry of existingIds) {
    if (typeof entry === "string") {
      normalizedIds.push(entry);
    } else if (entry && typeof entry.id === "string") {
      normalizedIds.push(entry.id);
    }
  }

  const max = extractMaxNumber(normalizedIds, prefix);

  return buildId(prefix, max + 1);
}

export function generatePasarId(existing) {
  return generateId(ID_PREFIX.PASAR, existing ?? []);
}

export function generateKomoditasId(existing) {
  return generateId(ID_PREFIX.KOMODITAS, existing ?? []);
}

export function generateSatuanId(existing) {
  return generateId(ID_PREFIX.SATUAN, existing ?? []);
}

export function generateHargaId(existing) {
  return generateId(ID_PREFIX.HARGA, existing ?? []);
}

export function generateUserId(existing) {
  return generateId(ID_PREFIX.USER, existing ?? []);
}