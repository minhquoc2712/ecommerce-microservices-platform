// Product management page. It has 3 parts:
//   1. ProductForm   : form to add / edit a product
//   2. VariantsPanel : table of a product's variants (price, stock...)
//   3. ProductsPage  : the product list, which puts the two parts above together

import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, getErrorMessage } from './api'
import { useFetch } from './useFetch'
import type { Attributes, Money, ProductChanges, ProductSummary, ShowMessage, Variant } from './types'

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
      continue // skip parts without an "=" sign
    }
    const name = pair.slice(0, equalSignIndex).trim()
    const value = pair.slice(equalSignIndex + 1).trim()
    if (name !== '') {
      attributes[name] = value
    }
  }
  return attributes
}

/* ---------- 1. Add / edit product form ---------- */

interface ProductFormProps {
  productToEdit: ProductSummary | null // null means we are adding a new product
  onSave: (changes: ProductChanges) => void
  onCancel: () => void
}

function ProductForm(props: ProductFormProps) {
  const editing = props.productToEdit

  // Starting values: when editing, fill in the existing information.
  let startName = ''
  let startCategory = ''
  let startImage = ''
  if (editing) {
    startName = editing.name
    startCategory = editing.category
    if (editing.images.length > 0) {
      startImage = editing.images[0]
    }
  }

  const [name, setName] = useState(startName)
  const [category, setCategory] = useState(startCategory)
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState(startImage)

  function handleSubmit(event: FormEvent) {
    event.preventDefault()

    const changes: ProductChanges = {
      name: name.trim(),
      category: category.trim(),
    }
    // The product list does not return the description, so when editing we only send the description if the user typed one.
    // Otherwise the old description would be overwritten with an empty one.
    if (description !== '') {
      changes.description = description
    }
    if (imageUrl.trim() !== '') {
      changes.images = [imageUrl.trim()]
    }
    props.onSave(changes)
  }

  let title = 'Thêm sản phẩm'
  let descriptionHint = ''
  if (editing) {
    title = 'Sửa sản phẩm'
    descriptionHint = 'Để trống = giữ nguyên mô tả cũ'
  }

  return (
    <form className="adm-card adm-form" onSubmit={handleSubmit}>
      <h3>{title}</h3>

      <label>
        Tên
        <input required maxLength={200} value={name} onChange={(event) => setName(event.target.value)} />
      </label>

      <label>
        Danh mục
        <input required value={category} onChange={(event) => setCategory(event.target.value)} />
      </label>

      <label>
        Mô tả
        <textarea
          rows={3}
          value={description}
          placeholder={descriptionHint}
          onChange={(event) => setDescription(event.target.value)}
        />
      </label>

      <label>
        Link ảnh
        <input
          type="url"
          placeholder="https://..."
          value={imageUrl}
          onChange={(event) => setImageUrl(event.target.value)}
        />
      </label>

      <div className="adm-row">
        <button className="adm-btn primary" type="submit">
          Lưu
        </button>
        <button className="adm-btn" type="button" onClick={props.onCancel}>
          Hủy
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

  // The fields of the "add new variant" form
  const [newSku, setNewSku] = useState('')
  const [newAttributesText, setNewAttributesText] = useState('')
  const [newPrice, setNewPrice] = useState('')
  const [newStock, setNewStock] = useState('')

  // Run one API action: on success show "ok" and reload the table, on failure show the error.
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
      // Clear the form after adding.
      setNewSku('')
      setNewAttributesText('')
      setNewPrice('')
      setNewStock('')
    }, 'Đã thêm biến thể')
  }

  // Set the stock to a new number.
  async function handleSetStock(variant: Variant) {
    const answer = prompt('Tồn kho mới cho ' + variant.sku + ':', String(variant.stock))
    if (answer === null || answer.trim() === '') {
      return // the user pressed Cancel or left it empty
    }
    const newStockNumber = Number(answer)
    if (!Number.isInteger(newStockNumber) || newStockNumber < 0) {
      props.showMessage('Tồn kho phải là số nguyên không âm', 'err')
      return
    }
    await runAction(
      () => api.updateStock(productId, variant.id, { stock: newStockNumber }),
      'Đã cập nhật tồn kho',
    )
  }

  // Add or subtract stock. For example typing 20 adds 20, typing -5 subtracts 5.
  async function handleAdjustStock(variant: Variant) {
    const answer = prompt('Cộng/trừ tồn kho cho ' + variant.sku + ' (ví dụ 20 hoặc -5):', '10')
    if (answer === null || answer.trim() === '') {
      return
    }
    const adjustment = Number(answer)
    if (!Number.isInteger(adjustment) || adjustment === 0) {
      props.showMessage('Hãy nhập số nguyên khác 0', 'err')
      return
    }
    await runAction(
      () => api.updateStock(productId, variant.id, { adjustment: adjustment }),
      'Đã điều chỉnh tồn kho',
    )
  }

  async function handleToggleArchive(variant: Variant) {
    await runAction(
      () => api.updateVariant(productId, variant.id, { isArchived: !variant.isArchived }),
      'Đã cập nhật biến thể',
    )
  }

  async function handleDeleteVariant(variant: Variant) {
    const confirmed = confirm('Xóa biến thể ' + variant.sku + '?')
    if (!confirmed) {
      return
    }
    await runAction(() => api.deleteVariant(productId, variant.id), 'Đã xóa biến thể')
  }

  return (
    <div className="adm-card">
      <h3>Biến thể của "{props.product.name}"</h3>

      {loading && <p className="adm-muted">Đang tải...</p>}
      {error && <p className="adm-err">{error.message}</p>}

      {variants && (
        <table className="adm-table">
          <thead>
            <tr>
              <th>SKU</th>
              <th>Thuộc tính</th>
              <th>Giá</th>
              <th>Tồn kho</th>
              <th>Trạng thái</th>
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
                <td>{variant.isArchived ? 'Đã lưu trữ' : 'Đang bán'}</td>
                <td className="adm-actions">
                  <button className="adm-btn sm" onClick={() => handleSetStock(variant)}>
                    Đặt kho
                  </button>
                  <button className="adm-btn sm" onClick={() => handleAdjustStock(variant)}>
                    +/- kho
                  </button>
                  <button className="adm-btn sm" onClick={() => handleToggleArchive(variant)}>
                    {variant.isArchived ? 'Bỏ lưu trữ' : 'Lưu trữ'}
                  </button>
                  <button className="adm-btn sm danger" onClick={() => handleDeleteVariant(variant)}>
                    Xóa
                  </button>
                </td>
              </tr>
            ))}
            {variants.length === 0 && (
              <tr>
                <td colSpan={6} className="adm-muted">
                  Chưa có biến thể.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}

      {/* Form to add a new variant */}
      <form className="adm-row wrap" onSubmit={handleAddVariant}>
        <input required placeholder="SKU" value={newSku} onChange={(event) => setNewSku(event.target.value)} />
        <input
          placeholder="size=M, color=Black"
          value={newAttributesText}
          onChange={(event) => setNewAttributesText(event.target.value)}
        />
        <input
          required
          type="number"
          min="0.01"
          step="0.01"
          placeholder="Giá (USD)"
          value={newPrice}
          onChange={(event) => setNewPrice(event.target.value)}
        />
        <input
          required
          type="number"
          min="0"
          step="1"
          placeholder="Tồn kho"
          value={newStock}
          onChange={(event) => setNewStock(event.target.value)}
        />
        <button className="adm-btn primary" type="submit">
          + Thêm biến thể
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

  // Filters and the current page
  const [searchText, setSearchText] = useState('')
  const [archivedFilter, setArchivedFilter] = useState('') // "", "true" or "false"
  const [currentPage, setCurrentPage] = useState(1)

  // 'new' = the add form is open, a product = that product is being edited, null = no form is open
  const [formMode, setFormMode] = useState<'new' | ProductSummary | null>(null)
  // The product whose variants table is open (null = none)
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
    setCurrentPage(1) // when a filter changes, go back to page 1
  }

  function handleFilterChange(newFilter: string) {
    setArchivedFilter(newFilter)
    setCurrentPage(1)
  }

  // Save the product (add or edit, depending on formMode).
  async function handleSaveProduct(changes: ProductChanges) {
    try {
      if (formMode === 'new') {
        await api.createProduct(changes)
      } else if (formMode !== null) {
        await api.updateProduct(formMode.id, changes)
      }
      props.showMessage('Đã lưu sản phẩm', 'ok')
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
      'Xóa "' + product.name + '"? Nếu sản phẩm đã được đặt hàng, hệ thống sẽ chuyển sang lưu trữ.',
    )
    if (!confirmed) {
      return
    }
    try {
      await api.deleteProduct(product.id)
      props.showMessage('Đã xóa / lưu trữ sản phẩm', 'ok')
      setProductWithOpenVariants(null)
      reload()
    } catch (deleteError) {
      props.showMessage(getErrorMessage(deleteError), 'err')
    }
  }

  // Click "Variants": open the variants table, click again to close it.
  function handleToggleVariants(product: ProductSummary) {
    if (productWithOpenVariants !== null && productWithOpenVariants.id === product.id) {
      setProductWithOpenVariants(null)
    } else {
      setProductWithOpenVariants(product)
    }
  }

  // Work out the total number of pages.
  let totalPages = 1
  if (data) {
    totalPages = Math.max(1, Math.ceil(data.total / ITEMS_PER_PAGE))
  }

  // Prepare the form (if it is open).
  let productForm = null
  if (formMode !== null) {
    let productToEdit: ProductSummary | null = null
    let formKey = 'new'
    if (formMode !== 'new') {
      productToEdit = formMode
      formKey = formMode.id // change the key so the form is recreated when switching to another product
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
      {/* Search bar and filters */}
      <div className="adm-row wrap">
        <input
          placeholder="Tìm theo tên..."
          value={searchText}
          onChange={(event) => handleSearchChange(event.target.value)}
        />
        <select value={archivedFilter} onChange={(event) => handleFilterChange(event.target.value)}>
          <option value="">Tất cả</option>
          <option value="false">Đang bán</option>
          <option value="true">Đã lưu trữ</option>
        </select>
        <button className="adm-btn primary" onClick={() => setFormMode('new')}>
          + Thêm sản phẩm
        </button>
      </div>

      {productForm}

      {/* Product list table */}
      <div className="adm-card">
        {loading && <p className="adm-muted">Đang tải...</p>}
        {error && <p className="adm-err">{error.message}</p>}

        {data && (
          <>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Tên</th>
                  <th>Danh mục</th>
                  <th>Trạng thái</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((product) => (
                  <tr key={product.id}>
                    <td>{product.name}</td>
                    <td>{product.category}</td>
                    <td>
                      <span className={product.isArchived ? 'adm-badge gray' : 'adm-badge green'}>
                        {product.isArchived ? 'Đã lưu trữ' : 'Đang bán'}
                      </span>
                    </td>
                    <td className="adm-actions">
                      <button className="adm-btn sm" onClick={() => handleToggleVariants(product)}>
                        Biến thể
                      </button>
                      <button className="adm-btn sm" onClick={() => setFormMode(product)}>
                        Sửa
                      </button>
                      <button className="adm-btn sm" onClick={() => handleToggleArchive(product)}>
                        {product.isArchived ? 'Bỏ lưu trữ' : 'Lưu trữ'}
                      </button>
                      <button className="adm-btn sm danger" onClick={() => handleDeleteProduct(product)}>
                        Xóa
                      </button>
                    </td>
                  </tr>
                ))}
                {data.items.length === 0 && (
                  <tr>
                    <td colSpan={4} className="adm-muted">
                      Không có sản phẩm.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Page buttons */}
            <div className="adm-row">
              <button className="adm-btn sm" disabled={currentPage <= 1} onClick={() => setCurrentPage(currentPage - 1)}>
                Trước
              </button>
              <span className="adm-muted">
                Trang {currentPage}/{totalPages} ({data.total} sản phẩm)
              </span>
              <button
                className="adm-btn sm"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage(currentPage + 1)}
              >
                Sau
              </button>
            </div>
          </>
        )}
      </div>

      {/* Variants table of the selected product */}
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
