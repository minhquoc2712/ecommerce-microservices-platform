import { useSyncExternalStore } from 'react'
import { vietnamese } from './vietnamese'
import { catalogVietnamese } from './catalogVi'

type Language = 'en' | 'vi'
type Theme = 'light' | 'dark'
const change = 'ecomut-preferences'
function read(key: string) {
  try { return window.localStorage.getItem('ecomut.' + key) } catch { return null }
}
let language: Language = read('language') === 'vi' ? 'vi' : 'en'
let theme: Theme = read('theme') === 'dark' ? 'dark' : read('theme') === 'light' ? 'light' :
  window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
function apply() {
  document.documentElement.lang = language
  document.documentElement.dataset.theme = theme
}
apply()
window.addEventListener('storage', event => {
  if (event.key === 'ecomut.language') language = event.newValue === 'vi' ? 'vi' : 'en'
  else if (event.key === 'ecomut.theme') theme = event.newValue === 'dark' ? 'dark' : 'light'
  else return
  apply()
  window.dispatchEvent(new Event(change))
})
function save(key: string, value: string) {
  try { window.localStorage.setItem('ecomut.' + key, value) } catch { /* Current tab still works. */ }
  apply()
  window.dispatchEvent(new Event(change))
}
export function setLanguage(value: Language) { language = value; save('language', value) }
export function toggleTheme() { theme = theme === 'light' ? 'dark' : 'light'; save('theme', theme) }
function subscribe(notify: () => void) {
  window.addEventListener(change, notify)
  return () => window.removeEventListener(change, notify)
}
export function useLanguage() { return useSyncExternalStore(subscribe, () => language) }
export function useTheme() { return useSyncExternalStore(subscribe, () => theme) }
type Values = Record<string, string | number>
function format(text: string, values?: Values) {
  if (!values) return text
  return text.replace(/\{(\w+)\}/g, (part, key) => Object.hasOwn(values, key) ? String(values[key]) : part)
}
function english(key: string, values?: Values) { return format(key, values) }
function vi(key: string, values?: Values) {
  const text = Object.hasOwn(vietnamese, key) ? vietnamese[key] :
    Object.hasOwn(catalogVietnamese, key) ? catalogVietnamese[key] : key
  return format(text, values)
}
export function useTranslation() { return useLanguage() === 'vi' ? vi : english }
export function locale() { return language === 'vi' ? 'vi-VN' : 'en-US' }
