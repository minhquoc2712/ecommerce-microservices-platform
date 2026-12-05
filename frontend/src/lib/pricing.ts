import { locale } from './preferences'

// Fixed classroom display rate. Orders and mock payments are recorded in USD.
export const demoUsdVnd = 25000
export function formatPrice(usd: number) {
  const vietnamese = locale() === 'vi-VN'
  return new Intl.NumberFormat(locale(), {
    style: 'currency', currency: vietnamese ? 'VND' : 'USD',
  }).format(vietnamese ? usd * demoUsdVnd : usd)
}

