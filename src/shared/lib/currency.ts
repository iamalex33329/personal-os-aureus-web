import type { Currency } from '../types/models'
import { t } from '../i18n/language'
import { money } from './format'

export const currencies: { code: Currency; name: string; symbol: string }[] = [
  { code: 'TWD', name: '新臺幣', symbol: 'NT$' },
  { code: 'USD', name: '美元', symbol: 'US$' },
  { code: 'EUR', name: '歐元', symbol: '€' },
  { code: 'JPY', name: '日圓', symbol: '¥' },
  { code: 'GBP', name: '英鎊', symbol: '£' },
  { code: 'CNY', name: '人民幣', symbol: 'CN¥' },
  { code: 'HKD', name: '港幣', symbol: 'HK$' },
  { code: 'KRW', name: '韓元', symbol: '₩' },
  { code: 'SGD', name: '新加坡幣', symbol: 'S$' },
  { code: 'AUD', name: '澳幣', symbol: 'A$' },
]

export const currencyCodes = currencies.map(item => item.code)

export const currencySymbol = (code: Currency) => currencies.find(item => item.code === code)?.symbol || code

export const currencyName = (code: Currency) => {
  const item = currencies.find(entry => entry.code === code)
  return item ? t(item.name) : code
}

export const moneyIn = (value: number, code: Currency) => `${currencySymbol(code)} ${money(value)}`
