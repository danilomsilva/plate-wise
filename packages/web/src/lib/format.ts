export const roundKcal = (n: number) => Math.round(n / 50) * 50;

export const formatKcal = (n: number) => roundKcal(n).toLocaleString('en-IE');
