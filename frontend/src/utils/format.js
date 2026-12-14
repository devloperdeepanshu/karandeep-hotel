export function formatINR(amount) {
  const num = Number(amount || 0);
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateTime(dateInput) {
  if (!dateInput) return '';
  return new Date(dateInput).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatTimeOnly(dateInput) {
  if (!dateInput) return '';
  return new Date(dateInput).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function padTableNumber(num) {
  if (num === null || num === undefined) return '';
  return String(num).padStart(2, '0');
}
