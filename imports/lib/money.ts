export const money = new Intl.NumberFormat('en-GH', { 
    style: 'currency', 
    currency: 'GHS',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export const roundCurrency = (value: number): number => {
  return Math.round((value + Number.EPSILON) * 100)/ 100;
}
export const totalAmount = (quantity: number, unitPrice: number):number => {
  return roundCurrency(quantity * unitPrice * 100)
}