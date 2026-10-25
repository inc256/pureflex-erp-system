# Screenshot Perfect

Implement exactly the screenshot and nothing else

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/b32f6c4a-449d-4dea-830e-4d93033b8c54).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```

## Local UI demo

The ERP interface currently runs without Supabase. Open `/` to enter the demo dashboard; the sidebar focuses on dashboard, quotations, project progress, invoices, receipts, LPOs, payment vouchers, delivery notes, and system settings. Other demo registers remain available by direct route. Sample records and edits are persisted in the current browser's local storage.

This mode is for interface development only. It does not provide authentication, shared records, secure document storage, backend permissions, accounting calculations, or production audit guarantees. Do not enter real customer, supplier, employee, tax, banking, or credential data. CSV import/export and record changes only affect the local demo workspace.

Use the appearance button in the top bar to switch between light and dark themes. On the Projects register, use the Comment action on any active project to open its discussion and post an update tagged with the current stage.

New quotations require a configurable “Valid until” date and can be created without linking a project. Project references are generated automatically.

Projects open on dedicated detail pages. Their linked task, invoice, receipt, purchase order, payment voucher, and delivery records open directly to their own detail pages and provide a return path to the originating project.

Transaction records such as invoices, quotations, orders, receipts, payment vouchers, and delivery notes support repeatable line items with descriptions, quantities, unit prices, and tax rates. Their totals update from the entered lines. Supported records include a print-ready preview with Print, PDF, and DOCX actions. Review generated document details before use; the local demo does not validate transaction or accounting data.

Supabase integration code is retained for a later backend reconnection, but the active demo routes and server startup do not attach Supabase authentication middleware or issue Supabase requests.
