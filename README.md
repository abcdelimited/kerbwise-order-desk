
# Kerbwise Order Desk

A responsive order management and fulfilment desk for Fern & Thistle, a pilot shop in Hackney, London.

## Features

- Browse and manage shop orders.
- Search by customer name or order number.
- Filter orders by payment and fulfilment status.
- Sort orders by customer, total and date.
- View detailed order information.
- Fulfil paid orders only.
- Prevent invalid fulfilment transitions through server-side validation.
- Handle concurrent updates using order version numbers.
- Scan or enter an order number to find an order.
- Automatically refresh orders and open order details.
- Export filtered orders to Excel-compatible CSV.
- Responsive desktop and mobile layouts.
- Dark mode.
- Automated tests for key order workflows.

## Requirements

- Node.js 18 or later
- npm

## Setup

Clone the repository:

```bash
git clone https://github.com/abcdelimited/kerbwise-order-desk.git
cd kerbwise-order-desk
```

### 1. Start the API server

From the project root:

```bash
node orders-server.js
```

The API runs on:

`http://localhost:4000`

For the busy-day simulation:

```bash
node orders-server.js --real
```

### 2. Start the frontend

Open a second terminal:

```bash
cd web
npm install
npm run dev
```

Open the local Vite address shown in the terminal, normally:

`http://localhost:5173`

## API configuration

The frontend currently uses:

- API URL: `http://localhost:4000`
- Demo API key: `desk-demo-key`

The API expects a Bearer token in the Authorization header.

## Testing

From the `web` directory:

Run automated tests:

```bash
npm test
```

Run the production build:

```bash
npm run build
```

Run lint checks:

```bash
npm run lint
```

## Busy-day simulation

Start the API in real simulation mode:

```bash
node orders-server.js --real
```

This mode simulates incoming orders during a busy trading period.

## Important implementation notes

- Order data is held in memory by the supplied API and resets when the server restarts.
- Fulfilment is restricted to paid orders.
- Version checks help prevent conflicting updates from overwriting newer order states.
- The export is CSV format, compatible with spreadsheet applications.
- Customer phone numbers are not displayed in the current order desk interface.
- The supplied API does not provide role-based access control or packer assignment.

## Project structure

```text
kerbwise-order-desk/
├── orders-server.js
├── orders.json
├── desk-api-notes.md
├── desk-brief.md
├── README.md
└── web/
    ├── src/
    │   ├── App.tsx
    │   ├── App.css
    │   └── test/
    ├── vitest.config.ts
    └── package.json
```

## Project status

The application includes the core order management, search, filtering, sorting, order details, fulfilment, scanner, live refresh and CSV export workflows.
