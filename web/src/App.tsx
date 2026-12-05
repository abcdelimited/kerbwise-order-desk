
import { useCallback, useEffect, useState } from 'react'
import './App.css'

type OrderStatus = 'new' | 'paid' | 'fulfilled' | 'cancelled'
type SortField = 'createdAt' | 'total' | 'customer' | 'status'

interface Order {
  id: string
  number: number
  customerName: string
  phone: string
  status: OrderStatus
  total: number | string
  itemCount: number
  createdAt: string | number
  channel: string
  version: number
}

interface OrderLine {
  name: string
  qty: number
  lineTotal: number
}

interface OrderDetail extends Order {
  lines: OrderLine[]
  address?: string | Record<string, unknown> | null
  notes?: string
}

interface OrdersResponse {
  orders: Order[]
  page: number
  pageSize: number
  total: number
}

const API_URL = 'http://localhost:4000'
const API_KEY = 'desk-demo-key'

const money = (value: number | string) => {
  const numericValue =
    typeof value === 'number'
      ? value
      : Number(value.replace(/,/g, ''))

  if (!Number.isFinite(numericValue)) {
    return 'Amount unavailable'
  }

  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
  }).format(numericValue)
}

const dateLabel = (value: string | number) => {
  const timestamp =
    typeof value === 'number' ? value * 1000 : value

  return new Date(timestamp).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function App() {
  const [orders, setOrders] = useState<Order[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('all')
  const [sort, setSort] = useState<SortField>('createdAt')
  const [direction, setDirection] = useState<'asc' | 'desc'>('desc')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dark, setDark] = useState(false)
  const [selectedOrder, setSelectedOrder] = useState<OrderDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [notice, setNotice] = useState('')
  const [scanValue, setScanValue] = useState('')
  const [scanLoading, setScanLoading] = useState(false)
  const [scanNotice, setScanNotice] = useState('')
  const [summaryCounts, setSummaryCounts] = useState({
  new: 0,
  paid: 0,
  fulfilled: 0,
  cancelled: 0,
  total: 0,
})
  const [workspace, setWorkspace] = useState<'orders' | 'packing'>('orders')

  const pageSize = 20

  const fetchOrders = useCallback(async (showLoading = false) => {
     try {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
        sort,
        dir: direction,
      })
      
      if (query.trim()) params.set('q', query.trim())

      if (workspace === 'packing') {
        params.set('status', 'paid')
      } else if (status !== 'all') {
        params.set('status', status)
      }

      const response = await fetch(`${API_URL}/orders?${params}`, {
        headers: { Authorization: `Bearer ${API_KEY}` },
      })

      if (!response.ok) throw new Error(`API error: ${response.status}`)

      const data: OrdersResponse = await response.json()
      setOrders(data.orders)
      setTotal(data.total)
      setError('')

            // Fetch complete counts independently of the current page.
      try {
        const fetchCount = async (orderStatus?: string) => {
          const countParams = new URLSearchParams({
            page: '1',
            pageSize: '1',
            sort,
            dir: direction,
          })

          if (query.trim()) {
            countParams.set('q', query.trim())
          }

          if (orderStatus) {
            countParams.set('status', orderStatus)
          }

          const countResponse = await fetch(
            `${API_URL}/orders?${countParams}`,
            {
              headers: { Authorization: `Bearer ${API_KEY}` },
            }
          )

          if (!countResponse.ok) {
            throw new Error('Could not load order counts')
          }

          const countData: OrdersResponse = await countResponse.json()
          return countData.total
        }

        const [newCount, paidCount, fulfilledCount, cancelledCount, allCount] =
          await Promise.all([
            fetchCount('new'),
            fetchCount('paid'),
            fetchCount('fulfilled'),
            fetchCount('cancelled'),
            fetchCount(),
          ])

        setSummaryCounts({
          new: newCount,
          paid: paidCount,
          fulfilled: fulfilledCount,
          cancelled: cancelledCount,
          total: allCount,
        })
      } catch {
        // Keep the order list working even if summary counts fail.
      }

    } catch {
      setError('Unable to connect to the orders API. Check that the server is running on port 4000.')
    } finally {
      if (showLoading) setLoading(false)
    }
  }, [page, query, status, sort, direction, workspace])

