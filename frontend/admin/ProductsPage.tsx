import { mediaUrl } from '../src/lib/media'
import { formatPrice } from '../src/lib/pricing'
import { useTranslation } from '../src/lib/preferences';
// Product management page. It has 3 parts:
//   1. ProductForm   : form to add / edit a product (including multi-image URLs + initial SKU variant on create)
//   2. VariantsPanel : table of a product's variants (price, stock...)
//   3. ProductsPage  : the product list, which puts the two parts above together

import { useState } from 'react'
import type { FormEvent } from 'react'
import { preparePhoto } from '../src/lib/photo'
import { api, getErrorMessage, sendRequest } from './api'
import { useFetch } from './useFetch'
import type { Attributes, Money, ProductChanges, ProductSummary, ShowMessage, Variant } from './types'

const OFFICIAL_CATEGORIES = [
  'Gaming Mice',
  'Keyboards',
  'Mousepads',
  'Mouse Accessories',
  'Headsets',
  'Ergonomic Chairs',
  'Laptops',
]

/* ---------- Small helpers for display ---------- */

function formatMoney(money: Money): string {
  return formatPrice(money.amount)
}

// { size: "M", color: "Black" } -> "size=M, color=Black"
function attributesToText(attributes: Attributes): string {
  const parts: string[] = []
  for (const name in attributes) {
    parts.push(name + '=' + attributes[name])
  }
  return parts.join(', ')
}

// "size=M, color=Black" -> { size: "M", color: "Black" }
function textToAttributes(text: string): Attributes {
  const attributes: Attributes = {}
  const pairs = text.split(',')

  for (const pair of pairs) {
    const equalSignIndex = pair.indexOf('=')
    if (equalSignIndex === -1) {
      continue
    }
    const name = pair.slice(0, equalSignIndex).trim()
    const value = pair.slice(equalSignIndex + 1).trim()
    if (name !== '') {
      attributes[name] = value
    }
  }
  return attributes
}

function parseImageLinks(raw: string): string[] {
  return raw
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
}

/* ---------- 1. Add / edit product form ---------- */

interface ProductFormProps {
  productToEdit: ProductSummary | null // null means we are adding a new product
  onSave: (changes: ProductChanges) => void
  onCancel: () => void
}

