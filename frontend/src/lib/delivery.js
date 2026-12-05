function storageKey(email) {
  return 'ecomut_delivery:' + email.toLowerCase();
}

export function readDelivery(email) {
  if (!email) return {};
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(email)));
    if (saved) return saved;
  } catch { /* Browser storage is optional. */ }
  return email === 'customer@shop.com'
    ? { name: 'Minh Quoc Ma Tran', phone: '+84 912 345 678', address: '268 Lý Thường Kiệt, Phường Diên Hồng, TP.HCM' }
    : {};
}

export function saveDelivery(email, details) {
  if (!email) return;
  try {
    if (details) localStorage.setItem(storageKey(email), JSON.stringify(details));
    else localStorage.removeItem(storageKey(email));
  } catch { /* Checkout still works without browser storage. */ }
}
