
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import App from './App'

const unpaidOrder = {
  id: 'order-1',
  number: 2347,
  customerName: 'Alex Morgan',
  phone: '07000000000',
  status: 'new',
  total: 25,
  itemCount: 2,
  createdAt: '2026-12-05T09:00:00.000Z',
  channel: 'web',
  version: 1,
}

const paidOrder = {
  ...unpaidOrder,
  id: 'order-2',
  number: 2347,
  status: 'paid',
  version: 3,
}

const orderDetail = (order: typeof unpaidOrder) => ({
  ...order,
  lines: [{ name: 'Test product', qty: 2, lineTotal: 25 }],
})

const response = (data: unknown, status = 200) =>
  Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(data),
  })

function mockApi(order = unpaidOrder) {
  const fetchMock = vi.fn(async (url: string, options?: RequestInit) => {
    const parsedUrl = new URL(url, 'http://localhost:4000')

    if (options?.method === 'PATCH') {
      return response(orderDetail({
        ...paidOrder,
        status: 'fulfilled',
      }))
    }

    if (parsedUrl.pathname.startsWith('/orders/')) {
      return response(orderDetail(order))
    }

    return response({
      orders: [order],
      page: 1,
      pageSize: 20,
      total: 1,
    })
  })

  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('Kerbwise order desk', () => {
  it('does not allow an unpaid order to be fulfilled', async () => {
    const fetchMock = mockApi(unpaidOrder)

    render(<App />)

    await screen.findAllByText('Alex Morgan')
    fireEvent.click(screen.getByRole('button', { name: 'View order 2347' }))

    const fulfilButton = await screen.findByRole('button', {
      name: 'Payment required',
    })

    expect(fulfilButton).toBeDisabled()

    fireEvent.click(fulfilButton)

    expect(fetchMock).not.toHaveBeenCalledWith(
      expect.stringContaining('/orders/order-1'),
      expect.objectContaining({ method: 'PATCH' }),
    )
  })

  it('fulfils a paid order using its current version', async () => {
    const fetchMock = mockApi(paidOrder)
    vi.stubGlobal('confirm', vi.fn(() => true))

    render(<App />)

    await screen.findAllByText('Alex Morgan')
    fireEvent.click(screen.getByRole('button', { name: 'View order 2347' }))

    const fulfilButton = await screen.findByRole('button', {
      name: /Mark as fulfilled/,
    })

    fireEvent.click(fulfilButton)

    await screen.findByText('Order #2347 has been fulfilled.')

    const patchCall = fetchMock.mock.calls.find(
      ([, options]) => options?.method === 'PATCH',
    )

    expect(patchCall).toBeDefined()
    expect(JSON.parse(String(patchCall?.[1]?.body))).toEqual({
      status: 'fulfilled',
      version: 3,
    })
  })

  it('finds and opens the exact order entered in the scanner', async () => {
    mockApi(unpaidOrder)

    render(<App />)

    await screen.findAllByText('Alex Morgan')

    fireEvent.change(
      screen.getByRole('textbox', { name: 'Scan or enter an order number' }),
      { target: { value: '#2347' } },
    )

    fireEvent.click(screen.getByRole('button', { name: 'Find order' }))

    expect(
      await screen.findByRole('heading', { name: 'Order #2347' }),
    ).toBeInTheDocument()
  })
})
