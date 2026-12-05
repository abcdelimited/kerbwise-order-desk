# Pull Request Review: Order Panel

Reviewed PR: Add the order panel with a packing note and the packing slip  
Author: Kwesi

## 1. Incorrect order totals — BLOCKS MERGE

**Problem:** The code calculates `lineTotal * qty` for each line. However, the API documentation states that `lineTotal` already includes the quantity. This multiplies the amount twice and produces incorrect totals on the screen and packing slip.

**Fix:** Use `lineTotal` directly for each line, and use the order's `total` field as the authoritative order total. Add a test that checks the displayed and printed amounts against the API response.

## 2. Global Enter key listener causes repeated printing — BLOCKS MERGE

**Problem:** The `keydown` listener is added inside `useEffect` but never removed. Each time the effect runs, another listener can remain active. Pressing Enter can therefore trigger multiple print actions. It can also print when Enter is pressed in an unrelated control, such as the notes field.

**Fix:** Use a named event handler and remove it in the effect cleanup. Restrict printing to the intended scanner workflow and avoid printing when the user is typing in a text field.

## 3. Packing notes are not shared — BLOCKS MERGE

**Problem:** Notes are stored in browser `localStorage`. This means they are only available in that browser on that device. Other packers using different devices cannot see them, so important packing instructions can be missed.

**Fix:** Save notes through a shared backend API linked to the order. Show clear saving and error states, and test that a note saved on one device can be retrieved on another.

## 4. Unsafe rendering of order notes — BLOCKS MERGE

**Problem:** `dangerouslySetInnerHTML` inserts order notes as HTML. If untrusted content contains malicious HTML or scripts, this could create a cross-site scripting (XSS) vulnerability.

**Fix:** Render notes as ordinary text by default. Only allow HTML if there is a genuine requirement and it is safely sanitised before rendering.

## 5. Accessibility and inadequate tests — SHOULD BE FIXED BEFORE APPROVAL

**Problem:** The close control is a clickable `<span>` rather than a semantic button. This makes it harder for keyboard and assistive-technology users to operate. The existing test only checks a snapshot and does not test printing, keyboard behaviour, totals, or note persistence.

**Fix:** Replace the span with a real button, provide an accessible label, and add tests for the important user interactions and failure cases.

## Recommendation

**Request changes. Do not merge this PR yet.**

The incorrect totals, repeated printing, missing shared notes, and unsafe HTML are significant risks in a live packing workflow. These must be addressed before release. The accessibility and test improvements should also be completed before approval so that the feature is reliable for the whole team.

Kwesi has a useful starting point here, but the implementation needs stronger attention to the API contract, event-listener cleanup, shared data, security, and testing.