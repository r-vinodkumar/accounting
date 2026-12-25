(function (root) {
  "use strict";

  function roundMoney(value) {
    return Math.round((value + Number.EPSILON) * 100) / 100;
  }

  function amountValue(value) {
    const amount = Number(value);
    return Number.isFinite(amount) ? roundMoney(amount) : 0;
  }

  function calculate(events) {
    const sorted = events.map(function (event, index) {
      return { event: event, index: index };
    }).sort(function (a, b) {
      return String(a.event.date).localeCompare(String(b.event.date)) || a.index - b.index;
    });
    const loans = new Map();
    const lenderRows = [];
    const borrowerRows = [];
    const journalEntries = [];
    const results = new Map();
    let receivable = 0;
    let payable = 0;
    let lenderCash = 0;
    let borrowerCash = 0;

    sorted.forEach(function (item) {
      const event = item.event;
      const amount = amountValue(event.amount);
      let error = "";
      let postedAmount = 0;
      let loan = event.loanId ? loans.get(event.loanId) : null;

      if (!event.date) {
        error = "Add a transaction date.";
      } else if (event.type === "loan") {
        if (!(amount > 0)) {
          error = "Enter a loan amount greater than zero.";
        } else if (loans.has(event.id)) {
          error = "Loan identifiers must be unique.";
        } else {
          postedAmount = amount;
          loan = {
            id: event.id,
            lenderLabel: event.lenderLabel || event.label || "Intercompany receivable",
            borrowerLabel: event.borrowerLabel || event.label || "Intercompany payable",
            balance: amount,
            status: "open",
            movements: [{ date: event.date, description: "Loan issued", change: amount, balance: amount }]
          };
          loans.set(event.id, loan);
          receivable = roundMoney(receivable + amount);
          payable = roundMoney(payable + amount);
          lenderCash = roundMoney(lenderCash - amount);
          borrowerCash = roundMoney(borrowerCash + amount);
          lenderRows.push({ date: event.date, label: loan.lenderLabel, debit: amount, credit: 0, balance: receivable, type: event.type });
          borrowerRows.push({ date: event.date, label: loan.borrowerLabel, debit: 0, credit: amount, balance: payable, type: event.type });
          journalEntries.push(
            { date: event.date, description: "Loan issued", entity: "lender", account: loan.lenderLabel, debit: amount, credit: 0 },
            { date: event.date, description: "Loan issued", entity: "lender", account: "Cash", debit: 0, credit: amount },
            { date: event.date, description: "Loan issued", entity: "borrower", account: "Cash", debit: amount, credit: 0 },
            { date: event.date, description: "Loan issued", entity: "borrower", account: loan.borrowerLabel, debit: 0, credit: amount }
          );
        }
      } else if (!loan) {
        error = "Select a loan that exists on or before this date.";
      } else if (loan.status === "closed") {
        error = "This loan is already closed.";
      } else if (event.type === "repayment") {
        if (!(amount > 0)) {
          error = "Enter a repayment amount greater than zero.";
        } else if (amount > loan.balance) {
          error = "Repayment exceeds this loan's outstanding principal.";
        } else {
          postedAmount = amount;
        }
      } else if (event.type === "closure") {
        if (!(loan.balance > 0)) {
          error = "This loan has no outstanding principal to close.";
        } else {
          postedAmount = loan.balance;
        }
      } else {
        error = "Choose a supported transaction type.";
      }

      if (event.type === "repayment" || event.type === "closure") {
        if (!error) {
          loan.balance = roundMoney(loan.balance - postedAmount);
          loan.movements.push({
            date: event.date,
            description: event.type === "closure" ? "Loan closure · settle remaining principal" : event.label || "Principal repayment",
            change: -postedAmount,
            balance: loan.balance
          });
          receivable = roundMoney(receivable - postedAmount);
          payable = roundMoney(payable - postedAmount);
          lenderCash = roundMoney(lenderCash + postedAmount);
          borrowerCash = roundMoney(borrowerCash - postedAmount);
          if (event.type === "closure") loan.status = "closed";
          const description = event.label || "Principal repayment";
          lenderRows.push({ date: event.date, label: event.type === "closure" ? "Close · " + loan.lenderLabel : description + " · " + loan.lenderLabel, debit: 0, credit: postedAmount, balance: receivable, type: event.type });
          borrowerRows.push({ date: event.date, label: event.type === "closure" ? "Close · " + loan.borrowerLabel : description + " · " + loan.borrowerLabel, debit: postedAmount, credit: 0, balance: payable, type: event.type });
          const journalDescription = event.type === "closure" ? "Loan closure" : description;
          journalEntries.push(
            { date: event.date, description: journalDescription, entity: "lender", account: "Cash", debit: postedAmount, credit: 0 },
            { date: event.date, description: journalDescription, entity: "lender", account: loan.lenderLabel, debit: 0, credit: postedAmount },
            { date: event.date, description: journalDescription, entity: "borrower", account: loan.borrowerLabel, debit: postedAmount, credit: 0 },
            { date: event.date, description: journalDescription, entity: "borrower", account: "Cash", debit: 0, credit: postedAmount }
          );
        }
      }

      results.set(event.id, {
        error: error,
        postedAmount: postedAmount,
        balance: loan ? loan.balance : null,
        status: loan ? loan.status : null,
        loanLabel: loan ? loan.lenderLabel + " ↔ " + loan.borrowerLabel : null
      });
    });

    return {
      lenderRows: lenderRows,
      borrowerRows: borrowerRows,
      journalEntries: journalEntries,
      results: results,
      loans: Array.from(loans.values()),
      receivable: receivable,
      payable: payable,
      lenderCash: lenderCash,
      borrowerCash: borrowerCash,
      lenderAssets: roundMoney(lenderCash + receivable),
      lenderLiabilitiesEquity: 0,
      borrowerAssets: roundMoney(borrowerCash),
      borrowerLiabilitiesEquity: roundMoney(payable)
    };
  }

  const api = { calculate: calculate, roundMoney: roundMoney };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.IntercompanyLedger = api;
}(typeof globalThis !== "undefined" ? globalThis : this));