function ProductForm(props: ProductFormProps) {
  const t = useTranslation();
  const editing = props.productToEdit

  const [name, setName] = useState(editing ? editing.name : '')
  const [brand, setBrand] = useState(editing?.brand ?? '')
  const [subtitle, setSubtitle] = useState(editing?.subtitle ?? '')
  const [category, setCategory] = useState(editing ? editing.category : 'Gaming Mice')
  const [description, setDescription] = useState('')
  const [imagesText, setImagesText] = useState(
    editing && editing.images.length > 0 ? editing.images.join('\n') : '',
  )
  const [articles, setArticles] = useState(editing?.externalReviews || [])
  const [uploading, setUploading] = useState(false)
  const [uploadError, setUploadError] = useState('')
  async function uploadFile(file?: File) {
    if (!file) return
    setUploading(true)
    setUploadError('')
    try {
      const photo = await preparePhoto(file)
      const saved = await sendRequest<{ url: string }>('POST', '/admin/product-photos', { photo })
      setImagesText(value => [value.trim(), saved.url].filter(Boolean).join('\n'))
    } catch (error) { setUploadError(getErrorMessage(error)) }
    finally { setUploading(false) }
  }
  const [featured, setFeatured] = useState(Boolean(editing?.featured))

  // Initial variant fields when creating a brand-new product so it is immediately purchasable on the storefront
  const [initSku, setInitSku] = useState('')
  const [initAttrs, setInitAttrs] = useState('color=Black')
  const [initPrice, setInitPrice] = useState('99.99')
  const [initStock, setInitStock] = useState('15')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()

    if (uploading) return
    const changes: ProductChanges = {
      name: name.trim(),
      brand: brand.trim(),
      subtitle: subtitle.trim(),
      category: category.trim(),
      featured,
      images: parseImageLinks(imagesText),
      externalReviews: articles,
    }

    if (description !== '') {
      changes.description = description
    }

    if (!editing && initSku.trim() !== '') {
      changes.variants = [
        {
          sku: initSku.trim(),
          attributes: textToAttributes(initAttrs),
          price: { amount: Number(initPrice), currency: 'USD' },
          stock: Number(initStock),
        },
      ]
    }

    props.onSave(changes)
  }

  const title = editing ? 'Edit product' : 'Add new storefront product'
  const descriptionHint = editing
    ? 'Leave empty to keep the current description'
    : 'Detailed product overview and highlights...'

  return (
    <form className="adm-card adm-form" onSubmit={handleSubmit}>
      <h3>{title}</h3>

      <div className="adm-row wrap">
        <label style={{ flex: '2 1 240px' }}>
          {t("Product Name *")}
          <input
            required
            maxLength={200}
            placeholder={t("e.g. Wooting 80HE Rapid Trigger")}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>

        <label style={{ flex: '1 1 160px' }}>
          {t("Brand")}
          <input
            placeholder={t("e.g. Wooting, ATK, Pulsar")}
            value={brand}
            onChange={(event) => setBrand(event.target.value)}
          />
        </label>

        <label style={{ flex: '1 1 180px' }}>
          {t("Category *")}
          <input
            required
            list="adm-official-categories"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          />
          <datalist id="adm-official-categories">
            {OFFICIAL_CATEGORIES.map((cat) => (
              <option key={cat} value={cat} />
            ))}
          </datalist>
        </label>
      </div>

      <label>
        {t("Short Spec Subtitle (shown on catalog card)")}
        <input
          placeholder={t("e.g. Wireless Symmetrical Esports Mouse · 8K Dongle · 47g")}
          value={subtitle}
          onChange={(event) => setSubtitle(event.target.value)}
        />
      </label>

      <label>
        {t("Description")}
        <textarea
          rows={3}
          value={description}
          placeholder={descriptionHint}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>

      <label>
        {t("Upload product photo")}
        <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={e => void uploadFile(e.target.files?.[0])} />
      </label>
      {uploading && <p role="status">{t('Saving…')}</p>}
      {uploadError && <p role="alert">{t(uploadError)}</p>}
      <label>
        {t("Gallery image paths")}
        <textarea
          rows={3}
          placeholder='/cdn/products/…'
          value={imagesText}
          onChange={(event) => setImagesText(event.target.value)}
        />
      </label>

      <fieldset><legend>{t('Independent reviews')}</legend>
        {articles.map((article, i) => <div className="adm-row wrap" key={i}>
          <input aria-label={t('Article title')} placeholder={t('Article title')} required maxLength={160} value={article.title} onChange={e => setArticles(articles.map((a,j) => j===i ? {...a,title:e.target.value} : a))} />
          <input aria-label="URL" type="url" placeholder="https://" required pattern="https://.+" value={article.url} onChange={e => setArticles(articles.map((a,j) => j===i ? {...a,url:e.target.value} : a))} />
          <button type="button" className="adm-btn sm" onClick={() => setArticles(articles.filter((_,j) => j!==i))}>{t('Remove')}</button>
        </div>)}
        <button disabled={articles.length >= 8} className="adm-btn sm" type="button" onClick={() => setArticles([...articles,{title:'',url:''}])}>{t('Add article')}</button>
      </fieldset>
      <label style={{ flexDirection: 'row', alignItems: 'center', gap: '8px' }}>
        <input
          type="checkbox"
          checked={featured}
          onChange={(event) => setFeatured(event.target.checked)}
          style={{ width: 'auto' }}
        />
        {t("Mark as featured in the catalog")}
      </label>

      {!editing && (
        <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '12px', marginTop: '4px' }}>
          <strong style={{ fontSize: '13px', display: 'block', marginBottom: '8px' }}>
            {t("Initial SKU Variant (optional — makes product immediately purchasable)")}
          </strong>
          <div className="adm-row wrap">
            <input
              placeholder={t("SKU (e.g. GM-NEW-01)")}
              value={initSku}
              onChange={(event) => setInitSku(event.target.value)}
            />
            <input
              placeholder="color=Black, edition=8K"
              value={initAttrs}
              onChange={(event) => setInitAttrs(event.target.value)}
            />
            <input
              type="number"
              min="0.01"
              step="0.01"
              placeholder={t("Price USD")}
              value={initPrice}
              onChange={(event) => setInitPrice(event.target.value)}
            />
            <input
              type="number"
              min="0"
              step="1"
              placeholder={t("Stock")}
              value={initStock}
              onChange={(event) => setInitStock(event.target.value)}
            />
          </div>
        </div>
      )}

      <div className="adm-row">
        <button className="adm-btn primary" type="submit">
          {t("Save Product")}
        </button>
        <button className="adm-btn" type="button" onClick={props.onCancel}>
          {t("Cancel")}
        </button>
      </div>
    </form>
  )
}

