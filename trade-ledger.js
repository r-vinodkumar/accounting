(function (root) {
  "use strict";

  function roundMoney(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  function amountValue(value) {
    const amount = Number(value);
    return Number.isFinite(amount) ? roundMoney(amount) : 0;
  }

  function calculate(kind, events) {
    if (kind !== "vendor" && kind !== "customer") {
      throw new TypeError("Choose vendor or customer accounting.");
    }

    const accounts = new Map();
    const journalEntries = [];
    const results = new Map();
    const sorted = events.map(function (event, index) {
      return { event: event, index: index };
    }).sort(function (a, b) {
      return String(a.event.date || "").localeCompare(String(b.event.date || "")) || a.index - b.index;
    });
    let cash = 0;
    let inventory = 0;
    let payable = 0;
    let receivable = 0;
    let revenue = 0;

    function post(date, description, accountName, debit, credit, normalSide) {
      let account = accounts.get(accountName);
      if (!account) {
        account = { name: accountName, normalSide: normalSide, balance: 0, rows: [] };
        accounts.set(accountName, account);
      }
      account.balance = roundMoney(account.balance + (normalSide === "debit" ? debit - credit : credit - debit));
      const entry = {
        date: date,
        description: description,
        account: accountName,
        debit: debit,
        credit: credit,
        balance: account.balance
      };
      account.rows.push(entry);
      journalEntries.push(entry);
    }

    sorted.forEach(function (item) {
      const event = item.event;
      const amount = amountValue(event.amount);
      const supportedType = kind === "vendor"
        ? event.type === "purchase" || event.type === "payment"
        : event.type === "sale" || event.type === "collection";
      let error = "";
      let postedAmount = 0;
      let balance = null;
      const description = event.type === "purchase"
        ? event.method === "cash" ? "Cash purchase" : "Credit purchase"
        : event.type === "payment" ? "Supplier payment"
          : event.type === "sale" ? event.method === "cash" ? "Cash sale" : "Credit sale"
            : event.type === "collection" ? "Customer collection" : "Transaction";

      if (!event.date) {
        error = "Add a transaction date.";
      } else if (!supportedType) {
        error = "This event does not belong to the selected accounting model.";
      } else if (!(amount > 0)) {
        error = "Enter an amount greater than zero.";
      } else if (kind === "vendor" && event.type === "purchase" && event.method !== "cash" && event.method !== "credit") {
        error = "Choose cash or credit for the purchase.";
      } else if (kind === "customer" && event.type === "sale" && event.method !== "cash" && event.method !== "credit") {
        error = "Choose cash or credit for the sale.";
      } else if (event.type === "purchase") {
        postedAmount = amount;
        inventory = roundMoney(inventory + amount);
        if (event.method === "cash") {
          cash = roundMoney(cash - amount);
          post(event.date, description, "Inventory", amount, 0, "debit");
          post(event.date, description, "Cash", 0, amount, "debit");
        } else {
          payable = roundMoney(payable + amount);
          post(event.date, description, "Inventory", amount, 0, "debit");
          post(event.date, description, "Accounts Payable", 0, amount, "credit");
        }
        balance = event.method === "cash" ? cash : payable;
      } else if (event.type === "payment") {
        if (!(payable > 0)) {
          error = "There is no supplier payable to settle.";
        } else if (amount > payable) {
          error = "Payment exceeds the outstanding supplier payable.";
        } else {
          postedAmount = amount;
          payable = roundMoney(payable - amount);
          cash = roundMoney(cash - amount);
          post(event.date, description, "Accounts Payable", amount, 0, "credit");
          post(event.date, description, "Cash", 0, amount, "debit");
          balance = payable;
        }
      } else if (event.type === "sale") {
        postedAmount = amount;
        revenue = roundMoney(revenue + amount);
        if (event.method === "cash") {
          cash = roundMoney(cash + amount);
          post(event.date, description, "Cash", amount, 0, "debit");
          post(event.date, description, "Revenue", 0, amount, "credit");
          balance = cash;
        } else {
          receivable = roundMoney(receivable + amount);
          post(event.date, description, "Accounts Receivable", amount, 0, "debit");
          post(event.date, description, "Revenue", 0, amount, "credit");
          balance = receivable;
        }
      } else if (event.type === "collection") {
        if (!(receivable > 0)) {
          error = "There is no customer receivable to collect.";
        } else if (amount > receivable) {
          error = "Collection exceeds the outstanding customer receivable.";
        } else {
          postedAmount = amount;
          receivable = roundMoney(receivable - amount);
          cash = roundMoney(cash + amount);
          post(event.date, description, "Cash", amount, 0, "debit");
          post(event.date, description, "Accounts Receivable", 0, amount, "debit");
          balance = receivable;
        }
      }

      results.set(event.id, {
        error: error,
        postedAmount: postedAmount,
        balance: balance,
        description: description
      });
    });

    const assets = roundMoney(cash + (kind === "vendor" ? inventory : receivable));
    const liabilities = kind === "vendor" ? payable : 0;
    const equity = kind === "vendor" ? roundMoney(assets - liabilities) : revenue;
    return {
      accounts: Array.from(accounts.values()),
      journalEntries: journalEntries,
      results: results,
      cash: cash,
      inventory: inventory,
      payable: payable,
      receivable: receivable,
      revenue: revenue,
      assets: assets,
      liabilities: liabilities,
      equity: equity,
      totalLiabilitiesEquity: roundMoney(liabilities + equity)
    };
  }

  const api = { calculate: calculate, roundMoney: roundMoney };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.TradeLedger = api;
}(typeof globalThis !== "undefined" ? globalThis : this));