useEffect(() => {
  const timer = window.setTimeout(() => {
    void fetchOrders(true)
  }, 0)

  return () => window.clearTimeout(timer)
}, [fetchOrders])

  // Refresh periodically so new orders appear automatically.
  useEffect(() => {
    const interval = window.setInterval(() => {
      fetchOrders(false)
    }, 10000)

    return () => window.clearInterval(interval)
  }, [fetchOrders])

  // Keep an open order synchronised when another team member updates it.
    const selectedOrderId = selectedOrder?.id

    useEffect(() => {
      if (!selectedOrderId) return

      const orderId = selectedOrderId
    const controller = new AbortController()

    const refreshOpenOrder = async () => {
      try {
        const response = await fetch(
          `${API_URL}/orders/${encodeURIComponent(orderId)}`,
          {
            headers: {
              Authorization: `Bearer ${API_KEY}`,
            },
            signal: controller.signal,
          }
        )

        if (!response.ok) return

        const latestOrder: OrderDetail = await response.json()

        setSelectedOrder(current => {
          if (!current || current.id !== orderId) return current

          // Only accept the latest version from the server.
          return latestOrder.version >= current.version
            ? latestOrder
            : current
        })
      } catch (err) {
        if (err instanceof Error && err.name !== 'AbortError') {
          console.error('Could not refresh open order:', err)
        }
      }
    }

    const interval = window.setInterval(refreshOpenOrder, 2000)

    return () => {
      window.clearInterval(interval)
      controller.abort()
    }
  }, [selectedOrderId])

  const openOrder = async (id: string) => {
    setDetailLoading(true)
    setSelectedOrder(null)

    try {
      const response = await fetch(`${API_URL}/orders/${encodeURIComponent(id)}`, {
        headers: { Authorization: `Bearer ${API_KEY}` },
      })

      if (!response.ok) throw new Error('Could not load order')

      const data: OrderDetail = await response.json()
      setSelectedOrder(data)
    } catch {
      setNotice('Could not load the order details.')
    } finally {
      setDetailLoading(false)
    }
  }

    const scanOrder = async () => {
    const scannedNumber = scanValue.trim().replace(/^#/, '')

    if (!scannedNumber) {
      setScanNotice('Scan or enter an order number first.')
      return
    }

    if (!/^\d+$/.test(scannedNumber)) {
      setScanNotice('Invalid order number. Please scan or enter the numbers only.')
      return
    }

    setScanLoading(true)
    setScanNotice('')

    try {
      const params = new URLSearchParams({
        q: scannedNumber,
        page: '1',
        pageSize: '50',
      })

      const response = await fetch(`${API_URL}/orders?${params}`, {
        headers: { Authorization: `Bearer ${API_KEY}` },
      })

      if (!response.ok) {
        throw new Error('Could not search for this order.')
      }

      const data: OrdersResponse = await response.json()

      const matchingOrder = data.orders.find(
        order => String(order.number) === scannedNumber
      )

        if (!matchingOrder) {
        setScanNotice(`Order #${scannedNumber} was not found.`)
        return
      }

      setScanValue('')
      await openOrder(matchingOrder.id)
    } catch (err) {
      setScanNotice(
        err instanceof Error ? err.message : 'Scanner lookup failed.'
      )
    } finally {
      setScanLoading(false)
    }
  }

  const updateStatus = async (order: OrderDetail) => {
    if (order.status !== 'paid') return

    const confirmed = window.confirm(
      `Mark order #${order.number} as fulfilled?`
    )
    if (!confirmed) return

    setActionLoading(true)
    setScanNotice('')

    try {
      const response = await fetch(
        `${API_URL}/orders/${encodeURIComponent(order.id)}`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            status: 'fulfilled',
            version: order.version,
          }),
        }
      )

      if (response.status === 409) {
        throw new Error('This order has changed. Refresh and try again.')
      }
      if (response.status === 422) {
        throw new Error('The server rejected this fulfilment. Check payment status.')
      }
      if (!response.ok) throw new Error(`Update failed (${response.status})`)

      const updated: OrderDetail = await response.json()
      setSelectedOrder(updated)
      setNotice(`Order #${updated.number} has been fulfilled.`)
      await fetchOrders(false)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Something went wrong.')
      await fetchOrders(false)
    } finally {
      setActionLoading(false)
    }
  }

  const handleSort = (field: SortField) => {
    if (sort === field) {
      setDirection(current => current === 'asc' ? 'desc' : 'asc')
    } else {
      setSort(field)
      setDirection('asc')
    }
    setPage(1)
  }

  const exportOrders = async () => {
    try {
      const exportPageSize = 50

      const params = new URLSearchParams({
        page: '1',
        pageSize: String(exportPageSize),
        sort,
        dir: direction,
      })

      if (query.trim()) params.set('q', query.trim())

      if (workspace === 'packing') {
        params.set('status', 'paid')
      } else if (status !== 'all') {
        params.set('status', status)
      }

      const fetchPage = async (pageNumber: number): Promise<OrdersResponse> => {
        params.set('page', String(pageNumber))

        const response = await fetch(`${API_URL}/orders?${params}`, {
          headers: { Authorization: `Bearer ${API_KEY}` },
        })

        if (!response.ok) {
          throw new Error(`Export failed (${response.status})`)
        }

        return response.json()
      }

      const firstPage = await fetchPage(1)
      const allOrders = [...firstPage.orders]
      const totalPages = Math.ceil(firstPage.total / exportPageSize)

      for (let currentPage = 2; currentPage <= totalPages; currentPage++) {
        const data = await fetchPage(currentPage)
        allOrders.push(...data.orders)
      }

      if (allOrders.length === 0) {
        setNotice('There are no orders to export.')
        return
      }

      const headings = [
        'Order Number',
        'Customer',
        'Status',
        'Total GBP',
        'Items',
        'Channel',
        'Created At',
      ]

      const rows = allOrders.map(order => [
        order.number,
        order.customerName,
        order.status,
        Number(String(order.total).replace(/,/g, '')).toFixed(2),
        order.itemCount,
        order.channel,
        order.createdAt,
      ])

      const escapeCell = (value: string | number) => {
        let text = String(value)

        // Reduce the risk of spreadsheet formula injection.
        if (/^[=+\-@\t\r]/.test(text)) {
          text = `'${text}`
        }

        return `"${text.replace(/"/g, '""')}"`
      }

      const csv = [headings, ...rows]
        .map(row => row.map(escapeCell).join(','))
        .join('\r\n')

      const blob = new Blob(['\uFEFF' + csv], {
        type: 'text/csv;charset=utf-8;',
      })

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `kerbwise-orders-${new Date().toISOString().slice(0, 10)}.csv`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)

      setNotice(`Successfully exported ${allOrders.length} orders.`)
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Could not export orders.')
    }
  }


  const pageCount = Math.max(1, Math.ceil(total / pageSize))

  return (
    <main className={dark ? 'app dark' : 'app'}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">K</div>
          <span>kerbwise<span className="brand-dot">.</span></span>
        </div>

        <div className="shop-switch">
          <div className="shop-avatar">F</div>
          <div className="shop-info">
            <strong>Fern & Thistle</strong>
            <small>Hackney, London</small>
          </div>
          <span className="switch-arrow">⌄</span>
        </div>

        <div className="nav-label">WORKSPACE</div>

        <nav className="navigation" aria-label="Main navigation">
          <a
            className={`nav-item ${workspace === 'orders' ? 'active' : ''}`}
            href="#orders"
            onClick={event => {
              event.preventDefault()
              setWorkspace('orders')
              setPage(1)
            }}
          >
            <span>▦</span> Orders
            <span className="nav-count">{total}</span>
          </a>

          <a
            className={`nav-item ${workspace === 'packing' ? 'active' : ''}`}
            href="#packing"
            onClick={event => {
              event.preventDefault()
              setWorkspace('packing')
              setPage(1)
            }}
          >
            <span>□</span> Packing desk
          </a>

          <a className="nav-item" href="#customers">
            <span>♙</span> Customers
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="connection">
            <span className="connection-dot" />
            <span>Order desk connected</span>
          </div>
          <div className="user-profile">
            <div className="user-avatar">FT</div>
            <div>
              <strong>Shop team</strong>
              <small>Fern & Thistle</small>
            </div>
            <span className="more">···</span>
          </div>
        </div>
      </aside>

      <section className="main-content" id="orders">
        <header className="topbar">
          <div className="breadcrumb">
            Workspace <span>/</span> <strong>Orders</strong>
          </div>
          <div className="top-actions">
            <span className="live-indicator">
              <span className="connection-dot" /> Live updates
            </span>
            <button
              className="icon-button"
              onClick={() => setDark(value => !value)}
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
              title="Toggle dark mode"
            >
              {dark ? '☀' : '☾'}
            </button>
            <div className="top-avatar">FT</div>
          </div>
        </header>

        <div className="content-area">
          <div className="page-heading">
            <div>
              <div className="eyebrow">FERN & THISTLE / HACKNEY</div>
              <h1>{workspace === 'packing' ? 'Packing desk' : 'Orders'}</h1>
              <p>
                {workspace === 'packing'
                  ? 'Paid orders waiting to be packed.'
                  : "Manage, pack and track your shop's orders."}
              </p>
            </div>
            <button className="export-button" onClick={exportOrders}>
              <span>↓</span> Export CSV
            </button>
          </div>

          {error && (
            <div className="error-banner" role="alert">
              <strong>Connection problem</strong>
              <span>{error}</span>
              <button
                onClick={() => {
                  setLoading(true)
                  void fetchOrders(true)
                }}
              >
                Retry
              </button>
            </div>
          )}

          {notice && (
            <div className="notice-banner" role="status">
              {notice}
              <button onClick={() => setNotice('')} aria-label="Dismiss message">×</button>
            </div>
          )}

          <div className="summary-grid">
            <div className="summary-card">
              <div className="summary-top">
                <span>New orders</span>
                <span className="summary-icon blue">↗</span>
              </div>
              <strong>{summaryCounts.new}</strong>
              <small>Awaiting attention</small>
            </div>

            <div className="summary-card">
              <div className="summary-top">
                <span>Paid orders</span>
                <span className="summary-icon purple">£</span>
              </div>
              <strong>{summaryCounts.paid}</strong>
              <small>Ready to be packed</small>
            </div>

            <div className="summary-card">
              <div className="summary-top">
                <span>Fulfilled</span>
                <span className="summary-icon green">✓</span>
              </div>
              <strong>{summaryCounts.fulfilled}</strong>
              <small>Packed and completed</small>
            </div>

            <div className="summary-card">
              <div className="summary-top">
                <span>Total orders</span>
                <span className="summary-icon orange">▦</span>
              </div>
              <strong>{summaryCounts.total}</strong>
              <small>All orders in shop</small>
            </div>
          </div>

          <section className="orders-panel">
            <div className="panel-heading">
              <div>
                <h2>{workspace === 'packing' ? 'Ready to pack' : 'All orders'}</h2>
                <p>
                  {workspace === 'packing'
                    ? 'These orders have been paid and are awaiting packing.'
                    : 'View and manage incoming orders.'}
                </p>
              </div>
              <button
                className="refresh-button"
                onClick={() => {
                  setLoading(true)
                  void fetchOrders(true)
                }}
              >
                ↻ Refresh
              </button>
            </div>

            <div className="toolbar">
              <form
                className="scanner-box"
                onSubmit={event => {
                  event.preventDefault()
                  void scanOrder()
                }}
              >
                <span aria-hidden="true">▦</span>

                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Scan order number and press Enter..."
                  value={scanValue}
                  onChange={event => setScanValue(event.target.value)}
                  aria-label="Scan or enter an order number"
                />

                <button type="submit" disabled={scanLoading}>
                  {scanLoading ? 'Finding...' : 'Find order'}
                </button>
              </form>

              {scanNotice && (
                <div className="scanner-notice" role="status">
                  <span>{scanNotice}</span>
                  <button
                    type="button"
                    onClick={() => setScanNotice('')}
                    aria-label="Dismiss scanner message"
                  >
                    ×
                  </button>
                </div>
              )}

              <div className="search-box">
                <span>⌕</span>
                <input
                  type="search"
                  placeholder="Search customer or order number..."
                  value={query}
                  onChange={event => {
                    setQuery(event.target.value)
                    setPage(1)
                  }}
                  aria-label="Search orders by customer or order number"
                />
                <kbd>⌕</kbd>
              </div>

              <label className="filter-select">
                <span className="sr-only">Filter by status</span>
                <select
                  value={status}
                  onChange={event => {
                    setStatus(event.target.value)
                    setPage(1)
                  }}
                >
                  <option value="all">All statuses</option>
                  <option value="new">New</option>
                  <option value="paid">Paid</option>
                  <option value="fulfilled">Fulfilled</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </label>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>
                      <button onClick={() => handleSort('customer')}>ORDER / CUSTOMER ↕</button>
                    </th>
                    <th>STATUS</th>
                    <th>ITEMS</th>
                    <th>
                      <button onClick={() => handleSort('total')}>TOTAL ↕</button>
                    </th>
                    <th>CHANNEL</th>
                    <th>
                      <button onClick={() => handleSort('createdAt')}>DATE ↕</button>
                    </th>
                    <th><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr><td colSpan={7} className="empty-state">Loading orders...</td></tr>
                  ) : orders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="empty-state">
                        No orders found. Try changing your search or filters.
                      </td>
                    </tr>
                  ) : (
                    orders.map(order => (
                      <tr key={order.id}>
                        <td>
                          <button
                            className="order-customer"
                            onClick={() => openOrder(order.id)}
                          >
                            <strong>#{order.number}</strong>
                            <span>{order.customerName}</span>
                          </button>
                        </td>
                        <td>
                          <span className={`status status-${order.status}`}>
                            <span className="status-dot" />
                            {order.status}
                          </span>
                        </td>
                        <td>{order.itemCount} items</td>
                        <td className="amount">{money(order.total)}</td>
                        <td><span className="channel">{order.channel}</span></td>
                        <td className="date-cell">{dateLabel(order.createdAt)}</td>
                        <td>
                          <button
                            className="view-button"
                            onClick={() => openOrder(order.id)}
                            aria-label={`View order ${order.number}`}
                          >
                            View →
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="mobile-order-list">
              {loading ? (
                <div className="mobile-empty-state">Loading orders...</div>
              ) : orders.length === 0 ? (
                <div className="mobile-empty-state">
                  No orders found. Try changing your search or filters.
                </div>
              ) : (
                orders.map(order => (
                  <article className="mobile-order-card" key={order.id}>
                    <div className="mobile-order-card-top">
                      <div>
                        <strong className="mobile-order-number">
                          #{order.number}
                        </strong>
                        <span className="mobile-order-customer">
                          {order.customerName}
                        </span>
                      </div>

                      <span className={`status status-${order.status}`}>
                        <span className="status-dot" />
                        {order.status}
                      </span>
                    </div>

                    <div className="mobile-order-meta">
                      <span>{order.itemCount} items</span>
                      <span>{order.channel}</span>
                      <span>{dateLabel(order.createdAt)}</span>
                    </div>

                    <div className="mobile-order-card-bottom">
                      <strong className="mobile-order-total">
                        {money(order.total)}
                      </strong>

                      <button
                        className="mobile-order-open"
                        onClick={() => openOrder(order.id)}
                      >
                        View order →
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>

            <footer className="pagination">
              <span>
                Showing {total === 0 ? 0 : (page - 1) * pageSize + 1}–
                {Math.min(page * pageSize, total)} of {total} orders
              </span>
              <div className="page-controls">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage(value => value - 1)}
                >
                  ← Previous
                </button>
                <span>Page {page} of {pageCount}</span>
                <button
                  disabled={page >= pageCount}
                  onClick={() => setPage(value => value + 1)}
                >
                  Next →
                </button>
              </div>
            </footer>
          </section>

          <div className="footer-note">
            Kerbwise Order Desk <span>•</span> Fern & Thistle <span>•</span> Updates every 10 seconds
          </div>
        </div>
      </section>

      {detailLoading && (
        <div className="modal-backdrop">
          <div className="loading-modal" role="status">Loading order details...</div>
        </div>
      )}

      {selectedOrder && (
        <div
          className="modal-backdrop"
          onMouseDown={event => {
            if (event.target === event.currentTarget) setSelectedOrder(null)
          }}
        >
          <section
            className="order-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-modal-title"
          >
            <div className="modal-header">
              <div>
                <span className="eyebrow">ORDER DETAILS</span>
                <h2 id="order-modal-title">Order #{selectedOrder.number}</h2>
                <p>{dateLabel(selectedOrder.createdAt)}</p>
              </div>
              <button
                className="close-button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close order details"
              >
                ×
              </button>
            </div>

            <div className="modal-status-row">
              <span className={`status status-${selectedOrder.status}`}>
                <span className="status-dot" />
                {selectedOrder.status}
              </span>
              <span className="channel">{selectedOrder.channel} order</span>
            </div>

            <div className="detail-section">
              <h3>Customer</h3>
              <strong>{selectedOrder.customerName}</strong>
              <p className="privacy-note">Customer contact details are restricted to authorised staff.</p>
            </div>

            {selectedOrder.address && (
              <div className="detail-section">
                <h3>Delivery address</h3>
                <p>
                  {typeof selectedOrder.address === 'string'
                    ? selectedOrder.address
                    : Object.values(selectedOrder.address).filter(Boolean).join(', ')}
                </p>
              </div>
            )}

            {selectedOrder.notes && (
              <div className="detail-section">
                <h3>Order notes</h3>
                <p>{selectedOrder.notes}</p>
              </div>
            )}

            <div className="detail-section">
              <h3>Items in this order</h3>
              <div className="line-items">
                {selectedOrder.lines?.map((line, index) => (
                  <div className="line-item" key={`${line.name}-${index}`}>
                    <div>
                      <strong>{line.name}</strong>
                      <small>Quantity: {line.qty}</small>
                    </div>
                    <strong>{money(line.lineTotal)}</strong>
                  </div>
                ))}
              </div>
            </div>

            <div className="order-total">
              <span>Order total</span>
              <strong>{money(selectedOrder.total)}</strong>
            </div>

            <div className="modal-actions">
              <button
                className="secondary-button"
                onClick={() => setSelectedOrder(null)}
              >
                Close
              </button>
              <button
                className="fulfill-button"
                disabled={selectedOrder.status !== 'paid' || actionLoading}
                onClick={() => updateStatus(selectedOrder)}
                title={selectedOrder.status !== 'paid'
                  ? 'Only paid orders can be fulfilled'
                  : 'Mark this order as fulfilled'}
              >
                {actionLoading ? 'Updating...' :
                  selectedOrder.status === 'fulfilled' ? 'Already fulfilled' :
                    selectedOrder.status === 'paid' ? '✓ Mark as fulfilled' :
                      'Payment required'}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}

export default App
