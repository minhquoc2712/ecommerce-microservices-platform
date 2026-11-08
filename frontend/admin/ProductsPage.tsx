// Product management page. It has 3 parts:
//   1. ProductForm   : form to add / edit a product (including multi-image URLs + initial SKU variant on create)
//   2. VariantsPanel : table of a product's variants (price, stock...)
//   3. ProductsPage  : the product list, which puts the two parts above together

import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, getErrorMessage } from './api'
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
  return '$' + money.amount.toFixed(2)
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
  const editing = props.productToEdit

  const [name, setName] = useState(editing ? editing.name : '')
  const [brand, setBrand] = useState(editing?.brand ?? '')
  const [subtitle, setSubtitle] = useState(editing?.subtitle ?? '')
  const [category, setCategory] = useState(editing ? editing.category : 'Gaming Mice')
  const [description, setDescription] = useState('')
  const [imagesText, setImagesText] = useState(
    editing && editing.images.length > 0 ? editing.images.join('\n') : '',
  )
  const [featured, setFeatured] = useState(Boolean(editing?.featured))

  // Initial variant fields when creating a brand-new product so it is immediately purchasable on the storefront
  const [initSku, setInitSku] = useState('')
  const [initAttrs, setInitAttrs] = useState('color=Black')
  const [initPrice, setInitPrice] = useState('99.99')
  const [initStock, setInitStock] = useState('15')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()

    const changes: ProductChanges = {
      name: name.trim(),
      brand: brand.trim(),
      subtitle: subtitle.trim(),
      category: category.trim(),
      featured,
      images: parseImageLinks(imagesText),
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
          Product Name *
          <input
            required
            maxLength={200}
            placeholder="e.g. Wooting 80HE Rapid Trigger"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </label>

        <label style={{ flex: '1 1 160px' }}>
          Brand
          <input
            placeholder="e.g. Wooting, ATK, Pulsar"
            value={brand}
            onChange={(event) => setBrand(event.target.value)}
          />
        </label>

        <label style={{ flex: '1 1 180px' }}>
          Category *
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
        Short Spec Subtitle (shown on catalog card)
        <input
          placeholder="e.g. Wireless Symmetrical Esports Mouse · 8K Dongle · 47g"
          value={subtitle}
          onChange={(event) => setSubtitle(event.target.value)}
        />
      </label>

      <label>
        Description
        <textarea
          rows={3}
          value={description}
          placeholder={descriptionHint}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>

      <label>
        Gallery Image URLs (one https:// link per line)
        <textarea
          rows={3}
          placeholder={'https://cdn.shopify.com/...\nhttps://cdn.shopify.com/...'}
          value={imagesText}
          onChange={(event) => setImagesText(event.target.value)}
        />
      </label>

      <label style={{ flexDirection: 'row', alignItems: 'center', gap: '8px' }}>
        <input
          type="checkbox"
          checked={featured}
          onChange={(event) => setFeatured(event.target.checked)}
          style={{ width: 'auto' }}
        />
        Feature in &ldquo;Best-Selling Gear&rdquo; on Storefront Home
      </label>

      {!editing && (
        <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '12px', marginTop: '4px' }}>
          <strong style={{ fontSize: '13px', display: 'block', marginBottom: '8px' }}>
            Initial SKU Variant (optional — makes product immediately purchasable)
          </strong>
          <div className="adm-row wrap">
            <input
              placeholder="SKU (e.g. GM-NEW-01)"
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
              placeholder="Price USD"
              value={initPrice}
              onChange={(event) => setInitPrice(event.target.value)}
            />
            <input
              type="number"
              min="0"
              step="1"
              placeholder="Stock"
              value={initStock}
              onChange={(event) => setInitStock(event.target.value)}
            />
          </div>
        </div>
      )}

      <div className="adm-row">
        <button className="adm-btn primary" type="submit">
          Save Product
        </button>
        <button className="adm-btn" type="button" onClick={props.onCancel}>
          Cancel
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
  const productId = props.product.id
  const { data: variants, error, loading, reload } = useFetch(
    () => api.listVariants(productId),
    [productId],
  )

  const [newSku, setNewSku] = useState('')
  const [newAttributesText, setNewAttributesText] = useState('')
  const [newPrice, setNewPrice] = useState('')
  const [newStock, setNewStock] = useState('')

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

  async function handleSetStock(variant: Variant) {
    const answer = prompt('New stock for ' + variant.sku + ':', String(variant.stock))
    if (answer === null || answer.trim() === '') {
      return
    }
    const newStockNumber = Number(answer)
    if (!Number.isInteger(newStockNumber) || newStockNumber < 0) {
      props.showMessage('Stock must be a non-negative whole number', 'err')
      return
    }
    await runAction(
      () => api.updateStock(productId, variant.id, { stock: newStockNumber }),
      'Stock updated',
    )
  }

  async function handleAdjustStock(variant: Variant) {
    const answer = prompt(
      'Add or subtract stock for ' + variant.sku + ' (for example 20 or -5):',
      '10',
    )
    if (answer === null || answer.trim() === '') {
      return
    }
    const adjustment = Number(answer)
    if (!Number.isInteger(adjustment) || adjustment === 0) {
      props.showMessage('Enter a whole number other than 0', 'err')
      return
    }
    await runAction(
      () => api.updateStock(productId, variant.id, { adjustment: adjustment }),
      'Stock adjusted',
    )
  }

  async function handleToggleArchive(variant: Variant) {
    await runAction(
      () => api.updateVariant(productId, variant.id, { isArchived: !variant.isArchived }),
      'Variant updated',
    )
  }

  async function handleDeleteVariant(variant: Variant) {
    const confirmed = confirm('Delete variant ' + variant.sku + '?')
    if (!confirmed) {
      return
    }
    await runAction(() => api.deleteVariant(productId, variant.id), 'Variant deleted')
  }

  return (
    <div className="adm-card">
      <h3>Variants of &ldquo;{props.product.name}&rdquo;</h3>

      {loading && <p className="adm-muted">Loading...</p>}
      {error && <p className="adm-err">{error.message}</p>}

      {variants && (
        <table className="adm-table">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Attributes</th>
              <th>Price</th>
              <th>Stock</th>
              <th>Status</th>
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
                <td>{variant.isArchived ? 'Archived' : 'On sale'}</td>
                <td className="adm-actions">
                  <button className="adm-btn sm" onClick={() => handleSetStock(variant)}>
                    Set stock
                  </button>
                  <button className="adm-btn sm" onClick={() => handleAdjustStock(variant)}>
                    +/- Stock
                  </button>
                  <button className="adm-btn sm" onClick={() => handleToggleArchive(variant)}>
                    {variant.isArchived ? 'Unarchive' : 'Archive'}
                  </button>
                  <button className="adm-btn sm danger" onClick={() => handleDeleteVariant(variant)}>
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {variants.length === 0 && (
              <tr>
                <td colSpan={6} className="adm-muted">
                  No variants yet.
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
          placeholder="Price (USD)"
          value={newPrice}
          onChange={(event) => setNewPrice(event.target.value)}
        />
        <input
          required
          type="number"
          min="0"
          step="1"
          placeholder="Stock"
          value={newStock}
          onChange={(event) => setNewStock(event.target.value)}
        />
        <button className="adm-btn primary" type="submit">
          + Add variant
        </button>
      </form>
    </div>
  )
}

/* ---------- 3. Product list page ---------- */

interface ProductsPageProps {
  showMessage: ShowMessage
}

export default function ProductsPage(props: ProductsPageProps) {
  const ITEMS_PER_PAGE = 10

  const [searchText, setSearchText] = useState('')
  const [archivedFilter, setArchivedFilter] = useState('')
  const [currentPage, setCurrentPage] = useState(1)

  const [formMode, setFormMode] = useState<'new' | ProductSummary | null>(null)
  const [productWithOpenVariants, setProductWithOpenVariants] = useState<ProductSummary | null>(null)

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

  async function handleDeleteProduct(product: ProductSummary) {
    const confirmed = confirm(
      'Delete "' + product.name + '"? If the product has been ordered, it will be archived instead.',
    )
    if (!confirmed) {
      return
    }
    try {
      await api.deleteProduct(product.id)
      props.showMessage('Product deleted or archived', 'ok')
      setProductWithOpenVariants(null)
      reload()
    } catch (deleteError) {
      props.showMessage(getErrorMessage(deleteError), 'err')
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
          placeholder="Search by product name, brand, or category..."
          value={searchText}
          onChange={(event) => handleSearchChange(event.target.value)}
        />
        <select value={archivedFilter} onChange={(event) => handleFilterChange(event.target.value)}>
          <option value="">All</option>
          <option value="false">On sale</option>
          <option value="true">Archived</option>
        </select>
        <button className="adm-btn primary" onClick={() => setFormMode('new')}>
          + Add product
        </button>
      </div>

      {productForm}

      <div className="adm-card">
        {loading && <p className="adm-muted">Loading...</p>}
        {error && <p className="adm-err">{error.message}</p>}

        {data && (
          <>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Brand</th>
                  <th>Category</th>
                  <th>Status</th>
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
                            src={product.images[0]}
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
                    <td>{product.category}</td>
                    <td>
                      <span className={product.isArchived ? 'adm-badge gray' : 'adm-badge green'}>
                        {product.isArchived ? 'Archived' : 'On sale'}
                      </span>
                    </td>
                    <td className="adm-actions">
                      <button className="adm-btn sm" onClick={() => handleToggleVariants(product)}>
                        Variants
                      </button>
                      <button className="adm-btn sm" onClick={() => setFormMode(product)}>
                        Edit
                      </button>
                      <button className="adm-btn sm" onClick={() => handleToggleArchive(product)}>
                        {product.isArchived ? 'Unarchive' : 'Archive'}
                      </button>
                      <button className="adm-btn sm danger" onClick={() => handleDeleteProduct(product)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={5} className="adm-muted">
                      No products found.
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
                Previous
              </button>
              <span className="adm-muted">
                Page {currentPage}/{totalPages} ({data.total} products)
              </span>
              <button
                className="adm-btn sm"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage(currentPage + 1)}
              >
                Next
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
    </>
  )
}