/* ---------- 2. Variants table of one product ---------- */

interface VariantsPanelProps {
  product: ProductSummary
  showMessage: ShowMessage
}

function VariantsPanel(props: VariantsPanelProps) {
  const t = useTranslation();
  const productId = props.product.id
  const { data: variants, error, loading, reload } = useFetch(
    () => api.listVariants(productId),
    [productId],
  )

  const [newSku, setNewSku] = useState('')
  const [newAttributesText, setNewAttributesText] = useState('')
  const [newPrice, setNewPrice] = useState('')
  const [newStock, setNewStock] = useState('')

  // Styled modals replacing native browser prompt()/confirm() dialogs (Sprint 2 UX refinement)
  const [setStockVariant, setSetStockVariant] = useState<Variant | null>(null)
  const [setStockInput, setSetStockInput] = useState('')
  const [adjustVariant, setAdjustVariant] = useState<Variant | null>(null)
  const [adjustInput, setAdjustInput] = useState('10')
  const [deleteVariantTarget, setDeleteVariantTarget] = useState<Variant | null>(null)
  const [modalBusy, setModalBusy] = useState(false)

  async function runAction(action: () => Promise<unknown>, successMessage: string) {
    try {
      await action()
      props.showMessage(successMessage, 'ok')
      reload()
    } catch (actionError) {
      props.showMessage(getErrorMessage(actionError), 'err')
    }
  }

  async function handleAddVariant(event: FormEvent) {
    event.preventDefault()

    await runAction(async () => {
      await api.createVariant(productId, {
        sku: newSku.trim(),
        attributes: textToAttributes(newAttributesText),
        price: { amount: Number(newPrice), currency: 'USD' },
        stock: Number(newStock),
      })
      setNewSku('')
      setNewAttributesText('')
      setNewPrice('')
      setNewStock('')
    }, 'Variant added')
  }

  function handleOpenSetStock(variant: Variant) {
    setSetStockVariant(variant)
    setSetStockInput(String(variant.stock))
  }

  async function handleConfirmSetStock(event: FormEvent) {
    event.preventDefault()
    if (!setStockVariant) return
    const newStockNumber = Number(setStockInput)
    if (setStockInput.trim() === '' || !Number.isInteger(newStockNumber) || newStockNumber < 0) {
      props.showMessage('Stock must be a non-negative whole number', 'err')
      return
    }
    setModalBusy(true)
    try {
      await api.updateStock(productId, setStockVariant.id, { stock: newStockNumber })
      props.showMessage(`Stock for ${setStockVariant.sku} set to ${newStockNumber}`, 'ok')
      setSetStockVariant(null)
      reload()
    } catch (actionError) {
      props.showMessage(getErrorMessage(actionError), 'err')
    } finally {
      setModalBusy(false)
    }
  }

  function handleOpenAdjustStock(variant: Variant) {
    setAdjustVariant(variant)
    setAdjustInput('10')
  }

  async function handleConfirmAdjustStock(event: FormEvent) {
    event.preventDefault()
    if (!adjustVariant) return
    const adjustment = Number(adjustInput)
    if (adjustInput.trim() === '' || !Number.isInteger(adjustment) || adjustment === 0) {
      props.showMessage('Enter a non-zero whole number (e.g., +10 or -5)', 'err')
      return
    }
    if (adjustVariant.stock + adjustment < 0) {
      props.showMessage(
        `Cannot reduce stock below 0 (current stock: ${adjustVariant.stock})`,
        'err',
      )
      return
    }
    setModalBusy(true)
    try {
      await api.updateStock(productId, adjustVariant.id, { adjustment })
      const sign = adjustment > 0 ? `+${adjustment}` : String(adjustment)
      props.showMessage(`Stock for ${adjustVariant.sku} adjusted (${sign})`, 'ok')
      setAdjustVariant(null)
      reload()
    } catch (actionError) {
      props.showMessage(getErrorMessage(actionError), 'err')
    } finally {
      setModalBusy(false)
    }
  }

  async function handleToggleArchive(variant: Variant) {
    await runAction(
      () => api.updateVariant(productId, variant.id, { isArchived: !variant.isArchived }),
      'Variant updated',
    )
  }

  async function handleConfirmDeleteVariant() {
    if (!deleteVariantTarget) return
    setModalBusy(true)
    try {
      await api.deleteVariant(productId, deleteVariantTarget.id)
      props.showMessage(`Variant ${deleteVariantTarget.sku} deleted or archived`, 'ok')
      setDeleteVariantTarget(null)
      reload()
    } catch (actionError) {
      props.showMessage(getErrorMessage(actionError), 'err')
    } finally {
      setModalBusy(false)
    }
  }

  const parsedDelta = Number(adjustInput)
  const adjustPreview =
    adjustVariant && adjustInput.trim() !== '' && Number.isInteger(parsedDelta)
      ? adjustVariant.stock + parsedDelta
      : null

  return (
    <div className="adm-card">
      <h3>{t("Variants of “")}{props.product.name}{t("”")}</h3>

      {loading && <p className="adm-muted">{t("Loading...")}</p>}
      {error && <p className="adm-err">{t(error.message)}</p>}

      {variants && (
        <table className="adm-table">
          <thead>
            <tr>
              <th>SKU</th>
              <th>{t("Attributes")}</th>
              <th>{t("Price")}</th>
              <th>{t("Stock")}</th>
              <th>{t("Status")}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {variants.map((variant) => (
              <tr key={variant.id}>
                <td>{variant.sku}</td>
                <td>{attributesToText(variant.attributes)}</td>
                <td>{formatMoney(variant.price)}</td>
                <td className={variant.stock === 0 ? 'adm-err' : ''}>{variant.stock}</td>
                <td>{variant.isArchived ? t('Archived') : t('On sale')}</td>
                <td className="adm-actions">
                  <button className="adm-btn sm" onClick={() => handleOpenSetStock(variant)}>
                    {t("Set stock")}
                  </button>
                  <button className="adm-btn sm" onClick={() => handleOpenAdjustStock(variant)}>
                    {t("+/- Stock")}
                  </button>
                  <button className="adm-btn sm" onClick={() => handleToggleArchive(variant)}>
                    {variant.isArchived ? t('Unarchive') : t('Archive')}
                  </button>
                  <button
                    className="adm-btn sm danger"
                    onClick={() => setDeleteVariantTarget(variant)}
                  >
                    {t("Delete")}
                  </button>
                </td>
              </tr>
            ))}
            {variants.length === 0 && (
              <tr>
                <td colSpan={6} className="adm-muted">
                  {t("No variants yet.")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      {/* Form to add a new variant */}
      <form className="adm-row wrap" onSubmit={handleAddVariant}>
        <input
          required
          placeholder="SKU"
          value={newSku}
          onChange={(event) => setNewSku(event.target.value)}
        />
        <input
          placeholder="color=Black, edition=8K"
          value={newAttributesText}
          onChange={(event) => setNewAttributesText(event.target.value)}
        />
        <input
          required
          type="number"
          min="0.01"
          step="0.01"
          placeholder={t("Price (USD)")}
          value={newPrice}
          onChange={(event) => setNewPrice(event.target.value)}
        />
        <input
          required
          type="number"
          min="0"
          step="1"
          placeholder={t("Stock")}
          value={newStock}
          onChange={(event) => setNewStock(event.target.value)}
        />
        <button className="adm-btn primary" type="submit">
          {t("+ Add variant")}
        </button>
      </form>

      {/* Modal 1: Set Exact Stock */}
      {setStockVariant && (
        <div
          className="adm-modal-backdrop"
          onClick={() => !modalBusy && setSetStockVariant(null)}
        >
          <form
            className="adm-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmSetStock}
          >
            <div className="adm-modal-header">
              <h3>{t("Set Exact Stock —")} {setStockVariant.sku}</h3>
              <button
                type="button"
                className="adm-modal-close"
                disabled={modalBusy}
                onClick={() => setSetStockVariant(null)}
              >
                ✕
              </button>
            </div>
            <div className="adm-modal-body">
              <p style={{ margin: 0 }}>
                {t("Current catalog inventory:")} <strong>{setStockVariant.stock}</strong> {t("unit(s). Enter the exact physical count to set atomically.")}
              </p>
              <label className="adm-form">
                <span>{t("New Stock Count (integer ≥ 0)")}</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  required
                  autoFocus
                  disabled={modalBusy}
                  value={setStockInput}
                  onChange={(e) => setSetStockInput(e.target.value)}
                />
              </label>
            </div>
            <div className="adm-modal-footer">
              <button
                type="button"
                className="adm-btn"
                disabled={modalBusy}
                onClick={() => setSetStockVariant(null)}
              >
                {t("Cancel")}
              </button>
              <button type="submit" className="adm-btn primary" disabled={modalBusy}>
                {modalBusy ? t('Saving...') : t('Update Stock')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 2: Atomic +/- Stock Delta Adjustment */}
      {adjustVariant && (
        <div
          className="adm-modal-backdrop"
          onClick={() => !modalBusy && setAdjustVariant(null)}
        >
          <form
            className="adm-modal"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmAdjustStock}
          >
            <div className="adm-modal-header">
              <h3>{t("Adjust Stock (+/-) —")} {adjustVariant.sku}</h3>
              <button
                type="button"
                className="adm-modal-close"
                disabled={modalBusy}
                onClick={() => setAdjustVariant(null)}
              >
                ✕
              </button>
            </div>
            <div className="adm-modal-body">
              <p style={{ margin: 0 }}>
                {t("Applies an atomic delta (")}<code>$inc</code>{t(") guarded against negative inventory.")}
              </p>
              <div className="adm-chip-row">
                {[-10, -5, -1, 1, 5, 10, 20].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={
                      'adm-chip' + (String(preset) === adjustInput.trim() ? ' active' : '')
                    }
                    disabled={modalBusy}
                    onClick={() => setAdjustInput(String(preset))}
                  >
                    {preset > 0 ? `+${preset}` : preset}
                  </button>
                ))}
              </div>
              <label className="adm-form">
                <span>{t("Delta Quantity (positive to restock, negative to deduct)")}</span>
                <input
                  type="number"
                  step="1"
                  required
                  autoFocus
                  disabled={modalBusy}
                  value={adjustInput}
                  onChange={(e) => setAdjustInput(e.target.value)}
                />
              </label>
              <p style={{ margin: 0, fontSize: '13px' }}>
                {t("Current:")} <strong>{adjustVariant.stock}</strong> {t("→ Resulting:")}{' '}
                <strong
                  className={
                    adjustPreview !== null && adjustPreview < 0 ? 'adm-err' : undefined
                  }
                >
                  {adjustPreview !== null ? adjustPreview : '—'}
                </strong>
              </p>
            </div>
            <div className="adm-modal-footer">
              <button
                type="button"
                className="adm-btn"
                disabled={modalBusy}
                onClick={() => setAdjustVariant(null)}
              >
                {t("Cancel")}
              </button>
              <button
                type="submit"
                className="adm-btn primary"
                disabled={modalBusy || (adjustPreview !== null && adjustPreview < 0)}
              >
                {modalBusy ? t('Applying...') : t('Apply Adjustment')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal 3: Delete / Safe-Archive Variant Confirmation */}
      {deleteVariantTarget && (
        <div
          className="adm-modal-backdrop"
          onClick={() => !modalBusy && setDeleteVariantTarget(null)}
        >
          <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <h3>{t("Delete Variant")} {deleteVariantTarget.sku}?</h3>
              <button
                type="button"
                className="adm-modal-close"
                disabled={modalBusy}
                onClick={() => setDeleteVariantTarget(null)}
              >
                ✕
              </button>
            </div>
            <div className="adm-modal-body">
              <p style={{ margin: 0 }}>
                <strong>{t("Referential Integrity Guard:")}</strong> {t("If this SKU has never been ordered, it will be permanently deleted (")}<code>HTTP 204</code>{t("). If referenced by historical orders, it will be safely soft-archived (")}<code>HTTP 200</code>{t(") to preserve audit history.")}
              </p>
            </div>
            <div className="adm-modal-footer">
              <button
                type="button"
                className="adm-btn"
                disabled={modalBusy}
                onClick={() => setDeleteVariantTarget(null)}
              >
                {t("Keep Variant")}
              </button>
              <button
                type="button"
                className="adm-btn danger"
                disabled={modalBusy}
                onClick={handleConfirmDeleteVariant}
              >
                {modalBusy ? t('Processing...') : t('Confirm Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

/* ---------- 3. Product list page ---------- */

interface ProductsPageProps {
  showMessage: ShowMessage
}

export default function ProductsPage(props: ProductsPageProps) {
  const t = useTranslation();
  const ITEMS_PER_PAGE = 10

  const [searchText, setSearchText] = useState('')
  const [archivedFilter, setArchivedFilter] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

  const [formMode, setFormMode] = useState<'new' | ProductSummary | null>(null)
  const [productWithOpenVariants, setProductWithOpenVariants] = useState<ProductSummary | null>(null)
  const [deleteProductTarget, setDeleteProductTarget] = useState<ProductSummary | null>(null)
  const [deletingProduct, setDeletingProduct] = useState(false)

  const { data, error, loading, reload } = useFetch(
    () =>
      api.listProducts({
        q: searchText,
        isArchived: archivedFilter,
        page: currentPage,
        limit: ITEMS_PER_PAGE,
      }),
    [searchText, archivedFilter, currentPage],
  )

  function handleSearchChange(newText: string) {
    setSearchText(newText)
    setCurrentPage(1)
  }

  function handleFilterChange(newFilter: string) {
    setArchivedFilter(newFilter)
    setCurrentPage(1)
  }

  async function handleSaveProduct(changes: ProductChanges) {
    try {
      if (formMode === 'new') {
        await api.createProduct(changes)
      } else if (formMode !== null) {
        await api.updateProduct(formMode.id, changes)
      }
      props.showMessage('Product saved', 'ok')
      setFormMode(null)
      reload()
    } catch (saveError) {
      props.showMessage(getErrorMessage(saveError), 'err')
    }
  }

  async function handleToggleArchive(product: ProductSummary) {
    try {
      await api.updateProduct(product.id, { isArchived: !product.isArchived })
      reload()
    } catch (toggleError) {
      props.showMessage(getErrorMessage(toggleError), 'err')
    }
  }

  async function handleConfirmDeleteProduct() {
    if (!deleteProductTarget) return
    setDeletingProduct(true)
    try {
      await api.deleteProduct(deleteProductTarget.id)
      props.showMessage(`"${deleteProductTarget.name}" deleted or safely archived`, 'ok')
      setDeleteProductTarget(null)
      setProductWithOpenVariants(null)
      reload()
    } catch (deleteError) {
      props.showMessage(getErrorMessage(deleteError), 'err')
    } finally {
      setDeletingProduct(false)
    }
  }

  function handleToggleVariants(product: ProductSummary) {
    if (productWithOpenVariants !== null && productWithOpenVariants.id === product.id) {
      setProductWithOpenVariants(null)
    } else {
      setProductWithOpenVariants(product)
    }
  }

  let totalPages = 1
  if (data) {
    totalPages = Math.max(1, Math.ceil(data.total / ITEMS_PER_PAGE))
  }

  let productForm = null
  if (formMode !== null) {
    let productToEdit: ProductSummary | null = null
    let formKey = 'new'
    if (formMode !== 'new') {
      productToEdit = formMode
      formKey = formMode.id
    }
    productForm = (
      <ProductForm
        key={formKey}
        productToEdit={productToEdit}
        onSave={handleSaveProduct}
        onCancel={() => setFormMode(null)}
      />
    )
  }

  return (
    <>
      <div className="adm-row wrap">
        <input
          placeholder={t("Search by product name, brand, or category...")}
          value={searchText}
          onChange={(event) => handleSearchChange(event.target.value)}
        />
        <select value={archivedFilter} onChange={(event) => handleFilterChange(event.target.value)}>
          <option value="">{t("All")}</option>
          <option value="false">{t("On sale")}</option>
          <option value="true">{t("Archived")}</option>
        </select>
        <button className="adm-btn primary" onClick={() => setFormMode('new')}>
          {t("+ Add product")}
        </button>
      </div>

      {productForm}

      <div className="adm-card">
        {loading && <p className="adm-muted">{t("Loading...")}</p>}
        {error && <p className="adm-err">{t(error.message)}</p>}

        {data && (
          <>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>{t("Product")}</th>
                  <th>{t("Brand")}</th>
                  <th>{t("Category")}</th><th>{t("Price range")}</th><th>{t("Stock")}</th>
                  <th>{t("Status")}</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {product.images?.[0] && (
                          <img
                            src={mediaUrl(product.images[0])}
                            alt=""
                            style={{
                              width: '38px',
                              height: '38px',
                              objectFit: 'contain',
                              borderRadius: '8px',
                              background: '#f8fafc',
                              border: '1px solid #e2e8f0',
                              padding: '2px',
                            }}
                          />
                        )}
                        <span>{product.name}</span>
                      </div>
                    </td>
                    <td>{product.brand || '—'}</td>
                    <td>{t(product.category)}</td>
                    <td>{product.priceMin != null ? formatPrice(product.priceMin) : '—'}{product.priceMax != null && product.priceMax !== product.priceMin ? ' – ' + formatPrice(product.priceMax) : ''}</td>
                    <td><span className={(product.stock ?? 0) < 5 || product.emptyVariant ? 'adm-badge red' : ''}>{product.stock ?? '—'}</span></td>
                    <td>
                      <span className={product.isArchived ? 'adm-badge gray' : 'adm-badge green'}>
                        {product.isArchived ? t('Archived') : t('On sale')}
                      </span>
                    </td>
                    <td className="adm-actions">
                      <button className="adm-btn sm" onClick={() => handleToggleVariants(product)}>
                        {t("Variants")}
                      </button>
                      <button className="adm-btn sm" onClick={() => setFormMode(product)}>
                        {t("Edit")}
                      </button>
                      <button className="adm-btn sm" onClick={() => handleToggleArchive(product)}>
                        {product.isArchived ? t('Unarchive') : t('Archive')}
                      </button>
                      <button
                        className="adm-btn sm danger"
                        onClick={() => setDeleteProductTarget(product)}
                      >
                        {t("Delete")}
                      </button>
                    </td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="adm-muted">
                      {t("No products found.")}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className="adm-row">
              <button
                className="adm-btn sm"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage(currentPage - 1)}
              >
                {t("Previous")}
              </button>
              <span className="adm-muted">
                {t("Page")} {currentPage}/{totalPages} ({data.total} {t("products)")}
              </span>
              <button
                className="adm-btn sm"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage(currentPage + 1)}
              >
                {t("Next")}
              </button>
            </div>
          </>
        )}
      </div>

      {productWithOpenVariants && (
        <VariantsPanel
          key={productWithOpenVariants.id}
          product={productWithOpenVariants}
          showMessage={props.showMessage}
        />
      )}

      {/* Modal: Delete / Soft-Archive Product Confirmation (UC8 Referential Integrity) */}
      {deleteProductTarget && (
        <div
          className="adm-modal-backdrop"
          onClick={() => !deletingProduct && setDeleteProductTarget(null)}
        >
          <div className="adm-modal" onClick={(e) => e.stopPropagation()}>
            <div className="adm-modal-header">
              <h3>{t("Delete “")}{deleteProductTarget.name}{t("”?")}</h3>
              <button
                type="button"
                className="adm-modal-close"
                disabled={deletingProduct}
                onClick={() => setDeleteProductTarget(null)}
              >
                ✕
              </button>
            </div>
            <div className="adm-modal-body">
              <p style={{ margin: 0 }}>
                <strong>{t("Referential Integrity Rule (C11):")}</strong> {t("Unreferenced products and their variants are physically deleted (")}<code>HTTP 204</code>{t("). Products referenced in any historical customer order are automatically soft-archived (")}<code>HTTP 200</code>{t(") instead so order snapshots remain intact.")}
              </p>
            </div>
            <div className="adm-modal-footer">
              <button
                type="button"
                className="adm-btn"
                disabled={deletingProduct}
                onClick={() => setDeleteProductTarget(null)}
              >
                {t("Cancel")}
              </button>
              <button
                type="button"
                className="adm-btn danger"
                disabled={deletingProduct}
                onClick={handleConfirmDeleteProduct}
              >
                {deletingProduct ? t('Processing...') : t('Confirm Delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
