// Ad Specs Checker. Files are read locally with browser APIs only. No uploads, no network calls.
(function () {
  "use strict";

  // Recommended specs per platform and placement, checked as of December 2026
  // against the published Meta Ads Guide, Google Ads asset requirements and YouTube ad specs.
  // ratio is width / height of the recommended size. ratioTolerance allows small rounding differences.
  var RULES = {
    meta: {
      label: "Meta Ads (Facebook and Instagram)",
      placements: {
        feed_image: { label: "Feed image (Facebook and Instagram)", kind: "image", recW: 1080, recH: 1350, ratios: [1, 0.8, 1.91], ratioTol: 0.03, minW: 600, maxMB: 30, formats: ["jpg", "jpeg", "png"] },
        feed_video: { label: "Feed video (Facebook and Instagram)", kind: "video", recW: 1080, recH: 1350, ratios: [1, 0.8, 1.78, 1.91], ratioTol: 0.03, minW: 600, maxMB: 4096, formats: ["mp4", "mov"], minDur: 1, maxDur: 241 },
        reels: { label: "Reels and Stories video (9:16)", kind: "video", recW: 1080, recH: 1920, ratios: [0.5625], ratioTol: 0.03, minW: 500, maxMB: 4096, formats: ["mp4", "mov"], minDur: 3, maxDur: 90 },
        stories_image: { label: "Stories image (9:16)", kind: "image", recW: 1080, recH: 1920, ratios: [0.5625], ratioTol: 0.03, minW: 500, maxMB: 30, formats: ["jpg", "jpeg", "png"] },
        square_image: { label: "Square image, carousel and right column (1:1)", kind: "image", recW: 1080, recH: 1080, ratios: [1], ratioTol: 0.03, minW: 600, maxMB: 30, formats: ["jpg", "jpeg", "png"] }
      }
    },
    google_pmax: {
      label: "Google Ads Performance Max",
      placements: {
        pmax_landscape: { label: "PMax image, landscape (1.91:1)", kind: "image", recW: 1200, recH: 628, ratios: [1.91], ratioTol: 0.03, minW: 600, maxMB: 5, formats: ["jpg", "jpeg", "png"] },
        pmax_square: { label: "PMax image, square (1:1)", kind: "image", recW: 1200, recH: 1200, ratios: [1], ratioTol: 0.03, minW: 300, maxMB: 5, formats: ["jpg", "jpeg", "png"] },
        pmax_portrait: { label: "PMax image, portrait (4:5)", kind: "image", recW: 960, recH: 1200, ratios: [0.8], ratioTol: 0.03, minW: 480, maxMB: 5, formats: ["jpg", "jpeg", "png"] },
        pmax_logo_square: { label: "PMax logo, square (1:1)", kind: "image", recW: 1200, recH: 1200, ratios: [1], ratioTol: 0.02, minW: 128, maxMB: 5, formats: ["jpg", "jpeg", "png"] },
        pmax_logo_landscape: { label: "PMax logo, landscape (4:1)", kind: "image", recW: 1200, recH: 300, ratios: [4], ratioTol: 0.02, minW: 512, maxMB: 5, formats: ["jpg", "jpeg", "png"] },
        pmax_video: { label: "PMax video (16:9, 9:16 or 1:1)", kind: "video", recW: 1920, recH: 1080, ratios: [1.78, 0.5625, 1], ratioTol: 0.03, minW: 426, maxMB: 4096, formats: ["mp4", "mov", "webm"], minDur: 10, maxDur: null }
      }
    },
    google_demandgen: {
      label: "Google Ads Demand Gen",
      placements: {
        dg_landscape: { label: "Demand Gen image, landscape (1.91:1)", kind: "image", recW: 1200, recH: 628, ratios: [1.91], ratioTol: 0.03, minW: 600, maxMB: 5, formats: ["jpg", "jpeg", "png"] },
        dg_square: { label: "Demand Gen image, square (1:1)", kind: "image", recW: 1200, recH: 1200, ratios: [1], ratioTol: 0.03, minW: 300, maxMB: 5, formats: ["jpg", "jpeg", "png"] },
        dg_portrait: { label: "Demand Gen image, portrait (4:5)", kind: "image", recW: 960, recH: 1200, ratios: [0.8], ratioTol: 0.03, minW: 480, maxMB: 5, formats: ["jpg", "jpeg", "png"] },
        dg_video: { label: "Demand Gen video (16:9, 9:16 or 1:1)", kind: "video", recW: 1920, recH: 1080, ratios: [1.78, 0.5625, 1], ratioTol: 0.03, minW: 426, maxMB: 4096, formats: ["mp4", "mov", "webm"], minDur: 5, maxDur: null }
      }
    },
    youtube: {
      label: "YouTube Ads",
      placements: {
        yt_instream: { label: "In-stream and in-feed video (16:9)", kind: "video", recW: 1920, recH: 1080, ratios: [1.78], ratioTol: 0.03, minW: 640, maxMB: 4096, formats: ["mp4", "mov", "webm"], minDur: 12, maxDur: null },
        yt_shorts: { label: "Shorts video ad (9:16)", kind: "video", recW: 1080, recH: 1920, ratios: [0.5625], ratioTol: 0.03, minW: 540, maxMB: 4096, formats: ["mp4", "mov", "webm"], minDur: 5, maxDur: 60 },
        yt_bumper: { label: "Bumper ad video (16:9, 6 seconds)", kind: "video", recW: 1920, recH: 1080, ratios: [1.78], ratioTol: 0.03, minW: 640, maxMB: 4096, formats: ["mp4", "mov", "webm"], minDur: 5, maxDur: 6 }
      }
    }
  };

  // PMax and Demand Gen text limits (characters).
  var TEXT_LIMITS = [
    { id: "txtHeadlines", label: "Headlines", limit: 30, maxItems: 15 },
    { id: "txtLongHeadlines", label: "Long headlines", limit: 90, maxItems: 5 },
    { id: "txtDescriptions", label: "Descriptions", limit: 90, maxItems: 5 },
    { id: "txtBusinessName", label: "Business name", limit: 25, maxItems: 1 }
  ];

  function $(id) { return document.getElementById(id); }

  function ratioText(r) {
    if (Math.abs(r - 1.91) < 0.03) return "1.91:1";
    if (Math.abs(r - 1.78) < 0.03) return "16:9";
    if (Math.abs(r - 1) < 0.03) return "1:1";
    if (Math.abs(r - 0.8) < 0.03) return "4:5";
    if (Math.abs(r - 0.5625) < 0.03) return "9:16";
    if (Math.abs(r - 4) < 0.05) return "4:1";
    return r.toFixed(2) + ":1";
  }

  function currentRule() {
    var p = RULES[$("platformSelect").value];
    return p.placements[$("placementSelect").value];
  }

  function fillPlacements() {
    var p = RULES[$("platformSelect").value];
    var sel = $("placementSelect");
    sel.innerHTML = "";
    Object.keys(p.placements).forEach(function (key) {
      var o = document.createElement("option");
      o.value = key;
      o.textContent = p.placements[key].label;
      sel.appendChild(o);
    });
    showRuleSummary();
  }

  function showRuleSummary() {
    var r = currentRule();
    var lines = [];
    lines.push("Recommended size: " + r.recW + " x " + r.recH + " px (" + ratioText(r.recW / r.recH) + ")");
    lines.push("Accepted ratios: " + r.ratios.map(ratioText).join(", "));
    lines.push("Minimum width: " + r.minW + " px");
    lines.push("Maximum file size: " + (r.maxMB >= 1024 ? (r.maxMB / 1024) + " GB" : r.maxMB + " MB"));
    lines.push("Formats: " + r.formats.join(", ").toUpperCase());
    if (r.kind === "video") {
      lines.push("Duration: " + (r.minDur ? "at least " + r.minDur + "s" : "no minimum") + (r.maxDur ? ", up to " + r.maxDur + "s" : ""));
    }
    $("ruleSummary").innerHTML = lines.map(function (l) { return "<li>" + l + "</li>"; }).join("");
    $("fileInput").accept = r.kind === "image" ? "image/jpeg,image/png" : "video/mp4,video/quicktime,video/webm";
  }

  function addRow(tbody, check, status, detail, fix) {
    var tr = document.createElement("tr");
    [check, null, detail, fix].forEach(function (val, idx) {
      var td = document.createElement("td");
      if (idx === 1) {
        var s = document.createElement("span");
        s.className = "status " + (status === "PASS" ? "pass" : status === "WARN" ? "warn" : "fail");
        s.textContent = status;
        td.appendChild(s);
      } else {
        td.textContent = val;
      }
      tr.appendChild(td);
    });
    tbody.appendChild(tr);
  }

  function checkFile(file) {
    var rule = currentRule();
    var tbody = $("fileResultsBody");
    tbody.innerHTML = "";
    $("fileResultsPanel").classList.remove("hidden");
    $("fileMeta").textContent = "File: " + file.name + " | Type: " + (file.type || "unknown") + " | Size: " + (file.size / (1024 * 1024)).toFixed(2) + " MB";

    var ext = (file.name.split(".").pop() || "").toLowerCase();
    addRow(tbody, "File format",
      rule.formats.indexOf(ext) !== -1 ? "PASS" : "FAIL",
      "File ends in ." + ext + ", placement accepts " + rule.formats.join(", ").toUpperCase(),
      rule.formats.indexOf(ext) !== -1 ? "No change needed" : "Export the file as " + rule.formats[0].toUpperCase());

    var sizeMB = file.size / (1024 * 1024);
    addRow(tbody, "File size",
      sizeMB <= rule.maxMB ? "PASS" : "FAIL",
      sizeMB.toFixed(2) + " MB against a " + rule.maxMB + " MB limit",
      sizeMB <= rule.maxMB ? "No change needed" : "Compress or re-export below " + rule.maxMB + " MB");

    var objUrl = URL.createObjectURL(file);
    function dimensionRows(w, h, duration) {
      var ratio = w / h;
      var ratioOk = rule.ratios.some(function (rr) { return Math.abs(ratio - rr) <= rule.ratioTol * Math.max(rr, 1); });
      addRow(tbody, "Dimensions",
        (w === rule.recW && h === rule.recH) ? "PASS" : "WARN",
        w + " x " + h + " px, recommended " + rule.recW + " x " + rule.recH + " px",
        (w === rule.recW && h === rule.recH) ? "No change needed" : "For the sharpest result, export at " + rule.recW + " x " + rule.recH + " px");
      addRow(tbody, "Aspect ratio",
        ratioOk ? "PASS" : "FAIL",
        "Your file is " + ratioText(ratio) + " (" + ratio.toFixed(3) + "), accepted: " + rule.ratios.map(ratioText).join(", "),
        ratioOk ? "No change needed" : "Re-crop or re-export at one of the accepted ratios, closest is " + ratioText(rule.recW / rule.recH));
      addRow(tbody, "Minimum width",
        w >= rule.minW ? "PASS" : "FAIL",
        w + " px wide, minimum is " + rule.minW + " px",
        w >= rule.minW ? "No change needed" : "Export a larger file, at least " + rule.minW + " px wide");
      if (typeof duration === "number" && isFinite(duration)) {
        var durOk = (!rule.minDur || duration >= rule.minDur) && (!rule.maxDur || duration <= rule.maxDur);
        addRow(tbody, "Video duration",
          durOk ? "PASS" : "FAIL",
          duration.toFixed(1) + "s, allowed " + (rule.minDur || 0) + "s" + (rule.maxDur ? " to " + rule.maxDur + "s" : " and up"),
          durOk ? "No change needed" : "Trim or extend the video to fit the allowed duration range");
      }
    }

    if (rule.kind === "image") {
      var img = new Image();
      img.onload = function () { dimensionRows(img.naturalWidth, img.naturalHeight, null); URL.revokeObjectURL(objUrl); };
      img.onerror = function () { addRow(tbody, "Dimensions", "FAIL", "The browser could not read this image", "Re-export the image as JPG or PNG and try again"); };
      img.src = objUrl;
    } else {
      var vid = document.createElement("video");
      vid.preload = "metadata";
      vid.onloadedmetadata = function () { dimensionRows(vid.videoWidth, vid.videoHeight, vid.duration); URL.revokeObjectURL(objUrl); };
      vid.onerror = function () { addRow(tbody, "Dimensions", "FAIL", "The browser could not read this video", "Re-export the video as MP4 and try again"); };
      vid.src = objUrl;
    }
  }

  function checkText() {
    var tbody = $("textResultsBody");
    tbody.innerHTML = "";
    var any = false;
    TEXT_LIMITS.forEach(function (cfg) {
      var raw = $(cfg.id).value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(function (s) { return s !== ""; });
      raw.forEach(function (line, i) {
        any = true;
        var over = line.length > cfg.limit;
        addRow(tbody, cfg.label + " " + (i + 1),
          over ? "FAIL" : "PASS",
          line.length + " of " + cfg.limit + " characters: " + line,
          over ? "Shorten by " + (line.length - cfg.limit) + " character(s) to fit the " + cfg.limit + " character limit" : "No change needed");
      });
      if (raw.length > cfg.maxItems) {
        any = true;
        addRow(tbody, cfg.label + " count", "FAIL",
          raw.length + " lines entered, maximum is " + cfg.maxItems,
          "Remove " + (raw.length - cfg.maxItems) + " line(s)");
      }
    });
    if (!any) {
      addRow(tbody, "Text assets", "WARN", "No text entered yet", "Paste headlines, descriptions or a business name, then run the check");
    }
    $("textResultsPanel").classList.remove("hidden");
  }

  document.addEventListener("DOMContentLoaded", function () {
    $("platformSelect").addEventListener("change", fillPlacements);
    $("placementSelect").addEventListener("change", showRuleSummary);
    fillPlacements();

    var dz = $("dropzone");
    var fi = $("fileInput");
    dz.addEventListener("click", function () { fi.click(); });
    dz.addEventListener("dragover", function (e) { e.preventDefault(); dz.classList.add("dragover"); });
    dz.addEventListener("dragleave", function () { dz.classList.remove("dragover"); });
    dz.addEventListener("drop", function (e) {
      e.preventDefault();
      dz.classList.remove("dragover");
      if (e.dataTransfer.files.length) checkFile(e.dataTransfer.files[0]);
    });
    fi.addEventListener("change", function () { if (fi.files.length) checkFile(fi.files[0]); });

    $("checkTextBtn").addEventListener("click", checkText);
    TEXT_LIMITS.forEach(function (cfg) {
      var el = $(cfg.id);
      el.addEventListener("input", function () {
        var lines = el.value.split(/\r?\n/).filter(function (s) { return s.trim() !== ""; });
        var over = lines.filter(function (s) { return s.trim().length > cfg.limit; }).length;
        $(cfg.id + "Count").textContent = lines.length + " line(s), longest " +
          (lines.length ? Math.max.apply(null, lines.map(function (s) { return s.trim().length; })) : 0) +
          " of " + cfg.limit + " characters" + (over ? ", " + over + " over the limit" : "");
        $(cfg.id + "Count").classList.toggle("over", over > 0);
      });
    });
  });

  window.AdSpecs = { RULES: RULES, TEXT_LIMITS: TEXT_LIMITS, ratioText: ratioText };
})();
