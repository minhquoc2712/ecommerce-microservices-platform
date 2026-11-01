// Hook that loads data from the API for a component.
//
// Usage:
//   const { data, error, loading, reload } = useFetch(() => api.listOrders(), [status, page])
//
//   - Parameter 1: the function that calls the API.
//   - Parameter 2: a list of "dependency" values. When one of them changes, the data is loaded again.
//   - reload(): call it to load again manually (for example after adding or deleting something).
//
// How it works: each load creates a "key" (a string describing that load). The result is saved together with its key.
// If the key of the saved result is different from the current key, we are still waiting for new data, so loading = true.

import { useEffect, useState } from 'react'
import type { ApiError } from './types'

interface SavedResult<DataType> {
  key: string | null
  data: DataType | null
  error: ApiError | null
}

export function useFetch<DataType>(loadData: () => Promise<DataType>, dependencies: unknown[]) {
  const [reloadCount, setReloadCount] = useState(0)
  const [savedResult, setSavedResult] = useState<SavedResult<DataType>>({
    key: null,
    data: null,
    error: null,
  })

  const currentKey = JSON.stringify([dependencies, reloadCount])

  useEffect(() => {
    // If the component is closed, or the key changes before the API answers, ignore the old result.
    let isOutdated = false

    loadData()
      .then((data) => {
        if (!isOutdated) {
          setSavedResult({ key: currentKey, data: data, error: null })
        }
      })
      .catch((error: ApiError) => {
        if (!isOutdated) {
          setSavedResult({ key: currentKey, data: null, error: error })
        }
      })

    return () => {
      isOutdated = true
    }
    // Only reload when currentKey changes, so the eslint warning on the next line is ignored on purpose.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentKey])

  const isCurrentResult = savedResult.key === currentKey

  function reload() {
    setReloadCount(reloadCount + 1)
  }

  return {
    data: isCurrentResult ? savedResult.data : null,
    error: isCurrentResult ? savedResult.error : null,
    loading: !isCurrentResult,
    reload: reload,
  }
}
