export function formatCurrency(amount: number | string | null | undefined): string {
  const val = typeof amount === 'number' ? amount : parseFloat(amount || '0') || 0;
  return (
    '₹' +
    val.toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })
  );
}

export function formatQuantity(
  qty: number | string | null | undefined,
  unit: string = 'Ton',
): string {
  const val = typeof qty === 'number' ? qty : parseFloat(qty || '0') || 0;
  return `${val.toLocaleString('en-IN', {
    minimumFractionDigits: unit === 'Ton' ? 2 : 0,
    maximumFractionDigits: 3,
  })} ${unit}`;
}

export function formatWeight(kg: number | string | null | undefined): string {
  const val = typeof kg === 'number' ? kg : parseFloat(kg || '0') || 0;
  return `${Math.round(val).toLocaleString('en-IN')} kg`;
}

export function formatWeightKg(kg: number | string | null | undefined): string {
  return formatWeight(kg);
}

export function formatTonnage(tons: number | string | null | undefined): string {
  const val = typeof tons === 'number' ? tons : parseFloat(tons || '0') || 0;
  return `${val.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} Ton`;
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '--';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDate(dateStr: string | null | undefined): string {
  if (!dateStr) return '--';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
