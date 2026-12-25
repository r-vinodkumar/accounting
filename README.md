# Intercompany loan accounting workspace

An accounting concept library with a browser-based, principal-only intercompany loan scenario model. Serve this directory with any static web server; for example, run `python -m http.server 8000` here and open `http://localhost:8000` for the concept home page. Open `http://localhost:8000/intercompany-loan.html` for the interactive loan model.

The home page lists available concepts and supports keyword search; accounting subpages link back to this directory and can forward a search query. The Intercompany Loan page lets users add and remove loan, repayment, and closure events in the top scenario panel. Below it, expandable Journal entries, Ledger, and Balance sheet sections explain and display each accounting step. Each loan has independent lender-book and borrower-book names, and the journal, ledgers, and balance sheets recalculate as event dates, amounts, company names, or display currency change. Repayments cannot exceed outstanding principal, and closing a loan settles its remaining principal. Invalid events are shown but are not posted. Events with the same date are processed in the order they appear in the timeline.

The balance sheets show only net cash movements and intercompany balances from the scenario, using a zero opening-balance baseline. The model excludes interest, taxes, fees, foreign-exchange conversion, and other company activity; currency selection changes display formatting only. Accounting treatment depends on the applicable standards and jurisdiction, so this illustration is not accounting advice.

Run the focused accounting tests with `node --test tests/ledger.test.js`.
