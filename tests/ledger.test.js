"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { calculate } = require("../ledger.js");

test("loan and partial repayment post opposite debit and credit entries", function () {
  const result = calculate([
    { id: "loan", type: "loan", date: "2026-01-01", lenderLabel: "Receivable from Subsidiary", borrowerLabel: "Payable to Parent", amount: 50000 },
    { id: "payment", type: "repayment", date: "2026-02-01", loanId: "loan", amount: 8000 }
  ]);

  assert.equal(result.receivable, 42000);
  assert.equal(result.payable, 42000);
  assert.equal(result.lenderCash, -42000);
  assert.equal(result.borrowerCash, 42000);
  assert.equal(result.lenderRows[0].debit, 50000);
  assert.equal(result.lenderRows[1].credit, 8000);
  assert.equal(result.borrowerRows[0].credit, 50000);
  assert.equal(result.borrowerRows[1].debit, 8000);
  assert.deepEqual(result.loans[0].movements, [
    { date: "2026-01-01", description: "Loan issued", change: 50000, balance: 50000 },
    { date: "2026-02-01", description: "Principal repayment", change: -8000, balance: 42000 }
  ]);
  assert.equal(result.journalEntries.length, 8);
  assert.equal(result.journalEntries.reduce((sum, entry) => sum + entry.debit, 0), 116000);
  assert.equal(result.journalEntries.reduce((sum, entry) => sum + entry.credit, 0), 116000);
  assert.deepEqual(result.journalEntries.slice(0, 4).map((entry) => [entry.entity, entry.account, entry.debit, entry.credit]), [
    ["lender", "Receivable from Subsidiary", 50000, 0],
    ["lender", "Cash", 0, 50000],
    ["borrower", "Cash", 50000, 0],
    ["borrower", "Payable to Parent", 0, 50000]
  ]);
  assert.equal(result.lenderRows[0].label, "Receivable from Subsidiary");
  assert.equal(result.borrowerRows[0].label, "Payable to Parent");
  assert.match(result.lenderRows[1].label, /Receivable from Subsidiary/);
  assert.match(result.borrowerRows[1].label, /Payable to Parent/);
  assert.equal(result.lenderAssets, 0);
  assert.equal(result.borrowerAssets, result.borrowerLiabilitiesEquity);
});

test("closure settles remaining principal and later repayments are rejected", function () {
  const result = calculate([
    { id: "loan", type: "loan", date: "2026-01-01", label: "Term loan", amount: 1000 },
    { id: "close", type: "closure", date: "2026-02-01", loanId: "loan" },
    { id: "late-payment", type: "repayment", date: "2026-03-01", loanId: "loan", amount: 1 }
  ]);

  assert.equal(result.receivable, 0);
  assert.equal(result.payable, 0);
  assert.equal(result.lenderRows[1].credit, 1000);
  assert.match(result.results.get("late-payment").error, /already closed/);
  assert.equal(result.lenderRows.length, 2);
  assert.deepEqual(result.loans[0].movements, [
    { date: "2026-01-01", description: "Loan issued", change: 1000, balance: 1000 },
    { date: "2026-02-01", description: "Loan closure · settle remaining principal", change: -1000, balance: 0 }
  ]);
  const closureEntries = result.journalEntries.slice(4);
  assert.equal(closureEntries.reduce((sum, entry) => sum + entry.debit, 0), 2000);
  assert.equal(closureEntries.reduce((sum, entry) => sum + entry.credit, 0), 2000);
  assert.deepEqual(closureEntries.map((entry) => [entry.entity, entry.account, entry.debit, entry.credit]), [
    ["lender", "Cash", 1000, 0],
    ["lender", "Term loan", 0, 1000],
    ["borrower", "Term loan", 1000, 0],
    ["borrower", "Cash", 0, 1000]
  ]);
});

test("overpayment is not posted and reports a validation error", function () {
  const result = calculate([
    { id: "loan", type: "loan", date: "2026-01-01", label: "Term loan", amount: 10 },
    { id: "payment", type: "repayment", date: "2026-02-01", loanId: "loan", amount: 12 }
  ]);

  assert.equal(result.receivable, 10);
  assert.equal(result.payable, 10);
  assert.match(result.results.get("payment").error, /exceeds/);
});

test("same-day events follow their displayed insertion order", function () {
  const result = calculate([
    { id: "payment", type: "repayment", date: "2026-02-01", loanId: "loan", amount: 3 },
    { id: "loan", type: "loan", date: "2026-02-01", label: "Term loan", amount: 10 }
  ]);

  assert.match(result.results.get("payment").error, /exists on or before/);
  assert.equal(result.receivable, 10);
});
