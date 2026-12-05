import { formatPrice } from '../src/lib/pricing'
import { locale, useTranslation } from '../src/lib/preferences';
// Coupon management page. It has 3 parts:
//   1. CreateCouponForm : form to add a new coupon
//   2. CouponRow        : one coupon in the table, with Activate/Deactivate and Delete buttons
//   3. CouponsPage      : the coupon list with paging

import { useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { api, getErrorMessage } from './api'
import { useFetch } from './useFetch'
import type { Coupon, DiscountType, NewCoupon, ShowMessage } from './types'

const ITEMS_PER_PAGE = 10

// Text shown in the "Discount" column, for example "10% off" or "$5.00 off".
function formatDiscount(coupon: Coupon): string {
  if (coupon.discountType === 'PERCENT') {
    return coupon.discountValue + '% off'
  }
  return formatPrice(coupon.discountValue)
}

function formatDate(isoText: string | null): string {
  if (isoText === null) {
    return 'Never'
  }
  const date = new Date(isoText)
  return date.toLocaleDateString(locale())
}

// Work out the status badge of a coupon (the color is a CSS class from admin.css).
function getCouponStatus(coupon: Coupon): { text: string; color: string } {
  if (!coupon.isActive) {
    return { text: 'Inactive', color: 'gray' }
  }
  if (coupon.expiresAt !== null && new Date(coupon.expiresAt) <= new Date()) {
    return { text: 'Expired', color: 'red' }
  }
  if (coupon.usageLimit !== null && coupon.usedCount >= coupon.usageLimit) {
    return { text: 'Used up', color: 'amber' }
  }
  return { text: 'Active', color: 'green' }
}

/* ---------- 1. Form to create a coupon ---------- */

interface CreateCouponFormProps {
  showMessage: ShowMessage
  onCreated: () => void // tells the list to reload after a coupon is added
}

const EMPTY_FORM = {
  code: '',
  description: '',
  discountType: 'PERCENT',
  discountValue: '',
  minimumOrderAmount: '',
  usageLimit: '',
  maximumDiscount: '',
  perCustomerLimit: '',
  expiresAt: '',
}

function CreateCouponForm(props: CreateCouponFormProps) {
  const t = useTranslation();
  const [form, setForm] = useState(EMPTY_FORM)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // One handler for every field: the input "name" tells which field changed.
  function handleFieldChange(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const fieldName = event.target.name
    const newValue = event.target.value
    setForm({ ...form, [fieldName]: newValue })
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()

    let discountType: DiscountType = 'PERCENT'
    if (form.discountType === 'FIXED') {
      discountType = 'FIXED'
    }

    const newCoupon: NewCoupon = {
      code: form.code.trim(),
      discountType: discountType,
      discountValue: Number(form.discountValue),
    }
    if (form.description.trim() !== '') {
      newCoupon.description = form.description.trim()
    }
    if (form.minimumOrderAmount !== '') {
      newCoupon.minimumOrderAmount = Number(form.minimumOrderAmount)
    }
    if (discountType === 'PERCENT' && form.maximumDiscount) newCoupon.maximumDiscount = Number(form.maximumDiscount)
    if (form.perCustomerLimit) newCoupon.perCustomerLimit = Number(form.perCustomerLimit)
    if (form.usageLimit !== '') {
      newCoupon.usageLimit = Number(form.usageLimit)
    }
    if (form.expiresAt !== '') {
      newCoupon.expiresAt = form.expiresAt
    }

    setIsSubmitting(true)
    try {
      await api.createCoupon(newCoupon)
      props.showMessage('Coupon ' + newCoupon.code.toUpperCase() + ' created', 'ok')
      setForm(EMPTY_FORM)
      props.onCreated()
    } catch (error) {
      props.showMessage(getErrorMessage(error), 'err')
    } finally {
      setIsSubmitting(false)
    }
  }

  let valueLabel = 'Discount value (%)'
  if (form.discountType === 'FIXED') {
    valueLabel = 'Discount value ($)'
  }

  return (
    <form className="adm-card adm-form" onSubmit={handleSubmit}>
      <h3>{t("New coupon")}</h3>

      <div className="adm-row wrap">
        <label>
          {t("Code")}
          <input
            name="code"
            required
            maxLength={32}
            placeholder="SUMMER10"
            value={form.code}
            onChange={handleFieldChange}
          />
        </label>
        <label>
          {t("Discount type")}
          <select name="discountType" value={form.discountType} onChange={handleFieldChange}>
            <option value="PERCENT">{t("Percentage (%)")}</option>
            <option value="FIXED">{t("Fixed amount ($)")}</option>
          </select>
        </label>
        <label>
          {t(valueLabel)}
          <input
            name="discountValue"
            type="number"
            required
            min="0.01"
            step="0.01"
            value={form.discountValue}
            onChange={handleFieldChange}
          />
        </label>
      </div>

      <div className="adm-row wrap">
        <label>
          {t("Minimum order ($)")}
          <input
            name="minimumOrderAmount"
            type="number"
            min="0"
            step="0.01"
            placeholder="0"
            value={form.minimumOrderAmount}
            onChange={handleFieldChange}
          />
        </label>
        {form.discountType === 'PERCENT' && <label>{t('Maximum discount (USD)')}<input type="number" step="0.01" min="0.01" name="maximumDiscount" value={form.maximumDiscount} onChange={handleFieldChange} /></label>}
        <label>{t('Limit per customer')}<input type="number" min="1" name="perCustomerLimit" value={form.perCustomerLimit} onChange={handleFieldChange} /></label>
        <label>
          {t("Usage limit")}
          <input
            name="usageLimit"
            type="number"
            min="1"
            step="1"
            placeholder={t("Unlimited")}
            value={form.usageLimit}
            onChange={handleFieldChange}
          />
        </label>
        <label>
          {t("Expires on")}
          <input name="expiresAt" type="date" value={form.expiresAt} onChange={handleFieldChange} />
        </label>
      </div>

      <label>
        {t("Description")}
        <input
          name="description"
          maxLength={200}
          placeholder={t("Shown to the customer when the coupon is applied")}
          value={form.description}
          onChange={handleFieldChange}
        />
      </label>

      <div className="adm-row">
        <button className="adm-btn primary" type="submit" disabled={isSubmitting}>
          {isSubmitting ? t('Creating...') : t('Create coupon')}
        </button>
      </div>
    </form>
  )
}

/* ---------- 2. One row of the coupon table ---------- */

interface CouponRowProps {
  coupon: Coupon
  showMessage: ShowMessage
  onChanged: () => void
}

function CouponRow(props: CouponRowProps) {
  const t = useTranslation();
  const coupon = props.coupon
  const status = getCouponStatus(coupon)

  async function handleToggleActive() {
    try {
      await api.updateCoupon(coupon.id, { isActive: !coupon.isActive })
      props.showMessage('Coupon ' + coupon.code + ' updated', 'ok')
      props.onChanged()
    } catch (error) {
      props.showMessage(getErrorMessage(error), 'err')
    }
  }

  async function handleDelete() {
    const isConfirmed = window.confirm('Delete coupon ' + coupon.code + '? Existing orders keep their discount.')
    if (!isConfirmed) {
      return
    }
    try {
      await api.deleteCoupon(coupon.id)
      props.showMessage('Coupon ' + coupon.code + ' deleted', 'ok')
      props.onChanged()
    } catch (error) {
      props.showMessage(getErrorMessage(error), 'err')
    }
  }

  let usageText = String(coupon.usedCount) + ' / unlimited'
  if (coupon.usageLimit !== null) {
    usageText = coupon.usedCount + ' / ' + coupon.usageLimit
  }

  let toggleText = 'Deactivate'
  if (!coupon.isActive) {
    toggleText = 'Activate'
  }

  return (
    <tr>
      <td>
        <b>{coupon.code}</b>
        <div className="adm-muted">{coupon.description}</div>
      </td>
      <td>{formatDiscount(coupon)}</td>
      <td>{formatPrice(coupon.minimumOrderAmount)}</td>
      <td>{usageText}</td>
      <td>{formatDate(coupon.expiresAt)}</td>
      <td>
        <span className={'adm-badge ' + status.color}>{t(status.text)}</span>
      </td>
      <td>
        <div className="adm-actions">
          <button className="adm-btn sm" type="button" onClick={handleToggleActive}>
            {t(toggleText)}
          </button>
          <button className="adm-btn sm danger" type="button" onClick={handleDelete}>
            {t("Delete")}
          </button>
        </div>
      </td>
    </tr>
  )
}

/* ---------- 3. Coupon list ---------- */

interface CouponsPageProps {
  showMessage: ShowMessage
}

export default function CouponsPage(props: CouponsPageProps) {
  const t = useTranslation();
  const [currentPage, setCurrentPage] = useState(1)

  function loadCoupons() {
    return api.listCoupons({ page: currentPage, limit: ITEMS_PER_PAGE })
  }
  const { data, error, loading, reload } = useFetch(loadCoupons, [currentPage])

  function handlePreviousPage() {
    setCurrentPage(currentPage - 1)
  }

  function handleNextPage() {
    setCurrentPage(currentPage + 1)
  }

  // After a delete, the current page may be empty: go back one page.
  function handleCouponChanged() {
    const isLastItemOfPage = data !== null && data.items.length === 1 && currentPage > 1
    if (isLastItemOfPage) {
      setCurrentPage(currentPage - 1)
      return
    }
    reload()
  }

  let totalPages = 1
  if (data) {
    totalPages = Math.max(1, Math.ceil(data.total / ITEMS_PER_PAGE))
  }

  return (
    <>
      <CreateCouponForm showMessage={props.showMessage} onCreated={reload} />

      <div className="adm-card">
        <h3>{t("Coupons")}</h3>
        {loading && <p className="adm-muted">{t("Loading...")}</p>}
        {error && <p className="adm-err">{t(error.message)}</p>}

        {data && (
          <>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>{t("Code")}</th>
                  <th>{t("Discount")}</th>
                  <th>{t("Min order")}</th>
                  <th>{t("Used")}</th>
                  <th>{t("Expires")}</th>
                  <th>{t("Status")}</th>
                  <th>{t("Actions")}</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map(function renderCoupon(coupon) {
                  return (
                    <CouponRow
                      key={coupon.id}
                      coupon={coupon}
                      showMessage={props.showMessage}
                      onChanged={handleCouponChanged}
                    />
                  )
                })}
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={7} className="adm-muted">
                      {t("No coupons yet.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="adm-row">
              <button className="adm-btn sm" disabled={currentPage <= 1} onClick={handlePreviousPage}>
                {t("Previous")}
              </button>
              <span className="adm-muted">
                {t("Page")} {currentPage}/{totalPages} ({data.total} {t("coupons)")}
              </span>
              <button className="adm-btn sm" disabled={currentPage >= totalPages} onClick={handleNextPage}>
                {t("Next")}
              </button>
            </div>
          </>
        )}
      </div>
    </>
  )
}