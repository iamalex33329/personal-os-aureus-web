import { getLanguage, getLocale } from '../i18n/language'

export const money = (value: number) => new Intl.NumberFormat(getLocale(), { maximumFractionDigits: 2 }).format(value)
export const localDate = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const currentMonth = () => localDate().slice(0, 7)
export const monthLabel = (month: string) => getLanguage() === 'zh-TW' ? `${month.slice(0, 4)} 年 ${Number(month.slice(5))} 月` : new Intl.DateTimeFormat(getLocale(), { year: 'numeric', month: 'short' }).format(new Date(`${month}-01T12:00:00`))
export const dateLabel = (date: string, options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }) => new Intl.DateTimeFormat(getLocale(), options).format(new Date(`${date}T12:00:00`))
export const shiftMonth = (month: string, offset: number) => {
  const [y, m] = month.split('-').map(Number)
  return localDate(new Date(y, m - 1 + offset, 1)).slice(0, 7)
}
export const accountKindLabels = { cash: '現金', bank: '銀行帳戶', ewallet: '電子錢包', credit: '信用卡', stock: '股票帳戶' }
export const kindLabel = { expense: '支出', income: '收入', transfer: '轉帳' }
