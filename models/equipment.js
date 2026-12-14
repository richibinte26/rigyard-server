





export const CATEGORIES = [
  "Construction Equipment",
  "Photography Equipment",
  "Vehicles & Transportation",
  "Agriculture Equipment",
  "Electronics",
  "Event Equipment",
];
export const RENTAL_TYPES = ["daily", "weekly", "monthly"];
export const CONDITIONS = ["new", "like new", "good", "fair"];
export const STATUSES = ["pending", "approved", "rejected"];

const text = (max) => (v) =>
  typeof v === "string" && v.trim() && v.trim().length <= max ? v.trim() : undefined;

const oneOf = (list) => (v) => (list.includes(v) ? v : undefined);

// Each rule returns the clean value, or undefined when the input is invalid
const rules = {
  name: text(100),
  description: text(2000),
  category: oneOf(CATEGORIES),
  location: text(100),
  rentalPrice: (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : undefined),
  rentalType: oneOf(RENTAL_TYPES),
  quantity: (v) =>
    v !== "" && v !== null && Number.isInteger(Number(v)) && Number(v) >= 0 ? Number(v) : undefined,
  condition: oneOf(CONDITIONS),
  brand: text(60),
  model: text(60),
  image: (v) => (typeof v === "string" && v.startsWith("https://") ? v : undefined),
  terms: text(2000),
};

// Only listed fields are copied, so a client cannot set status or ownerId
export function validateEquipment(body = {}, { partial = false } = {}) {
  const data = {};
  const errors = [];

  for (const [field, clean] of Object.entries(rules)) {
    if (partial && body[field] === undefined) continue;
    const value = clean(body[field]);
    if (value === undefined) errors.push(field);
    else data[field] = value;
  }

  return { data, errors };
}