(function () {
  "use strict";

  const searchInput = document.querySelector("#concept-query");
  const cards = Array.from(document.querySelectorAll("[data-concept]"));
  const count = document.querySelector("#concept-count");
  const noResults = document.querySelector("#no-concepts");
  const params = new URLSearchParams(window.location.search);
  const initialQuery = params.get("q") || "";

  function filterConcepts(query) {
    const normalized = query.trim().toLocaleLowerCase();
    let visibleCount = 0;
    cards.forEach(function (card) {
      const searchableText = (card.dataset.search + " " + card.textContent).toLocaleLowerCase();
      const matches = !normalized || searchableText.includes(normalized);
      card.hidden = !matches;
      if (matches) visibleCount += 1;
    });
    count.textContent = visibleCount + (visibleCount === 1 ? " concept" : " concepts");
    noResults.hidden = visibleCount !== 0;
  }

  searchInput.value = initialQuery;
  filterConcepts(initialQuery);
  searchInput.addEventListener("input", function () {
    filterConcepts(searchInput.value);
  });
}());
