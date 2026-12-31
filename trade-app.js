(function () {
  "use strict";

  function dateInputValue(date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  }

  function daysAgo(days) {
    const date = new Date();
    date.setDate(date.getDate() - days);
    return dateInputValue(date);
  }

  const model = document.body.dataset.model;
  const today = dateInputValue(new Date());
  const counterpartyInput = document.querySelector("#counterparty-name");
  const currencyInput = document.querySelector("#currency");
  const eventList = document.querySelector("#event-list");
  const defaultAmount = model === "vendor" ? 10000 : 12000;
  let currency = currencyInput.value;
  let nextId = 4;
  let events = model === "vendor"
    ? [
      { id: "purchase-1", type: "purchase", method: "cash", date: daysAgo(30), amount: defaultAmount },
      { id: "purchase-2", type: "purchase", method: "credit", date: daysAgo(30), amount: defaultAmount },
      { id: "payment-3", type: "payment", date: daysAgo(5), amount: 4000 }
    ]
    : [
      { id: "sale-1", type: "sale", method: "cash", date: daysAgo(30), amount: defaultAmount },
      { id: "sale-2", type: "sale", method: "credit", date: daysAgo(30), amount: defaultAmount },
      { id: "collection-3", type: "collection", date: daysAgo(5), amount: 5000 }
    ];

  function text(value, fallback) {
    return String(value || "").trim() || fallback;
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

  function addRow(target, cells) {
    const row = document.createElement("tr");
    cells.forEach(function (cell) {
      row.appendChild(makeCell(cell.text, cell.className));
    });
    target.appendChild(row);
  }

  function accountDisplayName(name) {
    if (name === "Accounts Payable") return "Accounts Payable · " + text(counterpartyInput.value, "Vendor");
    if (name === "Accounts Receivable") return "Accounts Receivable · " + text(counterpartyInput.value, "Customer");
    return name;
  }

  function drawJournalEntries(result) {
    const target = document.querySelector("#journal-entries");
    target.replaceChildren();
    if (!result.journalEntries.length) {
      const row = document.createElement("tr");
      row.className = "empty-row";
      const cell = makeCell("No posted journal entries yet", "");
      cell.colSpan = 5;
      row.appendChild(cell);
      target.appendChild(row);
      return;
    }
    result.journalEntries.forEach(function (entry) {
      addRow(target, [
        { text: formatDate(entry.date) },
        { text: entry.description },
        { text: accountDisplayName(entry.account) },
        { text: entry.debit ? format(entry.debit) : "—", className: "numeric" },
        { text: entry.credit ? format(entry.credit) : "—", className: "numeric" }
      ]);
    });
  }

  function drawLedgers(result) {
    const target = document.querySelector("#account-ledgers");
    target.replaceChildren();
    if (!result.accounts.length) {
      const empty = document.createElement("p");
      empty.className = "empty-events";
      empty.textContent = "Add a transaction to start building the account ledgers.";
      target.appendChild(empty);
      return;
    }
    result.accounts.forEach(function (account) {
      const card = document.createElement("article");
      card.className = "detail-card ledger-card";
      const header = document.createElement("div");
      header.className = "card-topline";
      const titleGroup = document.createElement("div");
      const overline = document.createElement("span");
      overline.className = "card-overline";
      overline.textContent = account.normalSide.toUpperCase() + " BALANCE";
      const title = document.createElement("h3");
      title.textContent = accountDisplayName(account.name);
      titleGroup.appendChild(overline);
      titleGroup.appendChild(title);
      const tag = document.createElement("span");
      tag.className = "account-tag " + (account.normalSide === "debit" ? "asset-tag" : account.name === "Revenue" ? "equity-tag" : "liability-tag");
      tag.textContent = account.normalSide === "debit" ? "ASSET" : account.name === "Revenue" ? "EQUITY · REVENUE" : "LIABILITY";
      header.appendChild(titleGroup);
      header.appendChild(tag);
      card.appendChild(header);

      const scroll = document.createElement("div");
      scroll.className = "table-scroll";
      const table = document.createElement("table");
      table.innerHTML = "<thead><tr><th>DATE / EVENT</th><th class=\"numeric\">DEBIT</th><th class=\"numeric\">CREDIT</th><th class=\"numeric\">BALANCE</th></tr></thead>";
      const body = document.createElement("tbody");
      account.rows.forEach(function (entry) {
        addRow(body, [
          { text: formatDate(entry.date) + " · " + entry.description },
          { text: entry.debit ? format(entry.debit) : "—", className: "numeric" },
          { text: entry.credit ? format(entry.credit) : "—", className: "numeric" },
          { text: format(entry.balance), className: "numeric" }
        ]);
      });
      table.appendChild(body);
      scroll.appendChild(table);
      card.appendChild(scroll);
      const total = document.createElement("div");
      total.className = "ledger-total";
      const label = document.createElement("span");
      label.textContent = accountDisplayName(account.name);
      const balance = document.createElement("strong");
      balance.textContent = format(account.balance);
      total.appendChild(label);
      total.appendChild(balance);
      card.appendChild(total);
      target.appendChild(card);
    });
  }

  function addBalanceLine(target, label, value, subtotal) {
    const line = document.createElement("div");
    line.className = "balance-line" + (subtotal ? " balance-subtotal" : "");
    const name = document.createElement("span");
    name.textContent = label;
    const amount = document.createElement("strong");
    amount.textContent = format(value);
    line.appendChild(name);
    line.appendChild(amount);
    target.appendChild(line);
  }

  function drawBalanceSheet(result) {
    const target = document.querySelector("#balance-cards");
    target.replaceChildren();
    const card = document.createElement("article");
    card.className = "detail-card balance-card";
    const header = document.createElement("div");
    header.className = "balance-card-header";
    const heading = document.createElement("div");
    const overline = document.createElement("span");
    overline.className = "card-overline";
    const datedEvents = events.map(function (event) { return event.date; }).filter(Boolean).sort();
    overline.textContent = "SCENARIO · AS OF " + formatDate(datedEvents.length ? datedEvents[datedEvents.length - 1] : today);
    const title = document.createElement("h3");
    title.textContent = text(counterpartyInput.value, model === "vendor" ? "Vendor" : "Customer");
    heading.appendChild(overline);
    heading.appendChild(title);
    const icon = document.createElement("span");
    icon.className = "balance-icon";
    icon.textContent = model === "vendor" ? "↙" : "↗";
    header.appendChild(heading);
    header.appendChild(icon);
    card.appendChild(header);

    const lines = document.createElement("div");
    lines.className = "balance-lines";
    const assetCategory = document.createElement("div");
    assetCategory.className = "balance-category";
    assetCategory.textContent = "ASSETS";
    lines.appendChild(assetCategory);
    addBalanceLine(lines, "Cash · net movement", result.cash);
    if (model === "vendor") {
      addBalanceLine(lines, "Inventory · purchases", result.inventory);
    } else {
      addBalanceLine(lines, "Accounts receivable · " + text(counterpartyInput.value, "Customer"), result.receivable);
    }
    addBalanceLine(lines, "Total assets", result.assets, true);

    const liabilityCategory = document.createElement("div");
    liabilityCategory.className = "balance-category liabilities-category";
    liabilityCategory.textContent = "LIABILITIES & EQUITY";
    lines.appendChild(liabilityCategory);
    if (model === "vendor") {
      addBalanceLine(lines, "Accounts payable · " + text(counterpartyInput.value, "Vendor"), result.payable);
      addBalanceLine(lines, "Equity · net scenario movement", result.equity);
    } else {
      addBalanceLine(lines, "Liabilities · scenario only", result.liabilities);
      addBalanceLine(lines, "Equity · revenue, before costs", result.equity);
    }
    addBalanceLine(lines, "Total liabilities & equity", result.totalLiabilitiesEquity, true);
    card.appendChild(lines);

    const balanced = Math.abs(result.assets - result.totalLiabilitiesEquity) < 0.005;
    const status = document.createElement("div");
    status.className = "balanced-indicator" + (balanced ? "" : " unbalanced");
    const mark = document.createElement("span");
    mark.textContent = balanced ? "✓" : "!";
    const statusText = document.createElement("span");
    statusText.textContent = balanced ? "BALANCED" : "OUT OF BALANCE";
    status.appendChild(mark);
    status.appendChild(statusText);
    card.appendChild(status);
    target.appendChild(card);
    document.querySelector("#balance-summary").textContent = balanced ? "Balanced" : "Review balance";
    document.querySelector("#balance-summary").classList.toggle("summary-warning", !balanced);
  }

  function updateEventStatuses(result) {
    document.querySelectorAll(".event-card").forEach(function (card) {
      const state = result.results.get(card.dataset.eventId);
      const errorElement = card.querySelector(".event-error");
      const statusElement = card.querySelector(".event-status");
      card.classList.toggle("event-invalid", Boolean(state && state.error));
      errorElement.textContent = state ? state.error : "";
      errorElement.hidden = !state || !state.error;
      statusElement.textContent = state && !state.error
        ? "POSTED · " + format(state.postedAmount) + (state.balance == null ? "" : " · BALANCE " + format(state.balance))
        : "";
      statusElement.hidden = !state || Boolean(state.error);
    });
  }

  function renderOutputs() {
    const result = window.TradeLedger.calculate(model, events);
    drawJournalEntries(result);
    drawLedgers(result);
    drawBalanceSheet(result);
    updateEventStatuses(result);
    document.querySelector("#event-count").textContent = events.length + (events.length === 1 ? " event" : " events");
    document.querySelector("#event-count-inline").textContent = String(events.length);
    const summary = model === "vendor"
      ? "Cash " + format(result.cash) + " · Payable " + format(result.payable)
      : "Cash " + format(result.cash) + " · Receivable " + format(result.receivable);
    document.querySelector("#ledger-summary").textContent = summary;
  }

  function field(event, key, label, type) {
    const wrapper = document.createElement("div");
    wrapper.className = "event-field";
    const fieldLabel = document.createElement("label");
    fieldLabel.textContent = label;
    const input = document.createElement("input");
    input.className = "event-input";
    input.type = type;
    input.value = event[key] == null ? "" : event[key];
    input.setAttribute("aria-label", label + " · " + event.title);
    if (type === "number") {
      input.min = "0.01";
      input.step = "0.01";
      input.inputMode = "decimal";
    }
    fieldLabel.appendChild(input);
    wrapper.appendChild(fieldLabel);
    input.addEventListener("input", function () {
      event[key] = type === "number" && input.value !== "" ? Number(input.value) : input.value;
      renderOutputs();
    });
    return wrapper;
  }

  function eventTitle(event) {
    if (event.type === "payment") return "Supplier payment";
    if (event.type === "collection") return "Customer collection";
    if (event.type === "purchase") return event.method === "cash" ? "Cash purchase" : "Credit purchase";
    return event.method === "cash" ? "Cash sale" : "Credit sale";
  }

  function renderEvents() {
    eventList.replaceChildren();
    const visible = events.slice().sort(function (a, b) {
      return String(a.date || "").localeCompare(String(b.date || "")) || events.indexOf(a) - events.indexOf(b);
    });
    if (!visible.length) {
      const empty = document.createElement("div");
      empty.className = "empty-events";
      empty.textContent = "No events yet. Add a transaction to start building the account balances.";
      eventList.appendChild(empty);
    }
    visible.forEach(function (event) {
      event.title = eventTitle(event);
      const card = document.createElement("article");
      card.className = "event-card";
      card.dataset.eventId = event.id;
      const heading = document.createElement("div");
      heading.className = "event-card-header";
      const kind = document.createElement("div");
      kind.className = "event-kind";
      const icon = document.createElement("span");
      icon.className = "event-kind-icon";
      icon.textContent = event.type === "payment" || event.method === "cash" ? "↙" : "↗";
      const title = document.createElement("span");
      title.textContent = event.title;
      kind.appendChild(icon);
      kind.appendChild(title);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "delete-event";
      remove.setAttribute("aria-label", "Delete " + event.title);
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
      fields.appendChild(field(event, "date", "Date", "date"));
      const amountLabel = event.type === "payment" ? "Payment amount · " + currency
        : event.type === "collection" ? "Collection amount · " + currency
          : event.type === "purchase" ? "Purchase amount · " + currency : "Sale amount · " + currency;
      fields.appendChild(field(event, "amount", amountLabel, "number"));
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
  }

  function addEvent(action) {
    const id = action + "-" + nextId++;
    const event = { id: id, date: today, amount: model === "vendor" ? 5000 : 6000 };
    if (action.indexOf("purchase-") === 0) {
      event.type = "purchase";
      event.method = action.slice("purchase-".length);
    } else if (action.indexOf("sale-") === 0) {
      event.type = "sale";
      event.method = action.slice("sale-".length);
    } else {
      event.type = action;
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
  counterpartyInput.addEventListener("input", renderOutputs);
  currencyInput.addEventListener("change", function () {
    currency = currencyInput.value;
    renderEvents();
    renderOutputs();
  });

  renderEvents();
  renderOutputs();
}());
