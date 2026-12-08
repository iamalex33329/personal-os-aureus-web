import { ArrowDownLeft, ArrowUpRight, Leaf, TrendingUp, Wallet } from 'lucide-react'
import { money, monthLabel } from '../../shared/lib/format'
import { defaultColors } from '../../shared/ui/CategoryIcon'
import type { Category, Summary } from '../../shared/types/models'
import { t } from '../../shared/i18n/language'
import { categoryLabel } from '../../shared/i18n/labels'

function TrendChart({ summary, month }: { summary: Summary; month: string }) {
  const [y, m] = month.split('-').map(Number)
  const days = new Date(y, m, 0).getDate()
  const bins = Array.from({ length: 6 }, (_, i) => {
    const start = i * 5 + 1
    const end = i === 5 ? days : (i + 1) * 5
    const rows = summary.daily.filter(r => { const d = Number(r.date.slice(-2)); return d >= start && d <= end })
    return { label: `${start}–${end}`, income: rows.filter(r => r.type === 'income').reduce((s, r) => s + r.amount, 0), expense: rows.filter(r => r.type === 'expense').reduce((s, r) => s + r.amount, 0) }
  })
  const maximum = Math.max(...bins.flatMap(r => [r.income, r.expense]), 1000)
  const scale = Math.ceil(maximum / 4 / 1000) * 1000 * 4
  return <div className="trend-chart" role="img" aria-label={t('{month}收支趨勢，收入 {income} 元，支出 {expense} 元', { month: monthLabel(month), income: money(summary.income), expense: money(summary.expense) })}><div className="chart-y">{[4, 3, 2, 1, 0].map(i => <span key={i}>{money(scale * i / 4)}</span>)}</div><div className="chart-plot"><div className="grid-lines">{[0, 1, 2, 3, 4].map(i => <i key={i} />)}</div><div className="bar-groups">{bins.map(b => <div className="bar-group" key={b.label}><div className="bars"><div className="bar income-bar" style={{ height: `${b.income / scale * 100}%` }}><span>{t('收入')} ${money(b.income)}</span></div><div className="bar expense-bar" style={{ height: `${b.expense / scale * 100}%` }}><span>{t('支出')} ${money(b.expense)}</span></div></div><span className="bar-label">{t('{range} 日', { range: b.label })}</span></div>)}</div></div></div>
}

function CategoryChart({ summary, categories }: { summary: Summary; categories: Category[] }) {
  let cursor = 0
  const color = (name: string) => categories.find(c => c.type === 'expense' && c.name === name)?.color || defaultColors[name] || '#adb5aa'
  const segments = summary.categories.map(c => { const from = cursor; cursor += c.amount / summary.expense * 100; return `${color(c.category)} ${from}% ${cursor}%` })
  return <div className="category-chart"><div className="donut-wrap"><div className="donut" style={{ background: segments.length ? `conic-gradient(${segments.join(',')})` : '#eceee7' }}><div><span>{t('支出總額')}</span><strong><small>$</small>{money(summary.expense)}</strong><span>{t('生活分類：{count}', { count: summary.categories.length })}</span></div></div></div><div className="category-legend">{summary.categories.length ? summary.categories.map(c => <div key={c.category}><span className="legend-dot" style={{ background: color(c.category) }} /><span>{categoryLabel(categories.find(category => category.type === 'expense' && category.name === c.category), c.category)}</span><strong>{money(c.amount)}</strong><span className="percentage">{Math.round(c.amount / summary.expense * 100)}%</span></div>) : <div className="chart-empty"><Leaf size={20} /><span>{t('記下第一筆支出，看看生活的組成。')}</span></div>}</div></div>
}

export function DashboardPanels({ summary, categories, month }: { summary: Summary; categories: Category[]; month: string }) {
  const savings = summary.income > 0 ? Math.round(summary.balance / summary.income * 100) : 0
  return <><section className="summary-grid"><article className="summary-card balance-card"><div className="summary-card-label"><span>{t('本月結餘')}</span><span className="stat-icon"><Wallet size={18} /></span></div><div className="stat-number"><span>NT$</span>{money(summary.balance)}</div><div className="stat-foot"><span className="balance-pill"><Leaf size={12} />{t(summary.balance >= 0 ? '讓生活多一點餘裕' : '下個月繼續調整步伐')}</span><span className="balance-decoration">✳</span></div></article><article className="summary-card"><div className="summary-card-label"><span>{t('本月收入')}</span><span className="stat-icon income-icon"><ArrowDownLeft size={19} /></span></div><div className="stat-number"><span>NT$</span>{money(summary.income)}</div><div className="stat-foot"><span className="tiny-dot income-dot" />{t('每一份努力，都值得記錄')}</div></article><article className="summary-card"><div className="summary-card-label"><span>{t('本月支出')}</span><span className="stat-icon expense-icon"><ArrowUpRight size={19} /></span></div><div className="stat-number"><span>NT$</span>{money(summary.expense)}</div><div className="stat-foot"><span className="tiny-dot expense-dot" />{t('{count} 筆收支 · {transfers} 筆轉帳', { count: summary.count, transfers: summary.transfer_count })}</div></article></section>
    <section className="charts-grid"><article className="panel trend-panel"><div className="panel-heading"><div><h2>{t('收支趨勢')}</h2><p>{t('給生活一點留白，給未來多點期待。')}</p></div><div className="chart-legend"><span><i className="income-dot" />{t('收入')}</span><span><i className="expense-dot" />{t('支出')}</span></div></div><TrendChart summary={summary} month={month} /><div className="chart-footnote"><TrendingUp size={14} /><span>{summary.income > 0 ? t(savings >= 20 ? '本月儲蓄率 {rate}%，正在為未來的自己累積美好。' : '本月儲蓄率 {rate}%，每一次調整，都是更好的開始。', { rate: savings }) : t('轉帳不列入收支，讓每一份數字更貼近生活。')}</span></div></article><article className="panel category-panel"><div className="panel-heading"><div><h2>{t('錢都花在哪裡？')}</h2><p>{t('了解支出，也更了解自己。')}</p></div><span className="subtle-tag">{t('支出分佈')}</span></div><CategoryChart summary={summary} categories={categories} /></article></section></>
}

export function InsightNote({ summary, month, categories }: { summary: Summary; month: string; categories: Category[] }) {
  return <section className="insight-note"><Leaf size={22} /><div><h3>{t('記帳不是限制，而是選擇的自由。')}</h3><p>{summary.expense > 0 ? t('本月平均每日支出 NT$ {average}。最大支出分類為「{category}」，占總支出 {percent}%。', { average: money(Math.round(summary.expense / new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0).getDate())), category: categoryLabel(categories.find(c => c.type === 'expense' && c.name === summary.categories[0]?.category), summary.categories[0]?.category || t('其他')), percent: Math.round((summary.categories[0]?.amount || 0) / summary.expense * 100) }) : t('累積一點紀錄後，這裡會陪你一起發現生活的花費習慣。')}</p></div></section>
}
