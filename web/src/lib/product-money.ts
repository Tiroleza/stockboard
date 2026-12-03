/** Accept Brazilian decimal input or dot decimals; reject ambiguous grouping and rounding. */
export function parseProductMoney(value: string): number | null {
  const text = value.trim();
  if (!/^\d{1,7}(?:[,.]\d{1,2})?$/.test(text)) return null;
  const [whole, fraction = ''] = text.replace(',', '.').split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return cents <= 100_000_000 ? cents : null;
}
export const formatProductMoney = (cents: number) => (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
