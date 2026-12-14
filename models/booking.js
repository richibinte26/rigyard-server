const DAY = 24 * 60 * 60 * 1000;
const PERIOD_DAYS = { daily: 1, weekly: 7, monthly: 30 };

// Accepts only real dates written as YYYY-MM-DD
function parseDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value) ? date : null;
}

const text = (value) => (typeof value === "string" ? value.trim() : "");

export function validateBooking(body = {}) {
  const data = {
    startDate: parseDate(body.startDate),
    endDate: parseDate(body.endDate),
    quantity: Number(body.quantity),
    contactNumber: text(body.contactNumber),
    address: text(body.address),
    notes: text(body.notes).slice(0, 500),
  };
  const today = new Date(new Date().toISOString().slice(0, 10));

  let error = "";
  if (!data.startDate || !data.endDate) error = "Choose both rental dates";
  else if (data.startDate < today) error = "Start date cannot be in the past";
  else if (data.endDate < data.startDate) error = "End date cannot be before the start date";
  else if (!Number.isInteger(data.quantity) || data.quantity < 1) error = "Quantity must be at least 1";
  else if (!/^\+?[\d\s-]{7,20}$/.test(data.contactNumber)) error = "Enter a valid contact number";
  else if (!data.address || data.address.length > 300) error = "Enter a delivery address";

  return { data, error };
}

// Both the start and end dates count as rental days
export function calculateTotal(item, { startDate, endDate, quantity }) {
  const days = Math.round((endDate - startDate) / DAY) + 1;
  const units = Math.ceil(days / PERIOD_DAYS[item.rentalType]);
  return { days, units, total: Math.round(item.rentalPrice * units * quantity * 100) / 100 };
}