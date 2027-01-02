export function toPiastres(pounds) {
  return Math.round(Number(pounds) * 100);
}

export function formatEgp(piastres) {
  const amount = Number(piastres);
  const sign = amount < 0 ? "-" : "";
  const absolute = Math.abs(amount);
  const pounds = Math.floor(absolute / 100);
  const cents = absolute % 100;
  return `EGP ${sign}${pounds}.${String(cents).padStart(2, "0")}`;
}

export function linePiastres(price, quantity) {
  return toPiastres(price) * quantity;
}
 // as a kind of modules