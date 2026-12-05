
# Engineering Decisions

This document records important implementation decisions, trade-offs and intentionally deferred features in the Kerbwise Order Desk.

## 1. Packer assignment and order claiming

**Decision: Deferred.**

The challenge describes a shop where several staff members may work at the same time and two people may sometimes attempt to handle the same order.

However, the supplied API does not provide endpoints or data structures for:

- Assigning an order to a staff member.
- Claiming or locking an order.
- Releasing an order claim.
- Tracking individual packing progress.

A frontend-only locking mechanism would not reliably coordinate six users because each browser would maintain its own local state.

A proper implementation would require server-side support, including staff identity, claim ownership, expiry, release and conflict handling.

The current implementation uses order version checks to protect status updates against stale data and conflicting changes. This is not a replacement for a staff assignment system.

I therefore prioritised reliable order management and fulfilment rather than implementing an unreliable client-side locking mechanism.

## 2. Fulfilment and payment protection

**Decision: Enforce fulfilment restrictions at both frontend and API levels.**

The interface disables fulfilment for orders that are not paid.

The supplied API also validates status transitions. The frontend sends the order's current version when requesting fulfilment.

If another user changes the order first, the API can reject the stale update with a conflict response.

This provides protection beyond simply disabling a button in the interface.

## 3. Customer phone-number privacy

**Decision: Do not display phone numbers in the order desk interface.**

The current interface does not expose customer phone numbers in the order list or order details.

The supplied API does not provide role-based access control, so this interface decision should not be interpreted as server-side security enforcement.

A production implementation should enforce staff permissions at the API level.

## 4. Export format

**Decision: Use Excel-compatible CSV.**

The application exports filtered orders in CSV format.

CSV is straightforward to generate and can be opened in Excel and other spreadsheet applications.

Native XLSX generation has not been implemented.

The export also protects against spreadsheet formula injection and includes a UTF-8 BOM for improved compatibility.

## 5. Data persistence

**Decision: Use the supplied API and its existing storage behaviour.**

The supplied API stores order data in memory.

Consequently, changes are reset when the API server restarts.

Persistent database storage was not introduced because the challenge provides an existing API for the exercise.

A production deployment would require durable storage and appropriate backup and recovery procedures.

## 6. Scope prioritisation

The implementation prioritises the challenge's core operational requirements:

- Finding orders quickly.
- Searching and filtering orders.
- Sorting order information.
- Viewing order details.
- Preventing unpaid orders from being fulfilled.
- Handling conflicting updates.
- Supporting barcode scanner input.
- Automatically refreshing order information.
- Exporting orders.
- Supporting desktop and mobile layouts.

Features requiring additional backend capabilities were deliberately deferred rather than simulated in the frontend.
