# UI reference only

This is the independently built Richer inbox prototype, copied without Sites hosting identity or Git metadata.

- Synthetic records only; browser-local changes are not shared with other users.
- Role switching is a demo control, not authentication or server authorization.
- Gmail, WhatsApp, Fireberry and bots are disconnected. Send buttons do not send anything externally.
- Phone examples are intentionally masked; do not replace them with customer data in this demo.
- Templates, macros and rules here demonstrate the intended interaction; protected API persistence/execution is not connected yet.

Run `pnpm prototype` from the repository root to preview locally on `http://127.0.0.1:5199/`.

The live API foundation is in `server/`, with its separate database/identity requirements. Do not deploy this demo as an authenticated production application.
