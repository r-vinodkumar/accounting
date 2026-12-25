(function () {
  "use strict";

  function dateInputValue(date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  }

  const today = dateInputValue(new Date());
  const priorMonth = new Date();
  priorMonth.setDate(priorMonth.getDate() - 30);
  const fiveDaysAgo = new Date();
  fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5);
  let nextId = 3;
  let events = [
    { id: "loan-1", type: "loan", date: dateInputValue(priorMonth), lenderLabel: "Receivable from Company B", borrowerLabel: "Payable to Company A", amount: 50000 },
    { id: "repayment-2", type: "repayment", date: dateInputValue(fiveDaysAgo), label: "Quarterly repayment", amount: 8000, loanId: "loan-1" }
  ];
  let currency = "USD";

  const $ = function (selector) { return document.querySelector(selector); };
  const eventList = $("#event-list");
  const lenderNameInput = $("#lender-name");
  const borrowerNameInput = $("#borrower-name");
  const currencyInput = $("#currency");

  function text(value) {
    return String(value || "").trim() || "Company";
  }

  function format(value) {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value);
  }

  function formatDate(value) {
    if (!value) return "—";
    const parts = value.split("-");
    return parts.length === 3 ? parts[1] + "/" + parts[2] + "/" + parts[0].slice(2) : value;
  }

  function makeCell(content, className) {
    const cell = document.createElement("td");
    cell.textContent = content;
    if (className) cell.className = className;
    return cell;
  }

  function drawRows(target, rows) {
    target.replaceChildren();
    if (!rows.length) {
      const row = document.createElement("tr");
      row.className = "empty-row";
      const cell = makeCell("No posted transactions yet", "");
      cell.colSpan = 4;
      row.appendChild(cell);
      target.appendChild(row);
      return;
    }
    rows.forEach(function (entry) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(formatDate(entry.date) + " · " + entry.label));
      const debit = makeCell(entry.debit ? format(entry.debit) : "—", "numeric");
      const credit = makeCell(entry.credit ? format(entry.credit) : "—", "numeric");
      const balance = makeCell(format(entry.balance), "numeric");
      row.appendChild(debit);
      row.appendChild(credit);
      row.appendChild(balance);
      target.appendChild(row);
    });
  }

  function drawJournalEntries(rows, lender, borrower) {
    const target = $("#journal-entries");
    target.replaceChildren();
    if (!rows.length) {
      const row = document.createElement("tr");
      row.className = "empty-row";
      const cell = makeCell("No posted journal entries yet", "");
      cell.colSpan = 6;
      row.appendChild(cell);
      target.appendChild(row);
      return;
    }
    rows.forEach(function (entry) {
      const row = document.createElement("tr");
      row.appendChild(makeCell(formatDate(entry.date)));
      row.appendChild(makeCell(entry.description));
      row.appendChild(makeCell((entry.entity === "lender" ? "Lender · " : "Borrower · ") + (entry.entity === "lender" ? lender : borrower)));
      row.appendChild(makeCell(entry.account));
      row.appendChild(makeCell(entry.debit ? format(entry.debit) : "—", "numeric"));
      row.appendChild(makeCell(entry.credit ? format(entry.credit) : "—", "numeric"));
      target.appendChild(row);
    });
  }

  function drawBalanceNote(target, loans, side) {
    target.replaceChildren();
    if (!loans.length) {
      const empty = document.createElement("p");
      empty.className = "balance-note-empty";
      empty.textContent = "No posted intercompany transactions.";
      target.appendChild(empty);
      return;
    }

    loans.forEach(function (loan) {
      const group = document.createElement("section");
      group.className = "balance-note-loan";
      const heading = document.createElement("div");
      heading.className = "balance-note-loan-heading";
      const name = document.createElement("strong");
      name.textContent = side === "lender" ? loan.lenderLabel : loan.borrowerLabel;
      const current = document.createElement("span");
      current.textContent = format(loan.balance);
      heading.appendChild(name);
      heading.appendChild(current);
      group.appendChild(heading);

      loan.movements.forEach(function (movement) {
        const row = document.createElement("div");
        row.className = "balance-note-movement";
        const transaction = document.createElement("span");
        transaction.textContent = formatDate(movement.date) + " · " + movement.description;
        const change = document.createElement("span");
        change.className = movement.change < 0 ? "balance-note-decrease" : "balance-note-increase";
        change.textContent = (movement.change > 0 ? "+" : "") + format(movement.change);
        const balance = document.createElement("span");
        balance.textContent = format(movement.balance);
        row.appendChild(transaction);
        row.appendChild(change);
        row.appendChild(balance);
        group.appendChild(row);
      });
      target.appendChild(group);
    });
  }

  function renderOutputs() {
    const lender = text(lenderNameInput.value);
    const borrower = text(borrowerNameInput.value);
    const result = window.IntercompanyLedger.calculate(events);
    $("#lender-ledger-title").textContent = lender;
    $("#borrower-ledger-title").textContent = borrower;
    $("#lender-bs-title").textContent = lender;
    $("#borrower-bs-title").textContent = borrower;
    drawRows($("#lender-ledger"), result.lenderRows);
    drawRows($("#borrower-ledger"), result.borrowerRows);
    drawJournalEntries(result.journalEntries, lender, borrower);
    $("#lender-receivable").textContent = format(result.receivable);
    $("#borrower-payable").textContent = format(result.payable);
    $("#lender-cash").textContent = format(result.lenderCash);
    $("#lender-bs-receivable").textContent = format(result.receivable);
    drawBalanceNote($("#lender-balance-note"), result.loans, "lender");
    $("#lender-assets").textContent = format(result.lenderAssets);
    $("#lender-equity").textContent = format(result.lenderLiabilitiesEquity);
    $("#borrower-cash").textContent = format(result.borrowerCash);
    $("#borrower-assets").textContent = format(result.borrowerAssets);
    $("#borrower-bs-payable").textContent = format(result.payable);
    drawBalanceNote($("#borrower-balance-note"), result.loans, "borrower");
    $("#borrower-equity").textContent = format(0);
    $("#borrower-total").textContent = format(result.borrowerLiabilitiesEquity);
    $("#ledger-summary").textContent = "Receivable " + format(result.receivable) + " · Payable " + format(result.payable);
    const datedEvents = events.map(function (event) { return event.date; }).filter(Boolean).sort();
    const throughDate = datedEvents.length ? datedEvents[datedEvents.length - 1] : today;
    document.querySelectorAll("[data-as-of]").forEach(function (element) {
      element.textContent = formatDate(throughDate);
    });

    const lenderBalanced = Math.abs(result.lenderAssets - result.lenderLiabilitiesEquity) < 0.005;
    const borrowerBalanced = Math.abs(result.borrowerAssets - result.borrowerLiabilitiesEquity) < 0.005;
    setBalanceStatus($("#lender-balance-status"), lenderBalanced);
    setBalanceStatus($("#borrower-balance-status"), borrowerBalanced);
    const bothBalanced = lenderBalanced && borrowerBalanced;
    $("#balance-summary").textContent = bothBalanced ? "Both entities balanced" : "Review balance";
    $("#balance-summary").classList.toggle("summary-warning", !bothBalanced);

    document.querySelectorAll(".event-card").forEach(function (card) {
      const state = result.results.get(card.dataset.eventId);
      const errorElement = card.querySelector(".event-error");
      const statusElement = card.querySelector(".event-status");
      card.classList.toggle("event-invalid", Boolean(state && state.error));
      errorElement.textContent = state ? state.error : "";
      errorElement.hidden = !state || !state.error;
      statusElement.textContent = state && state.status === "closed" ? "CLOSED" : state && state.status === "open" ? "POSTED · " + format(state.balance) + " OPEN" : "NOT POSTED";
      statusElement.className = "event-status" + (state && state.status === "closed" ? " closed" : "");
      statusElement.hidden = Boolean(state && state.error) || !state || !state.status;
    });
    $("#event-count").textContent = events.length + (events.length === 1 ? " event" : " events");
    $("#event-count-inline").textContent = String(events.length);
    updateLoanControls();
  }

  function setBalanceStatus(element, balanced) {
    element.parentElement.classList.toggle("unbalanced", !balanced);
    element.textContent = balanced ? "BALANCED" : "OUT OF BALANCE";
  }

  function sortedEvents() {
    return events.slice().sort(function (a, b) {
      return String(a.date).localeCompare(String(b.date)) || events.indexOf(a) - events.indexOf(b);
    });
  }

  function loanEvents() {
    return events.filter(function (event) { return event.type === "loan"; });
  }

  function updateLoanControls() {
    const loans = loanEvents();
    document.querySelectorAll("[data-loan-select]").forEach(function (select) {
      const current = select.value || select.dataset.selected || "";
      select.replaceChildren();
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Select a loan";
      select.appendChild(placeholder);
      loans.forEach(function (loan) {
        const option = document.createElement("option");
        option.value = loan.id;
        option.textContent = loan.lenderLabel + " ↔ " + loan.borrowerLabel;
        select.appendChild(option);
      });
      if (loans.some(function (loan) { return loan.id === current; })) {
        select.value = current;
      } else {
        select.value = "";
      }
      select.dataset.selected = select.value;
      select.disabled = loans.length === 0;
    });
    document.querySelectorAll("[data-add='repayment'], [data-add='closure']").forEach(function (button) {
      button.disabled = loans.length === 0;
    });
    $("#no-loans-hint").hidden = loans.length !== 0;
  }

  function createInputField(event, key, label, options) {
    const wrapper = document.createElement("div");
    wrapper.className = "event-field" + (options.wide ? " event-field-wide" : "");
    const fieldLabel = document.createElement("label");
    fieldLabel.textContent = label;
    const input = document.createElement(options.select ? "select" : "input");
    input.className = options.select ? "loan-select" : "event-input";
    input.setAttribute("aria-label", label + (event.lenderLabel || event.borrowerLabel || event.label ? " for " + (event.lenderLabel || event.borrowerLabel || event.label) : ""));
    if (options.select) {
      input.dataset.loanSelect = "true";
      input.dataset.selected = event.loanId || "";
    } else {
      input.type = options.type;
      input.value = event[key] == null ? "" : event[key];
      if (options.type === "number") {
        input.min = "0.01";
        input.step = "0.01";
        input.inputMode = "decimal";
      }
      if (key === "label") input.maxLength = 60;
    }
    input.addEventListener(options.select ? "change" : "input", function () {
      event[key] = options.select ? input.value : options.type === "number" && input.value !== "" ? Number(input.value) : input.value;
      if (options.select) input.dataset.selected = input.value;
      renderOutputs();
      if (key === "label") updateLoanControls();
    });
    fieldLabel.appendChild(input);
    wrapper.appendChild(fieldLabel);
    return wrapper;
  }

  function renderEvents() {
    eventList.replaceChildren();
    const visible = sortedEvents();
    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "empty-events";
      empty.textContent = "No events yet. Add a loan to start building both ledgers.";
      eventList.appendChild(empty);
    }
    visible.forEach(function (event) {
      const card = document.createElement("article");
      card.className = "event-card";
      card.dataset.eventId = event.id;
      const heading = document.createElement("div");
      heading.className = "event-card-header";
      const kind = document.createElement("div");
      kind.className = "event-kind";
      kind.dataset.kind = event.type;
      const icon = document.createElement("span");
      icon.className = "event-kind-icon";
      icon.textContent = event.type === "loan" ? "↗" : event.type === "repayment" ? "↙" : "✓";
      const title = document.createElement("span");
      title.textContent = event.type === "loan" ? "New loan" : event.type === "repayment" ? "Repayment" : "Loan closure";
      kind.appendChild(icon);
      kind.appendChild(title);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "delete-event";
      remove.setAttribute("aria-label", "Delete " + title.textContent);
      remove.title = "Delete event";
      remove.textContent = "×";
      remove.addEventListener("click", function () {
        events = events.filter(function (item) { return item.id !== event.id; });
        renderEvents();
        renderOutputs();
      });
      heading.appendChild(kind);
      heading.appendChild(remove);
      card.appendChild(heading);

      const fields = document.createElement("div");
      fields.className = "event-fields";
      fields.appendChild(createInputField(event, "date", "Date", { type: "date" }));
      if (event.type === "loan") {
        fields.appendChild(createInputField(event, "amount", "Principal · " + currency, { type: "number" }));
        fields.appendChild(createInputField(event, "lenderLabel", "Lender book name", { type: "text" }));
        fields.appendChild(createInputField(event, "borrowerLabel", "Borrower book name", { type: "text" }));
      } else {
        fields.appendChild(createInputField(event, "loanId", "Related loan", { select: true }));
        if (event.type === "repayment") {
          fields.appendChild(createInputField(event, "amount", "Principal paid · " + currency, { type: "number", wide: true }));
          fields.appendChild(createInputField(event, "label", "Description", { type: "text", wide: true }));
        } else {
          const note = document.createElement("div");
          note.className = "event-field event-field-wide";
          note.innerHTML = '<span class="field-label">SETTLEMENT</span><span class="event-input" style="display:block">Closes remaining principal automatically</span>';
          fields.appendChild(note);
        }
      }
      card.appendChild(fields);
      const error = document.createElement("p");
      error.className = "event-error";
      error.hidden = true;
      card.appendChild(error);
      const status = document.createElement("span");
      status.className = "event-status";
      status.hidden = true;
      card.appendChild(status);
      eventList.appendChild(card);
    });
    updateLoanControls();
  }

  function addEvent(type) {
    const id = type + "-" + nextId++;
    const event = { id: id, type: type, date: today };
    if (type === "loan") {
      event.lenderLabel = "Receivable from " + text(borrowerNameInput.value);
      event.borrowerLabel = "Payable to " + text(lenderNameInput.value);
      event.amount = 25000;
    } else {
      const currentLoans = window.IntercompanyLedger.calculate(events).loans;
      const openLoan = currentLoans.find(function (loan) { return loan.status === "open" && loan.balance > 0; });
      event.loanId = openLoan ? openLoan.id : loanEvents()[0].id;
      if (type === "repayment") {
        event.label = "Principal repayment";
        event.amount = 5000;
      }
    }
    events.push(event);
    renderEvents();
    renderOutputs();
    const added = eventList.querySelector('[data-event-id="' + id + '"]');
    if (added) added.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  document.querySelectorAll("[data-add]").forEach(function (button) {
    button.addEventListener("click", function () { addEvent(button.dataset.add); });
  });
  lenderNameInput.addEventListener("input", renderOutputs);
  borrowerNameInput.addEventListener("input", renderOutputs);
  currencyInput.addEventListener("change", function () {
    currency = currencyInput.value;
    renderEvents();
    renderOutputs();
  });

  renderEvents();
  renderOutputs();
}());
