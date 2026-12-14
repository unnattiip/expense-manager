# Rupee Ledger — deployment and setup

## What was improved
- Fixed a critical duplicate `app.js` load. The old page executed the main application twice, which could register duplicate handlers and cause unreliable behaviour.
- Corrected script order: core app → add-on pages → authentication.
- Refreshed the visual styling and made the navigation/layout more usable on phones and tablets.
- Kept the existing features and data model: personal/business expenses, income, businesses, projects, budgets, categories, reports, accounts, transfers, clients, employees and salary-payment entries.
- Salary payments are stored as business expense transactions linked to the employee, so they flow into expense reports and profit/loss.

## 1. Configure Supabase
The existing `supabase-config.js` already contains the project's URL and publishable key. A publishable/anon key is intended for browser use; never put a Supabase `service_role` or secret key in this file.

1. Open your Supabase project.
2. Open **SQL Editor**.
3. Run the complete `supabase_schema.sql` file from this folder.
4. In **Authentication → URL Configuration**, set the Site URL to your deployed website URL and add that URL (and local development URL if used) to Redirect URLs.
5. If email confirmation is enabled, users must confirm their email before logging in.

## 2. Run locally
Because this is a static website, serve the folder using VS Code's Live Server or another local static server. Open `index.html` through the server, not as a `file://` URL.

## 3. Publish as a website
Deploy the contents of this `expense-manager` folder (not the parent folder) to a static host such as Netlify, Vercel, or GitHub Pages. No build command is required; publish directory is the folder containing `index.html`.

## Important before real financial use
- Apply the SQL schema and verify every table has RLS enabled before inviting other users.
- Test with two separate test accounts and confirm neither can read or modify the other's records.
- Test create, edit, delete, backup/restore, salary payment, and report totals.
- Keep regular JSON backups. This app is not a bank integration or accounting/tax filing system.
- The current salary feature records each payment as an expense transaction; it does not automatically calculate tax, deductions, overtime, payslips or statutory payroll.
