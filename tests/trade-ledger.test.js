"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { calculate } = require("../trade-ledger.js");

test("vendor cash and credit purchases update inventory, cash, and payable balances", function () {
  const result = calculate("vendor", [
    { id: "credit", type: "purchase", method: "credit", date: "2026-01-01", amount: 100 },
    { id: "cash", type: "purchase", method: "cash", date: "2026-01-02", amount: 50 },
    { id: "payment", type: "payment", date: "2026-01-03", amount: 40 }
  ]);

  assert.equal(result.inventory, 150);
  assert.equal(result.cash, -90);
  assert.equal(result.payable, 60);
  assert.equal(result.assets, 60);
  assert.equal(result.liabilities, 60);
  assert.equal(result.equity, 0);
  assert.equal(result.totalLiabilitiesEquity, result.assets);
  assert.equal(result.journalEntries.reduce((sum, entry) => sum + entry.debit, 0), 190);
  assert.equal(result.journalEntries.reduce((sum, entry) => sum + entry.credit, 0), 190);
});

test("customer collections reduce receivables without recording revenue twice", function () {
  const result = calculate("customer", [
    { id: "credit", type: "sale", method: "credit", date: "2026-01-01", amount: 100 },
    { id: "cash", type: "sale", method: "cash", date: "2026-01-02", amount: 50 },
    { id: "collection", type: "collection", date: "2026-01-03", amount: 40 }
  ]);

  assert.equal(result.receivable, 60);
  assert.equal(result.cash, 90);
  assert.equal(result.revenue, 150);
  assert.equal(result.assets, 150);
  assert.equal(result.equity, 150);
  assert.equal(result.totalLiabilitiesEquity, result.assets);
  assert.equal(result.journalEntries.reduce((sum, entry) => sum + entry.debit, 0), 190);
  assert.equal(result.journalEntries.reduce((sum, entry) => sum + entry.credit, 0), 190);
});

test("overpayments and collections without an open receivable are rejected", function () {
  const vendorResult = calculate("vendor", [
    { id: "purchase", type: "purchase", method: "credit", date: "2026-01-01", amount: 100 },
    { id: "overpayment", type: "payment", date: "2026-01-02", amount: 120 }
  ]);
  assert.match(vendorResult.results.get("overpayment").error, /exceeds/);
  assert.equal(vendorResult.payable, 100);
  assert.equal(vendorResult.cash, 0);

  const result = calculate("customer", [
    { id: "sale", type: "sale", method: "credit", date: "2026-01-01", amount: 100 },
    { id: "overcollection", type: "collection", date: "2026-01-02", amount: 120 },
    { id: "collection", type: "collection", date: "2026-01-03", amount: 100 },
    { id: "extra", type: "collection", date: "2026-01-04", amount: 1 }
  ]);

  assert.match(result.results.get("overcollection").error, /exceeds/);
  assert.match(result.results.get("extra").error, /no customer receivable/);
  assert.equal(result.receivable, 0);
  assert.equal(result.cash, 100);
  assert.equal(result.revenue, 100);
});
