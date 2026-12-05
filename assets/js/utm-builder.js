// Bulk UTM Builder. Everything runs client-side. No network calls.
(function () {
  "use strict";

  var MAX_ROWS = 500;

  var PRESETS = {
    google: { source: "google", medium: "cpc" },
    meta: { source: "facebook", medium: "paid_social" },
    instagram: { source: "instagram", medium: "paid_social" },
    whatsapp: { source: "whatsapp", medium: "social" },
    email: { source: "newsletter", medium: "email" },
    linkedin: { source: "linkedin", medium: "paid_social" },
    youtube: { source: "youtube", medium: "paid_video" }
  };

  function $(id) { return document.getElementById(id); }

  // Simplified GA4 default channel grouping preview.
  // Based on GA4 default channel group definitions for common source and medium values.
  function ga4Channel(source, medium, campaign) {
    var s = (source || "").toLowerCase();
    var m = (medium || "").toLowerCase();
    var c = (campaign || "").toLowerCase();
    var socialSources = ["facebook", "instagram", "fb", "ig", "twitter", "x", "linkedin", "pinterest", "reddit", "whatsapp", "youtube", "tiktok", "snapchat"];
    var searchSources = ["google", "bing", "yahoo", "duckduckgo", "baidu", "yandex"];
    if (m === "email" || s.indexOf("mail") !== -1) return "Email";
    if (m === "affiliate" || m === "affiliates") return "Affiliates";
    if (m === "referral") return "Referral";
    if (m === "display" || m === "banner" || m === "cpm" || m === "expandable" || m === "interstitial" || m === "push") return "Display";
    if ((m === "cpc" || m === "ppc" || m === "paidsearch" || m === "paid_search") && searchSources.indexOf(s) !== -1) return "Paid Search";
    if ((m === "cpc" || m === "ppc" || m === "paidsearch") && socialSources.indexOf(s) !== -1) return "Paid Social";
    if (m === "paid_social" || m === "paidsocial" || m === "paid-social") {
      if (s === "youtube") return "Paid Video";
      return "Paid Social";
    }
    if (m === "paid_video" || m === "paidvideo") return "Paid Video";
    if (m === "video") return "Organic Video";
    if ((m === "social" || m === "social-network" || m === "social_media" || m === "sm") && socialSources.indexOf(s) !== -1) {
      if (s === "youtube") return "Organic Video";
      return "Organic Social";
    }
    if ((m === "organic" || m === "") && searchSources.indexOf(s) !== -1) return "Organic Search";
    if (m === "cpc" || m === "ppc") return "Paid Search";
    if (c.indexOf("cross-network") !== -1) return "Cross Network";
    if (m === "(not set)" || m === "") return "Unassigned";
    return "Unassigned (check values)";
  }

  // Minimal CSV parser that handles quoted fields.
  function parseCsv(text) {
    var rows = [], row = [], field = "", inQuotes = false, i, ch;
    for (i = 0; i < text.length; i++) {
      ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; } else { inQuotes = false; }
        } else { field += ch; }
      } else if (ch === '"') { inQuotes = true; }
      else if (ch === ",") { row.push(field); field = ""; }
      else if (ch === "\n" || ch === "\r") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        row.push(field); field = "";
        if (row.length > 1 || row[0].trim() !== "") rows.push(row);
        row = [];
      } else { field += ch; }
    }
    row.push(field);
    if (row.length > 1 || row[0].trim() !== "") rows.push(row);
    return rows;
  }

  function collectBaseUrls() {
    var mode = document.querySelector('input[name="mode"]:checked').value;
    if (mode === "single") {
      var v = $("baseUrl").value.trim();
      return v ? [{ url: v, row: null }] : [];
    }
    var raw = $("bulkInput").value;
    if (!raw.trim()) return [];
    var items = [];
    // If the input looks like CSV (contains commas on a line), parse as CSV:
    // column order: url, utm_source, utm_medium, utm_campaign, utm_term, utm_content
    var lines = raw.split(/\r?\n/).filter(function (l) { return l.trim() !== ""; });
    var looksCsv = lines.some(function (l) { return l.indexOf(",") !== -1; });
    if (looksCsv) {
      parseCsv(raw).forEach(function (cols) {
        if (!cols[0] || !cols[0].trim()) return;
        if (/^url$/i.test(cols[0].trim())) return; // header row
        items.push({
          url: cols[0].trim(),
          row: {
            source: (cols[1] || "").trim(),
            medium: (cols[2] || "").trim(),
            campaign: (cols[3] || "").trim(),
            term: (cols[4] || "").trim(),
            content: (cols[5] || "").trim()
          }
        });
      });
    } else {
      lines.forEach(function (l) { items.push({ url: l.trim(), row: null }); });
    }
    return items;
  }

  function buildUrl(base, params, lowercase) {
    var url;
    try {
      url = new URL(base.indexOf("://") === -1 ? "https://" + base : base);
    } catch (e) {
      return null;
    }
    var warnings = [];
    ["source", "medium", "campaign", "term", "content"].forEach(function (key) {
      var value = params[key];
      var paramName = "utm_" + key;
      if (url.searchParams.has(paramName)) {
        warnings.push("Base URL already has " + paramName + " (replaced)");
        url.searchParams.delete(paramName);
      }
      if (value) {
        url.searchParams.set(paramName, lowercase ? value.toLowerCase() : value);
      }
    });
    if (!params.source) warnings.push("Missing utm_source");
    if (!params.medium) warnings.push("Missing utm_medium");
    if (!params.campaign) warnings.push("Missing utm_campaign");
    return { url: url.toString(), warnings: warnings };
  }

  var lastResults = [];

  function generate() {
    var lowercase = $("lowercaseToggle").checked;
    var globalParams = {
      source: $("utmSource").value.trim(),
      medium: $("utmMedium").value.trim(),
      campaign: $("utmCampaign").value.trim(),
      term: $("utmTerm").value.trim(),
      content: $("utmContent").value.trim()
    };
    var items = collectBaseUrls();
    var status = $("statusLine");
    if (!items.length) {
      status.textContent = "Add at least one base URL first.";
      return;
    }
    if (items.length > MAX_ROWS) {
      status.textContent = "You added " + items.length + " URLs. Only the first " + MAX_ROWS + " were processed.";
      items = items.slice(0, MAX_ROWS);
    } else {
      status.textContent = "";
    }
    var seen = {}, results = [];
    items.forEach(function (item) {
      var params = globalParams;
      if (item.row) {
        params = {
          source: item.row.source || globalParams.source,
          medium: item.row.medium || globalParams.medium,
          campaign: item.row.campaign || globalParams.campaign,
          term: item.row.term || globalParams.term,
          content: item.row.content || globalParams.content
        };
      }
      var built = buildUrl(item.url, params, lowercase);
      if (!built) {
        results.push({ base: item.url, url: "", channel: "", warnings: ["Invalid URL"] });
        return;
      }
      var warnings = built.warnings.slice();
      if (seen[built.url]) warnings.push("Duplicate of row " + seen[built.url]);
      else seen[built.url] = results.length + 1;
      results.push({
        base: item.url,
        url: built.url,
        channel: ga4Channel(params.source, params.medium, params.campaign),
        warnings: warnings
      });
    });
    lastResults = results;
    render(results);
  }

  function render(results) {
    var tbody = $("resultsBody");
    tbody.innerHTML = "";
    results.forEach(function (r, i) {
      var tr = document.createElement("tr");
      function cell(text, breakIt) {
        var td = document.createElement("td");
        td.textContent = text;
        if (breakIt) td.className = "break";
        return td;
      }
      tr.appendChild(cell(String(i + 1)));
      tr.appendChild(cell(r.url || r.base, true));
      tr.appendChild(cell(r.channel));
      tr.appendChild(cell(r.warnings.length ? r.warnings.join("; ") : "OK"));
      var tdBtn = document.createElement("td");
      var btn = document.createElement("button");
      btn.className = "btn secondary small";
      btn.textContent = "Copy";
      btn.disabled = !r.url;
      btn.addEventListener("click", function () { window.AITools.copyText(r.url, btn); });
      tdBtn.appendChild(btn);
      tr.appendChild(tdBtn);
      tbody.appendChild(tr);
    });
    $("resultsPanel").classList.remove("hidden");
    $("resultCount").textContent = results.length + " link(s) generated";
    var warnCount = results.filter(function (r) { return r.warnings.length; }).length;
    $("warnSummary").textContent = warnCount ? warnCount + " link(s) have warnings. Check the warnings column before using them." : "No warnings.";
  }

  function applyNaming() {
    var parts = ["ncBrand", "ncObjective", "ncGeo", "ncAudience", "ncOffer", "ncDate"]
      .map(function (id) { return $(id).value.trim(); })
      .filter(function (v) { return v !== ""; });
    var sep = $("ncSeparator").value;
    var name = parts.join(sep);
    if ($("lowercaseToggle").checked) name = name.toLowerCase();
    $("utmCampaign").value = name.replace(/\s+/g, sep === "_" ? "_" : "-");
  }

  document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll('input[name="mode"]').forEach(function (radio) {
      radio.addEventListener("change", function () {
        var bulk = document.querySelector('input[name="mode"]:checked').value === "bulk";
        $("singleWrap").classList.toggle("hidden", bulk);
        $("bulkWrap").classList.toggle("hidden", !bulk);
      });
    });
    $("presetSelect").addEventListener("change", function () {
      var p = PRESETS[this.value];
      if (!p) return;
      $("utmSource").value = p.source;
      $("utmMedium").value = p.medium;
    });
    $("applyNamingBtn").addEventListener("click", applyNaming);
    $("generateBtn").addEventListener("click", generate);
    $("copyAllBtn").addEventListener("click", function () {
      var text = lastResults.map(function (r) { return r.url; }).filter(Boolean).join("\n");
      if (text) window.AITools.copyText(text, this);
    });
    $("exportBtn").addEventListener("click", function () {
      if (!lastResults.length) return;
      var rows = [["base_url", "generated_url", "ga4_channel_preview", "warnings"]];
      lastResults.forEach(function (r) { rows.push([r.base, r.url, r.channel, r.warnings.join("; ")]); });
      window.AITools.downloadFile("utm-links.csv", window.AITools.toCsv(rows), "text/csv;charset=utf-8");
    });
  });

  // Exposed for local testing.
  window.UTMBuilder = { ga4Channel: ga4Channel, parseCsv: parseCsv, MAX_ROWS: MAX_ROWS };
})();
