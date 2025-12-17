// Centralized serialization utilities for Prisma Decimal fields and Date objects
export const serializeDecimal = (obj) => {
  if (!obj || typeof obj !== "object") return obj;

  const serialized = { ...obj };

  if (obj.balance && typeof obj.balance.toNumber === "function") {
    serialized.balance = obj.balance.toNumber();
  }
  if (obj.amount && typeof obj.amount.toNumber === "function") {
    serialized.amount = obj.amount.toNumber();
  }

  return serialized;
};

export const serializeTransaction = (obj) => {
  if (!obj || typeof obj !== "object") return obj;

  const serialized = { ...obj };

  if (obj.balance && typeof obj.balance.toNumber === "function") {
    serialized.balance = obj.balance.toNumber();
  }
  if (obj.amount && typeof obj.amount.toNumber === "function") {
    serialized.amount = obj.amount.toNumber();
  }

  return serialized;
};

export const serializeAccount = (obj) => {
  if (!obj || typeof obj !== "object") return obj;

  const serialized = { ...obj };

  if (obj.balance && typeof obj.balance.toNumber === "function") {
    serialized.balance = obj.balance.toNumber();
  }

  if (obj.transactions && Array.isArray(obj.transactions)) {
    serialized.transactions = obj.transactions.map(serializeTransaction);
  }

  return serialized;
};

export const serializeBudget = (obj) => {
  if (!obj || typeof obj !== "object") return obj;

  const serialized = { ...obj };

  if (obj.amount && typeof obj.amount.toNumber === "function") {
    serialized.amount = obj.amount.toNumber();
  }

  return serialized;
};

export const deepSerialize = (obj) => {
  if (!obj || typeof obj !== "object") return obj;

  if (Array.isArray(obj)) {
    return obj.map(deepSerialize);
  }

  if (obj instanceof Date) {
    return obj.toISOString();
  }

  const serialized = { ...obj };

  for (const [key, value] of Object.entries(serialized)) {
    if (value === null || value === undefined) {
      continue;
    } else if (value instanceof Date) {
      serialized[key] = value.toISOString();
    } else if (value && typeof value === "object") {
      if (typeof value.toNumber === "function") {
        serialized[key] = value.toNumber();
      } else if (Array.isArray(value)) {
        serialized[key] = value.map(deepSerialize);
      } else {
        serialized[key] = deepSerialize(value);
      }
    }
  }

  return serialized;
};
