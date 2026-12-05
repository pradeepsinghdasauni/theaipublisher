// Google Ads RSA Preview and Validator. Everything runs client-side. No network calls, no APIs.
(function () {
  "use strict";

  var HEADLINE_LIMIT = 30;
  var DESC_LIMIT = 90;
  var MAX_HEADLINES = 15;
  var MAX_DESCRIPTIONS = 4;

  function $(id) { return document.getElementById(id); }

  function lines(id) {
    return $(id).value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(function (s) { return s !== ""; });
  }

  function normalize(text) {
    return text.toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
  }

  function tokens(text) {
    var n = normalize(text);
    return n ? n.split(" ") : [];
  }

  // Jaccard similarity on word tokens, used for near duplicate detection.
  function similarity(a, b) {
    var ta = tokens(a), tb = tokens(b);
    if (!ta.length || !tb.length) return 0;
    var setB = {};
    tb.forEach(function (t) { setB[t] = true; });
    var inter = 0;
    var seen = {};
    ta.forEach(function (t) { if (setB[t] && !seen[t]) { inter++; seen[t] = true; } });
    var union = {};
    ta.concat(tb).forEach(function (t) { union[t] = true; });
    return inter / Object.keys(union).length;
  }

  var pins = {}; // headline index -> 1, 2, 3 or 0 for unpinned

  function validate() {
    var headlines = lines("headlinesInput");
    var descriptions = lines("descriptionsInput");
    var issues = [];

    if (headlines.length > MAX_HEADLINES) issues.push("You have " + headlines.length + " headlines. Google Ads allows " + MAX_HEADLINES + ". Remove " + (headlines.length - MAX_HEADLINES) + ".");
    if (descriptions.length > MAX_DESCRIPTIONS) issues.push("You have " + descriptions.length + " descriptions. Google Ads allows " + MAX_DESCRIPTIONS + ". Remove " + (descriptions.length - MAX_DESCRIPTIONS) + ".");
    if (headlines.length && headlines.length < 3) issues.push("Only " + headlines.length + " headline(s). Add at least 3, and aim for 10 to 15, so Google has combinations to test.");
    if (descriptions.length && descriptions.length < 2) issues.push("Only 1 description. Add at least one more, and aim for 4.");

    headlines.forEach(function (h, i) {
      if (h.length > HEADLINE_LIMIT) issues.push("Headline " + (i + 1) + " is " + h.length + " characters, over the " + HEADLINE_LIMIT + " limit: " + h);
    });
    descriptions.forEach(function (d, i) {
      if (d.length > DESC_LIMIT) issues.push("Description " + (i + 1) + " is " + d.length + " characters, over the " + DESC_LIMIT + " limit.");
    });

    // Duplicates and near duplicates.
    for (var i = 0; i < headlines.length; i++) {
      for (var j = i + 1; j < headlines.length; j++) {
        if (normalize(headlines[i]) === normalize(headlines[j])) {
          issues.push("Headlines " + (i + 1) + " and " + (j + 1) + " are exact duplicates: " + headlines[i]);
        } else if (similarity(headlines[i], headlines[j]) >= 0.75) {
          issues.push("Headlines " + (i + 1) + " and " + (j + 1) + " are near duplicates (" + headlines[i] + " / " + headlines[j] + "). Google may treat them as one asset.");
        }
      }
    }
    for (var a = 0; a < descriptions.length; a++) {
      for (var b = a + 1; b < descriptions.length; b++) {
        if (normalize(descriptions[a]) === normalize(descriptions[b])) {
          issues.push("Descriptions " + (a + 1) + " and " + (b + 1) + " are exact duplicates.");
        }
      }
    }

    // Pin conflicts: two headlines pinned to the same position.
    var posOwner = {};
    Object.keys(pins).forEach(function (idx) {
      var p = pins[idx];
      if (!p) return;
      if (posOwner[p] !== undefined && headlines[idx] !== undefined) {
        issues.push("Headlines " + (Number(posOwner[p]) + 1) + " and " + (Number(idx) + 1) + " are both pinned to position " + p + ". Only one can win that slot.");
      } else {
        posOwner[p] = idx;
      }
    });

    var box = $("issuesBox");
    if (!headlines.length && !descriptions.length) {
      box.classList.add("hidden");
      box.innerHTML = "";
    } else if (issues.length) {
      box.classList.remove("hidden");
      box.innerHTML = "<strong>Validation: " + issues.length + " issue(s) to review</strong><ul>" +
        issues.map(function (t) { return "<li>" + t.replace(/</g, "&lt;") + "</li>"; }).join("") + "</ul>";
    } else {
      box.classList.remove("hidden");
      box.innerHTML = "<strong>Validation: no issues found.</strong> Counts, duplicates and pins all look good.";
    }
    return { headlines: headlines, descriptions: descriptions, issues: issues };
  }

  function renderCounts() {
    function render(inputId, countId, limit, max) {
      var items = lines(inputId);
      var el = $(countId);
      if (!items.length) { el.textContent = "0 of up to " + max + " entered"; el.classList.remove("over"); return; }
      var parts = items.map(function (t, i) { return "H" + (i + 1) + ": " + t.length; });
      if (inputId === "descriptionsInput") parts = items.map(function (t, i) { return "D" + (i + 1) + ": " + t.length; });
      var over = items.some(function (t) { return t.length > limit; }) || items.length > max;
      el.textContent = parts.join("  |  ") + "  (limit " + limit + " characters each)";
      el.classList.toggle("over", over);
    }
    render("headlinesInput", "headlinesCount", HEADLINE_LIMIT, MAX_HEADLINES);
    render("descriptionsInput", "descriptionsCount", DESC_LIMIT, MAX_DESCRIPTIONS);
  }

  function renderPinControls() {
    var headlines = lines("headlinesInput");
    var wrap = $("pinControls");
    wrap.innerHTML = "";
    if (!headlines.length) {
      wrap.innerHTML = '<p class="small">Add headlines above and pin controls will appear here.</p>';
      return;
    }
    headlines.slice(0, MAX_HEADLINES).forEach(function (h, i) {
      var row = document.createElement("div");
      row.className = "field-row";
      var label = document.createElement("label");
      label.style.margin = "0";
      label.textContent = "H" + (i + 1) + ": " + h;
      var sel = document.createElement("select");
      sel.className = "pin";
      sel.setAttribute("aria-label", "Pin position for headline " + (i + 1));
      [["0", "Not pinned"], ["1", "Pin to position 1"], ["2", "Pin to position 2"], ["3", "Pin to position 3"]].forEach(function (pair) {
        var o = document.createElement("option");
        o.value = pair[0];
        o.textContent = pair[1];
        sel.appendChild(o);
      });
      sel.value = String(pins[i] || 0);
      sel.addEventListener("change", function () {
        pins[i] = Number(sel.value);
        comboIndex = 0;
        refresh();
      });
      row.appendChild(label);
      row.appendChild(sel);
      wrap.appendChild(row);
    });
  }

  var comboIndex = 0;

  // Build one ad combination honouring pins: pinned headlines hold their
  // position, unpinned ones rotate by comboIndex.
  function combination(headlines) {
    if (!headlines.length) return [];
    var pool = headlines.slice(0, MAX_HEADLINES);
    var slots = [null, null, null];
    var used = {};
    Object.keys(pins).forEach(function (idx) {
      var p = pins[idx];
      if (p >= 1 && p <= 3 && pool[idx] !== undefined && slots[p - 1] === null) {
        slots[p - 1] = pool[idx];
        used[idx] = true;
      }
    });
    var free = pool.filter(function (_, i) { return !used[i]; });
    if (!free.length) return slots.filter(Boolean);
    for (var s = 0; s < 3; s++) {
      if (slots[s] === null) {
        slots[s] = free[(comboIndex + s) % free.length];
      }
    }
    return slots.filter(Boolean);
  }

  function renderPreviews() {
    var headlines = lines("headlinesInput");
    var descriptions = lines("descriptionsInput");
    var combo = combination(headlines);
    var urlText = ($("displayUrlInput").value.trim() || "www.example.com") + ($("pathInput").value.trim() ? " › " + $("pathInput").value.trim().replace(/\s+/g, "-") : "");
    var headlineText = combo.length ? combo.join(" | ") : "Your headline combination will appear here";
    var descText = descriptions.length ? descriptions[(comboIndex) % descriptions.length] : "Your description will appear here. Add up to 4 descriptions of 90 characters each.";

    ["desktop", "mobile"].forEach(function (kind) {
      $(kind + "Url").textContent = urlText;
      $(kind + "Headline").textContent = headlineText;
      $(kind + "Desc").textContent = descText;
    });
    $("comboLabel").textContent = headlines.length
      ? "Combination " + (comboIndex + 1) + " of up to " + Math.max(headlines.length, 1) + " rotations. In a live RSA, Google mixes headlines and descriptions automatically, so treat these previews as examples, not exact ads."
      : "";
  }

  function refresh() {
    renderCounts();
    validate();
    renderPreviews();
  }

  function suggestions() {
    var product = $("sgProduct").value.trim();
    var benefit = $("sgBenefit").value.trim();
    var location = $("sgLocation").value.trim();
    var offer = $("sgOffer").value.trim();
    var cta = $("sgCta").value.trim() || "Shop Now";
    if (!product) {
      $("sgStatus").textContent = "Enter at least a product or service name.";
      return;
    }
    // Formula based templates only. Each result is trimmed to the 30 character limit.
    var raw = [
      product,
      "Buy " + product,
      product + " Online",
      "Best " + product,
      product + (location ? " in " + location : ""),
      benefit ? product + " - " + benefit : "",
      benefit || "",
      offer ? offer + " on " + product : "",
      offer || "",
      cta + " - " + product,
      cta,
      location ? product + " Near You" : "",
      "Top Rated " + product,
      product + " Deals",
      "Get " + product + " Today"
    ];
    var seen = {};
    var out = [];
    raw.forEach(function (t) {
      t = (t || "").replace(/\s+/g, " ").trim();
      if (!t) return;
      if (t.length > HEADLINE_LIMIT) t = t.slice(0, HEADLINE_LIMIT).trim();
      var key = normalize(t);
      if (seen[key]) return;
      seen[key] = true;
      out.push(t);
    });
    $("sgOutput").value = out.join("\n");
    $("sgStatus").textContent = out.length + " suggestion(s) generated from your inputs. Review and edit them before use, then add them to the headline box.";
  }

  document.addEventListener("DOMContentLoaded", function () {
    var refreshTimer = null;
    function scheduleRefresh(rebuildPins) {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(function () {
        if (rebuildPins) renderPinControls();
        refresh();
      }, 150);
    }
    $("headlinesInput").addEventListener("input", function () { scheduleRefresh(true); });
    $("descriptionsInput").addEventListener("input", function () { scheduleRefresh(false); });
    $("displayUrlInput").addEventListener("input", function () { scheduleRefresh(false); });
    $("pathInput").addEventListener("input", function () { scheduleRefresh(false); });

    $("nextComboBtn").addEventListener("click", function () { comboIndex++; renderPreviews(); });
    $("prevComboBtn").addEventListener("click", function () { comboIndex = Math.max(0, comboIndex - 1); renderPreviews(); });

    $("suggestBtn").addEventListener("click", suggestions);
    $("addSuggestionsBtn").addEventListener("click", function () {
      var s = $("sgOutput").value.trim();
      if (!s) return;
      var cur = $("headlinesInput").value.trim();
      $("headlinesInput").value = (cur ? cur + "\n" : "") + s;
      renderPinControls();
      refresh();
    });

    $("copyBtn").addEventListener("click", function () {
      var data = validate();
      var text = "Headlines:\n" + data.headlines.map(function (h, i) { return (i + 1) + ". " + h + (pins[i] ? " (pinned to position " + pins[i] + ")" : ""); }).join("\n") +
        "\n\nDescriptions:\n" + data.descriptions.map(function (d, i) { return (i + 1) + ". " + d; }).join("\n");
      window.AITools.copyText(text, this);
    });

    $("exportBtn").addEventListener("click", function () {
      var data = validate();
      var rows = [["type", "position", "text", "characters", "limit", "pin_position", "status"]];
      data.headlines.forEach(function (h, i) {
        rows.push(["headline", i + 1, h, h.length, HEADLINE_LIMIT, pins[i] || "", h.length > HEADLINE_LIMIT ? "OVER LIMIT" : "OK"]);
      });
      data.descriptions.forEach(function (d, i) {
        rows.push(["description", i + 1, d, d.length, DESC_LIMIT, "", d.length > DESC_LIMIT ? "OVER LIMIT" : "OK"]);
      });
      window.AITools.downloadFile("rsa-assets.csv", window.AITools.toCsv(rows), "text/csv;charset=utf-8");
    });

    renderPinControls();
    refresh();
  });

  window.RSAValidator = { similarity: similarity, normalize: normalize, HEADLINE_LIMIT: HEADLINE_LIMIT, DESC_LIMIT: DESC_LIMIT };
})();
