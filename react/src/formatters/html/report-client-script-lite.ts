/**
 * Minimal embedded browser IIFE for the React HTML report.
 *
 * Keeps the same page IDs/hash navigation contract as Angular's dashboard,
 * without assuming Angular-only globals or modal DOM.
 */
export const REPORT_CLIENT_SCRIPT_LITE = `    (function() {
      var VALID_PAGES = ["overview","components","patterns","rules","structure","planner"];
      var componentDetails = typeof window.__REPORT_COMPONENT_DETAILS__ !== "undefined" ? window.__REPORT_COMPONENT_DETAILS__ : {};
      var patternData = typeof window.__PATTERN_DATA__ !== "undefined" ? window.__PATTERN_DATA__ : { patterns: {}, meta: { totalPatterns: 0 } };
      var structureByType = typeof window.__STRUCTURE_BY_TYPE__ !== "undefined" ? window.__STRUCTURE_BY_TYPE__ : {};
      var structureToPaths = typeof window.__STRUCTURE_TO_PATHS__ !== "undefined" ? window.__STRUCTURE_TO_PATHS__ : {};
      var snapshotHistory = typeof window.__SNAPSHOT_HISTORY__ !== "undefined" ? window.__SNAPSHOT_HISTORY__ : [];
      var snapshotComparisons = typeof window.__SNAPSHOT_COMPARISONS__ !== "undefined" ? window.__SNAPSHOT_COMPARISONS__ : [];
      var rulesById = typeof window.__RULES_BY_ID__ !== "undefined" ? window.__RULES_BY_ID__ : {};
      var ruleViolationCounts = typeof window.__RULE_VIOLATION_COUNTS__ !== "undefined" ? window.__RULE_VIOLATION_COUNTS__ : {};
      var ruleToAffected = typeof window.__RULE_TO_AFFECTED__ !== "undefined" ? window.__RULE_TO_AFFECTED__ : {};
      var translations = typeof window.__TRANSLATIONS__ !== "undefined" ? window.__TRANSLATIONS__ : {};

      function showPage(pageId) {
        window.__CURRENT_PAGE__ = pageId;
        var pages = document.querySelectorAll(".dashboard-page");
        var links = document.querySelectorAll(".sidebar-nav a[data-page]");
        for (var i = 0; i < pages.length; i++) pages[i].classList.remove("active");
        for (var j = 0; j < links.length; j++) links[j].classList.remove("active");
        var page = document.getElementById("page-" + pageId);
        var link = document.querySelector('.sidebar-nav a[data-page="' + pageId + '"]');
        if (page) page.classList.add("active");
        if (link) link.classList.add("active");

        var titleEl = document.getElementById("page-title");
        if (titleEl) {
          var label = (link && link.getAttribute("data-page-label")) || pageId;
          titleEl.textContent = label;
        }

        var contentEl = document.querySelector(".content");
        if (contentEl) contentEl.scrollTop = 0;
        window.scrollTo(0, 0);
      }

      function getHashPage() {
        var hash = (window.location.hash || "#overview").slice(1);
        return VALID_PAGES.indexOf(hash) >= 0 ? hash : "overview";
      }

      function bindSidebarNavigation() {
        var sidebarNav = document.querySelector(".sidebar-nav");
        if (!sidebarNav) return;
        sidebarNav.addEventListener("click", function(e) {
          var link = e.target && e.target.closest ? e.target.closest("a[data-page]") : null;
          if (!link) return;
          if (link.getAttribute("aria-disabled") === "true") return;
          var pageId = link.getAttribute("data-page");
          if (!pageId || VALID_PAGES.indexOf(pageId) < 0) return;
          e.preventDefault();
          e.stopPropagation();
          showPage(pageId);
          window.location.hash = pageId;
        }, true);
        window.addEventListener("hashchange", function() { showPage(getHashPage()); });
        showPage(getHashPage());
      }

      function safeJsonParse(s) {
        try { return JSON.parse(s); } catch (_) { return null; }
      }

      function copyToClipboard(text, btn, successText, fallbackLabel) {
        if (!text) return;
        var ok = false;
        try {
          if (navigator && navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text);
            ok = true;
          }
        } catch (_) {}
        if (!ok) {
          try {
            var ta = document.createElement("textarea");
            ta.value = text;
            ta.setAttribute("readonly", "true");
            ta.style.position = "fixed";
            ta.style.opacity = "0";
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            document.body.removeChild(ta);
            ok = true;
          } catch (_) {}
        }
        if (btn && ok) {
          var prev = btn.textContent || fallbackLabel || "Copy";
          btn.textContent = successText || "Copied";
          btn.setAttribute("data-prev-label", prev);
          setTimeout(function() {
            var back = btn.getAttribute("data-prev-label") || prev;
            btn.textContent = back;
          }, 1200);
        }
      }

      function esc(s) {
        return (s || "")
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");
      }

      function normPath(p) {
        return (p || "").replace(/\\\\/g, "/");
      }

      var detailModalOverlay = document.getElementById("detail-modal-overlay");
      var detailModalBody = document.getElementById("detail-modal-body");
      var detailModalTitle = document.getElementById("detail-modal-title");
      var detailModalSubtitle = document.getElementById("detail-modal-subtitle");
      var detailModalBack = document.getElementById("detail-modal-back");
      var detailModalClose = document.getElementById("detail-modal-close");
      var detailStack = [];
      var currentDetail = null;

      function closeDetailModal() {
        detailStack = [];
        currentDetail = null;
        if (!detailModalOverlay) return;
        detailModalOverlay.classList.remove("open");
        detailModalOverlay.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
      }

      function renderDetailModal() {
        if (!detailModalOverlay || !detailModalBody || !detailModalTitle) return;
        if (!currentDetail) { closeDetailModal(); return; }
        if (detailModalBack) detailModalBack.style.display = detailStack.length > 0 ? "" : "none";
        var payload = currentDetail;
        if (detailModalTitle) detailModalTitle.textContent = payload.title || "Detail";
        if (detailModalSubtitle) {
          detailModalSubtitle.textContent = payload.subtitle || "";
          detailModalSubtitle.style.display = payload.subtitle ? "" : "none";
        }
        detailModalBody.innerHTML = payload.html || "";
        detailModalOverlay.classList.add("open");
        detailModalOverlay.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
      }

      function openDetail(payload) {
        detailStack = [];
        currentDetail = payload;
        renderDetailModal();
      }

      function pushDetail(payload) {
        if (currentDetail) detailStack.push(currentDetail);
        currentDetail = payload;
        renderDetailModal();
      }

      function goBack() {
        if (detailStack.length === 0) return;
        currentDetail = detailStack.pop();
        renderDetailModal();
      }

      function buildComponentDetailPayload(filePath) {
        var key = (filePath || "").replace(/\\\\/g, "/");
        var entry = componentDetails[key] || componentDetails[filePath] || null;
        var title = (entry && entry.fileName) || (filePath && filePath.split(/[/\\\\]/).pop()) || "Component";
        var subtitle = "";
        if (entry && entry.highestSeverity) subtitle = entry.highestSeverity + " severity";

        var findingsHtml = "";
        if (entry && entry.findings && entry.findings.length) {
          findingsHtml = "<div class=\\"detail-section\\"><h4 class=\\"detail-section-title\\">Findings</h4>" +
            entry.findings.map(function(f) {
              return "<div class=\\"finding-row\\"><span class=\\"badge " + esc(f.severity) + "\\">" + esc(f.severity) + "</span>" +
                "<span class=\\"finding-rule\\">" + esc(f.ruleId) + "</span>" +
                "<div class=\\"finding-msg text-muted\\">" + esc(f.message) + "</div></div>";
            }).join("") +
            "</div>";
        } else {
          findingsHtml = "<div class=\\"empty-state empty-state-contextual\\">No findings for this component.</div>";
        }

        var metaHtml = "";
        if (entry) {
          metaHtml = "<div class=\\"detail-section\\"><h4 class=\\"detail-section-title\\">Summary</h4>" +
            "<div class=\\"detail-kv\\"><span class=\\"text-muted\\">Path</span><span class=\\"path\\">" + esc(entry.filePath || filePath) + "</span></div>" +
            "<div class=\\"detail-kv\\"><span class=\\"text-muted\\">Kind</span><span>" + esc(entry.kind || "") + "</span></div>" +
            "<div class=\\"detail-kv\\"><span class=\\"text-muted\\">Lines</span><span>" + (entry.lineCount || 0) + "</span></div>" +
            "<div class=\\"detail-kv\\"><span class=\\"text-muted\\">Imports</span><span>" + (entry.importCount || 0) + "</span></div>" +
            "<div class=\\"detail-kv\\"><span class=\\"text-muted\\">Hooks</span><span>" + ((entry.hooksUsed && entry.hooksUsed.length) ? entry.hooksUsed.join(", ") : "—") + "</span></div>" +
            "</div>";
        }
        return {
          type: "component",
          id: filePath,
          title: title,
          subtitle: subtitle,
          html: metaHtml + findingsHtml
        };
      }

      function openComponentDetail(filePath) {
        openDetail(buildComponentDetailPayload(filePath));
      }

      function buildRuleDetailPayload(ruleId) {
        var meta = rulesById[ruleId] || null;
        var title = (meta && meta.title) ? meta.title : (ruleId || "Rule");
        var subtitle = "";
        if (meta && meta.severity) subtitle = meta.severity + " severity";
        var vCount = ruleViolationCounts[ruleId] || 0;
        var affected = ruleToAffected[ruleId] || [];

        var body = "";
        if (meta) {
          body += "<div class=\\"detail-section\\">" +
            "<div class=\\"detail-kv\\"><span class=\\"text-muted\\">Rule ID</span><span class=\\"path\\">" + esc(meta.id || ruleId) + "</span></div>" +
            "<div class=\\"detail-kv\\"><span class=\\"text-muted\\">Category</span><span>" + esc(meta.category || "") + "</span></div>" +
            "<div class=\\"detail-kv\\"><span class=\\"text-muted\\">Hits</span><span>" + vCount + "</span></div>" +
            "<div class=\\"detail-kv\\"><span class=\\"text-muted\\">Affected components</span><span>" + affected.length + "</span></div>" +
            "</div>";
          body += "<div class=\\"detail-section\\"><h4 class=\\"detail-section-title\\">Why it matters</h4><div class=\\"text-muted\\">" + esc(meta.whyItMatters || meta.explanation || "") + "</div></div>";
          if (meta.suggestedAction) {
            body += "<div class=\\"detail-section\\"><h4 class=\\"detail-section-title\\">Suggested action</h4><div>" + esc(meta.suggestedAction) + "</div></div>";
          }
        } else {
          body += "<div class=\\"empty-state empty-state-contextual\\">No metadata found for this rule.</div>";
        }

        if (affected && affected.length) {
          body += "<div class=\\"detail-section\\"><h4 class=\\"detail-section-title\\">Affected components</h4>" +
            "<div class=\\"affected-components\\">" +
            affected.slice(0, 200).map(function(p) {
              return "<button type=\\"button\\" class=\\"affected-component-link\\" data-open-component=\\"" + esc(p) + "\\">" + esc(p) + "</button>";
            }).join("") +
            "</div>" +
            "<div class=\\"detail-actions\\"><button type=\\"button\\" class=\\"overview-compare-cta-btn\\" data-open-components-with-rule=\\"" + esc(ruleId) + "\\">Open Components (filtered)</button></div>" +
            "</div>";
        }
        return {
          type: "rule",
          id: ruleId,
          title: title,
          subtitle: subtitle,
          html: body
        };
      }

      function openRuleDetail(ruleId) {
        openDetail(buildRuleDetailPayload(ruleId));
      }

      function buildPatternSubtitle(p) {
        if (!p || !p.meta) return "Pattern";
        var m = p.meta || {};
        var impact = (m.impactLevel || "").toString();
        var count = m.count || 0;
        var area = m.mostAffectedAreaForPattern || "";
        var parts = [];
        if (impact) parts.push(impact.charAt(0).toUpperCase() + impact.slice(1) + " impact");
        if (count) parts.push(count + " components");
        if (area) parts.push("Most in " + area);
        return parts.length ? parts.join(" · ") : "Pattern";
      }

      function buildPatternDetailPayload(patternKey) {
        var p = patternData && patternData.patterns ? patternData.patterns[patternKey] : null;
        var title = (p && p.name) ? p.name : (patternKey || "Pattern");
        var subtitle = buildPatternSubtitle(p);
        var html = (p && p.drawerHtml) ? p.drawerHtml : "<div class=\\"empty-state empty-state-contextual\\">Pattern not found.</div>";
        return { type: "pattern", id: patternKey, title: title, subtitle: subtitle, html: html };
      }

      function openPatternDetail(patternKey, insideModal) {
        var payload = buildPatternDetailPayload(patternKey);
        if (insideModal) pushDetail(payload);
        else openDetail(payload);
      }

      function structLabel(key, fallback) {
        var s = translations && translations.structure ? translations.structure : {};
        return (s && s[key]) ? s[key] : fallback;
      }

      function renderStructureDetailContent(concern) {
        if (!concern) return "<div class=\\"empty-state empty-state-contextual\\">" + esc(structLabel("notFound", "Structure concern not found.")) + "</div>";
        var conf = concern.confidence || "medium";
        var impact = concern.impact || "medium";
        var affectedCount = concern.affectedCount || 0;
        var why = concern.whyItMatters || "";
        var direction = concern.refactorDirection || "";
        var flagged = concern.whyFlaggedHere || "";
        var samplePaths = concern.samplePaths || [];
        var areas = (concern.affectedAreasWithCounts && concern.affectedAreasWithCounts.length) ? concern.affectedAreasWithCounts : [];

        var html = "";
        html += "<div class=\\"drawer-header-block\\">";
        html += "<h3 class=\\"drawer-component-name\\">" + esc(concern.concernType || "Structure concern") + "</h3>";
        html += "<div class=\\"drawer-header-badges\\">" +
          "<span class=\\"badge " + esc(conf) + "\\">" + esc(conf) + "</span>" +
          "<span class=\\"badge " + esc(impact) + "\\">" + esc(impact) + "</span>" +
          "<span class=\\"badge info\\">" + affectedCount + " files</span>" +
        "</div>";
        if (concern.explanation) {
          html += "<p class=\\"drawer-diagnosis-line drawer-diagnosis-one-liner\\">" + esc(concern.explanation) + "</p>";
        }
        html += "</div>";

        if (areas && areas.length) {
          html += "<div class=\\"detail-section\\"><h4 class=\\"detail-section-title\\">" + esc(structLabel("areas", "Areas")) + "</h4>";
          html += "<div class=\\"badges\\">" + areas.slice(0, 12).map(function(a) {
            return "<span class=\\"badge info\\">" + esc(a.area) + " · " + esc(String(a.count)) + "</span>";
          }).join(" ") + "</div></div>";
        }

        if (why) html += "<div class=\\"detail-section\\"><h4 class=\\"detail-section-title\\">" + esc(structLabel("whyItMatters", "Why it matters")) + "</h4><div class=\\"text-muted\\">" + esc(why) + "</div></div>";
        if (direction) html += "<div class=\\"detail-section\\"><h4 class=\\"detail-section-title\\">" + esc(structLabel("refactorDirection", "Refactor direction")) + "</h4><div>" + esc(direction) + "</div></div>";
        if (flagged) html += "<div class=\\"detail-section\\"><h4 class=\\"detail-section-title\\">" + esc(structLabel("whyFlaggedHere", "Why flagged")) + "</h4><div class=\\"text-muted\\">" + esc(flagged) + "</div></div>";

        if (samplePaths && samplePaths.length) {
          html += "<div class=\\"detail-section\\"><h4 class=\\"detail-section-title\\">" + esc(structLabel("samplePaths", "Sample paths")) + "</h4>";
          html += "<div class=\\"drawer-file-context\\">" + samplePaths.slice(0, 8).map(function(p) {
            return "<div class=\\"drawer-path-block\\"><div class=\\"drawer-path\\">" + esc(p) + "</div><button type=\\"button\\" class=\\"drawer-path-copy\\" data-copy-path=\\"" + esc(p) + "\\">Copy</button></div>";
          }).join("") + "</div></div>";
        }

        html += "<div class=\\"structure-modal-actions detail-actions\\">" +
          "<button type=\\"button\\" class=\\"overview-compare-cta-btn\\" data-open-components-with-structure=\\"" + esc(concern.concernType || "") + "\\">" + esc(structLabel("openComponentsFiltered", "Open Components (filtered)")) + "</button>" +
        "</div>";
        return html;
      }

      function buildStructureDetailPayload(concernType) {
        var c = structureByType ? structureByType[concernType] : null;
        var title = c && c.concernType ? c.concernType : (concernType || "Structure");
        var subtitleParts = [];
        if (c && c.confidence) subtitleParts.push(String(c.confidence).toUpperCase() + " confidence");
        if (c && c.impact) subtitleParts.push(String(c.impact).toUpperCase() + " impact");
        var subtitle = subtitleParts.join(" · ");
        return { type: "structure", id: concernType, title: title, subtitle: subtitle, html: renderStructureDetailContent(c) };
      }

      function openStructureDetail(concernType, insideModal) {
        var payload = buildStructureDetailPayload(concernType);
        if (insideModal) pushDetail(payload);
        else openDetail(payload);
      }

      function parseRuleIds(str) {
        if (!str) return [];
        return str.split(/[\\s,]+/).map(function(s){ return (s || "").trim(); }).filter(Boolean);
      }

      var componentsExplorerState = {
        page: 1,
        pageSize: 25
      };

      function compareNum(a, b) { return a === b ? 0 : (a < b ? -1 : 1); }

      function sevRank(code) {
        // CanonicalSeverityCode: CRITICAL/HIGH/WARNING/LOW
        if (code === "CRITICAL") return 4;
        if (code === "HIGH") return 3;
        if (code === "WARNING") return 2;
        return 1;
      }

      function applyComponentsExplorerFilters() {
        var wrap = document.getElementById("components-explorer-list-wrap");
        if (!wrap) return;
        var list = wrap.querySelector(".component-explorer-list");
        if (!list) return;
        var rows = list.querySelectorAll(".component-explorer-row");
        var qEl = document.getElementById("components-search");
        var q = qEl ? (qEl.value || "").toLowerCase().trim() : "";
        var sevEl = document.getElementById("filter-severity");
        var sev = sevEl ? (sevEl.value || "all") : "all";
        var issueEl = document.getElementById("filter-issue-type");
        var issueType = issueEl ? (issueEl.value || "all") : "all";
        var ruleEl = document.getElementById("filter-rule-id");
        var ruleId = ruleEl ? (ruleEl.value || "") : "";
        var structureEl = document.getElementById("filter-structure-concern");
        var structureFilter = structureEl ? (structureEl.value || "").trim() : "";
        var structurePaths = (structureFilter && structureToPaths && structureToPaths[structureFilter]) ? structureToPaths[structureFilter] : null;
        var structurePathSet = structurePaths ? new Set(structurePaths.map(function(p){ return normPath(p); })) : null;
        var showHealthyEl = document.getElementById("show-healthy-components");
        var showHealthy = showHealthyEl ? !!showHealthyEl.checked : true;
        var sortEl = document.getElementById("components-sort");
        var sort = sortEl ? (sortEl.value || "highest-risk") : "highest-risk";
        var pageSizeEl = document.getElementById("components-page-size");
        var pageSize = pageSizeEl ? parseInt(pageSizeEl.value || "25", 10) : 25;
        if (!pageSize || pageSize < 1) pageSize = 25;
        componentsExplorerState.pageSize = pageSize;

        var matched = [];
        for (var i = 0; i < rows.length; i++) {
          var r = rows[i];
          var searchText = (r.getAttribute("data-search") || "").toLowerCase();
          var rSev = r.getAttribute("data-severity") || "LOW";
          var rRules = parseRuleIds(r.getAttribute("data-rule-ids") || "");
          var warningCount = parseInt(r.getAttribute("data-warning-count") || "0", 10) || 0;
          var rIssue = r.getAttribute("data-issue-type") || "all";
          var rPath = normPath(r.getAttribute("data-file-path") || "");

          var ok = true;
          if (q && searchText.indexOf(q) < 0) ok = false;
          if (ok && sev && sev !== "all" && rSev !== sev) ok = false;
          if (ok && issueType && issueType !== "all" && rIssue !== issueType) ok = false;
          if (ok && !showHealthy && warningCount === 0) ok = false;
          if (ok && ruleId && rRules.indexOf(ruleId) < 0) ok = false;
          if (ok && structurePathSet && rPath && !structurePathSet.has(rPath)) ok = false;

          if (ok) matched.push(r);
        }

        // sort matched rows
        matched.sort(function(a, b) {
          var aLines = parseInt(a.getAttribute("data-line-count") || "0", 10) || 0;
          var bLines = parseInt(b.getAttribute("data-line-count") || "0", 10) || 0;
          var aDeps = parseInt(a.getAttribute("data-dependency-count") || "0", 10) || 0;
          var bDeps = parseInt(b.getAttribute("data-dependency-count") || "0", 10) || 0;
          var aWarn = parseInt(a.getAttribute("data-warning-count") || "0", 10) || 0;
          var bWarn = parseInt(b.getAttribute("data-warning-count") || "0", 10) || 0;
          var aRisk = parseFloat(a.getAttribute("data-risk-score") || "0") || 0;
          var bRisk = parseFloat(b.getAttribute("data-risk-score") || "0") || 0;
          var aSev = a.getAttribute("data-severity") || "LOW";
          var bSev = b.getAttribute("data-severity") || "LOW";
          var aName = (a.getAttribute("data-name") || "").toLowerCase();
          var bName = (b.getAttribute("data-name") || "").toLowerCase();

          if (sort === "line-count") return compareNum(bLines, aLines) || compareNum(bWarn, aWarn) || compareNum(aName, bName);
          if (sort === "dependency-count") return compareNum(bDeps, aDeps) || compareNum(bWarn, aWarn) || compareNum(aName, bName);
          if (sort === "warning-count") return compareNum(bWarn, aWarn) || compareNum(bRisk, aRisk) || compareNum(aName, bName);
          if (sort === "severity") return compareNum(sevRank(bSev), sevRank(aSev)) || compareNum(bWarn, aWarn) || compareNum(aName, bName);
          if (sort === "name") return compareNum(aName, bName);
          // default highest-risk
          return compareNum(bRisk, aRisk) || compareNum(sevRank(bSev), sevRank(aSev)) || compareNum(bWarn, aWarn) || compareNum(aName, bName);
        });

        for (var mi = 0; mi < matched.length; mi++) list.appendChild(matched[mi]);

        // pagination
        var total = matched.length;
        var totalPages = Math.max(1, Math.ceil(total / componentsExplorerState.pageSize));
        if (componentsExplorerState.page > totalPages) componentsExplorerState.page = totalPages;
        if (componentsExplorerState.page < 1) componentsExplorerState.page = 1;
        var start = (componentsExplorerState.page - 1) * componentsExplorerState.pageSize;
        var end = start + componentsExplorerState.pageSize;

        for (var ri = 0; ri < rows.length; ri++) {
          var row = rows[ri];
          row.style.display = "none";
        }
        for (var vi = 0; vi < matched.length; vi++) {
          var row2 = matched[vi];
          if (vi >= start && vi < end) row2.style.display = "";
          else row2.style.display = "none";
        }

        var empty = document.getElementById("components-explorer-empty");
        if (empty) empty.style.display = total === 0 ? "" : "none";

        var countEl = document.getElementById("components-search-match-count");
        if (countEl) countEl.textContent = total ? (total + " match") : "";
        var clearBtn = document.getElementById("components-search-clear");
        if (clearBtn) clearBtn.hidden = !q;

        var primary = document.getElementById("components-summary-primary");
        if (primary) {
          var showingFrom = total ? (start + 1) : 0;
          var showingTo = Math.min(end, total);
          primary.textContent = total ? ("Showing " + showingFrom + "–" + showingTo + " of " + total + " matching · " + total + " in this list") : "No matching components";
        }

        var prevBtn = document.getElementById("pagination-prev");
        var nextBtn = document.getElementById("pagination-next");
        var pagesEl = document.getElementById("pagination-pages");
        if (prevBtn) prevBtn.disabled = componentsExplorerState.page <= 1;
        if (nextBtn) nextBtn.disabled = componentsExplorerState.page >= totalPages;
        if (pagesEl) pagesEl.textContent = "Page " + componentsExplorerState.page + " / " + totalPages;
      }

      function bindComponentsExplorer() {
        var page = document.getElementById("page-components");
        if (!page) return;
        var qEl = document.getElementById("components-search");
        var clearBtn = document.getElementById("components-search-clear");
        var sortEl = document.getElementById("components-sort");
        var pageSizeEl = document.getElementById("components-page-size");
        var sevEl = document.getElementById("filter-severity");
        var issueEl = document.getElementById("filter-issue-type");
        var ruleEl = document.getElementById("filter-rule-id");
        var showHealthyEl = document.getElementById("show-healthy-components");
        var resetBtn = document.getElementById("components-reset-filters");
        var prevBtn = document.getElementById("pagination-prev");
        var nextBtn = document.getElementById("pagination-next");

        if (qEl) qEl.addEventListener("input", applyComponentsExplorerFilters);
        if (sortEl) sortEl.addEventListener("change", function() { componentsExplorerState.page = 1; applyComponentsExplorerFilters(); });
        if (pageSizeEl) pageSizeEl.addEventListener("change", function() { componentsExplorerState.page = 1; applyComponentsExplorerFilters(); });
        if (sevEl) sevEl.addEventListener("change", applyComponentsExplorerFilters);
        if (issueEl) issueEl.addEventListener("change", applyComponentsExplorerFilters);
        if (ruleEl) ruleEl.addEventListener("change", applyComponentsExplorerFilters);
        if (showHealthyEl) showHealthyEl.addEventListener("change", applyComponentsExplorerFilters);
        if (clearBtn) clearBtn.addEventListener("click", function() {
          if (qEl) qEl.value = "";
          componentsExplorerState.page = 1;
          applyComponentsExplorerFilters();
        });
        if (resetBtn) resetBtn.addEventListener("click", function() {
          componentsExplorerState.page = 1;
          if (qEl) qEl.value = "";
          if (sortEl) sortEl.value = "highest-risk";
          if (pageSizeEl) pageSizeEl.value = "25";
          if (sevEl) sevEl.value = "all";
          if (issueEl) issueEl.value = "all";
          if (ruleEl) ruleEl.value = "";
          if (showHealthyEl) showHealthyEl.checked = true;
          applyComponentsExplorerFilters();
        });
        if (prevBtn) prevBtn.addEventListener("click", function() {
          componentsExplorerState.page = Math.max(1, componentsExplorerState.page - 1);
          applyComponentsExplorerFilters();
        });
        if (nextBtn) nextBtn.addEventListener("click", function() {
          componentsExplorerState.page = componentsExplorerState.page + 1;
          applyComponentsExplorerFilters();
        });

        page.addEventListener("click", function(e) {
          var row = e.target && e.target.closest ? e.target.closest(".component-explorer-row") : null;
          if (!row) return;
          var fp = row.getAttribute("data-file-path");
          if (!fp) return;
          e.preventDefault();
          openComponentDetail(fp);
        });

        page.addEventListener("keydown", function(e) {
          if (e.key !== "Enter") return;
          var row = e.target && e.target.closest ? e.target.closest(".component-explorer-row") : null;
          if (!row) return;
          var fp = row.getAttribute("data-file-path");
          if (!fp) return;
          e.preventDefault();
          openComponentDetail(fp);
        });

        applyComponentsExplorerFilters();
      }

      function openSnapshotCompareModal() {
        var modal = document.getElementById("snapshot-compare-modal");
        if (!modal) return;
        var listEl = modal.querySelector("[data-snapshot-compare-list]");
        if (!listEl) return;
        renderPickerList();
        modal.removeAttribute("hidden");
        modal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
      }

      function closeSnapshotCompareModal() {
        var modal = document.getElementById("snapshot-compare-modal");
        if (!modal) return;
        modal.setAttribute("hidden", "hidden");
        modal.setAttribute("aria-hidden", "true");
        document.body.style.overflow = "";
      }

      function formatRowLabel(s) {
        if (!s) return "—";
        var date = s.generatedAt || "";
        var hash = s.snapshotHash || "";
        var ver = s.analyzerVersion || "";
        // Keep it compact and stable (Angular-style single-line label).
        return (date ? (date + " — ") : "") + (hash || "—") + (ver ? (" · " + ver) : "");
      }

      function getHistory() { return snapshotHistory || []; }

      function renderPickerList() {
        var modal = document.getElementById("snapshot-compare-modal");
        if (!modal) return;
        var listEl = modal.querySelector("[data-snapshot-compare-list]");
        if (!listEl) return;
        var hist = getHistory();
        if (hist.length === 0) {
          listEl.innerHTML = "<div class=\\"snapshot-compare-empty\\">No previous snapshots found for this workspace.</div>";
          return;
        }
        listEl.innerHTML = hist.map(function(s, i) {
          return "<button type=\\"button\\" class=\\"snapshot-compare-row\\" data-snapshot-index=\\"" + i + "\\">" + esc(formatRowLabel(s)) + "</button>";
        }).join("");
      }

      function findComparisonFor(hash) {
        for (var i = 0; i < snapshotComparisons.length; i++) {
          if (snapshotComparisons[i] && snapshotComparisons[i].snapshotHash === hash) return snapshotComparisons[i];
        }
        return null;
      }

      function updateOverviewCompareUI(hash, comp) {
        var panel = document.querySelector("[data-overview-compare-panel]");
        if (!panel) return;
        var idle = panel.querySelector("[data-overview-compare-idle]");
        var active = panel.querySelector("[data-overview-compare-active]");
        var baselineEl = panel.querySelector("[data-overview-compare-baseline]");
        var summaryEl = panel.querySelector("[data-overview-compare-summary]");
        if (!hash) {
          if (idle) idle.hidden = false;
          if (active) active.hidden = true;
          return;
        }
        if (idle) idle.hidden = true;
        if (active) active.hidden = false;
        if (baselineEl) baselineEl.textContent = "Baseline: " + hash;
        if (summaryEl) {
          if (comp && comp.deltas) {
            summaryEl.textContent =
              "Δ Projects: " + (comp.deltas.projectCount > 0 ? "+" + comp.deltas.projectCount : "" + comp.deltas.projectCount) +
              " · Δ Components: " + (comp.deltas.componentCount > 0 ? "+" + comp.deltas.componentCount : "" + comp.deltas.componentCount) +
              " · Δ Findings: " + (comp.deltas.totalFindings > 0 ? "+" + comp.deltas.totalFindings : "" + comp.deltas.totalFindings);
          } else {
            summaryEl.textContent = "Baseline selected.";
          }
        }
      }

      function setBaseline(hash) {
        window.__BASELINE_SNAPSHOT_HASH__ = hash;
        var bar = document.getElementById("components-explorer-baseline-bar");
        if (!bar) return;
        bar.hidden = false;
        var changeBtn = document.getElementById("components-explorer-baseline-change");
        var clearBtn = document.getElementById("components-explorer-baseline-clear");
        if (changeBtn) changeBtn.hidden = false;
        if (clearBtn) clearBtn.hidden = false;
        var snapLine = document.getElementById("components-explorer-baseline-snapshot-line");
        if (snapLine) snapLine.textContent = "Baseline: " + hash;
        var comp = findComparisonFor(hash);
        var summary = document.getElementById("components-explorer-baseline-summary");
        if (summary) {
          if (comp && comp.deltas) {
            summary.textContent =
              "Δ Projects: " + (comp.deltas.projectCount > 0 ? "+" + comp.deltas.projectCount : "" + comp.deltas.projectCount) +
              " · Δ Components: " + (comp.deltas.componentCount > 0 ? "+" + comp.deltas.componentCount : "" + comp.deltas.componentCount) +
              " · Δ Findings: " + (comp.deltas.totalFindings > 0 ? "+" + comp.deltas.totalFindings : "" + comp.deltas.totalFindings);
          } else {
            summary.textContent = "Baseline selected.";
          }
        }
        updateOverviewCompareUI(hash, comp);
      }

      function clearBaseline() {
        window.__BASELINE_SNAPSHOT_HASH__ = null;
        window.__overviewCompareHistoryIndex__ = null;
        var bar = document.getElementById("components-explorer-baseline-bar");
        if (bar) bar.hidden = true;
        var changeBtn = document.getElementById("components-explorer-baseline-change");
        var clearBtn = document.getElementById("components-explorer-baseline-clear");
        if (changeBtn) changeBtn.hidden = true;
        if (clearBtn) clearBtn.hidden = true;
        updateOverviewCompareUI("", null);
      }

      var overviewCompareDetailModal = document.getElementById("overview-compare-detail-modal");
      var overviewCompareDetailBody = overviewCompareDetailModal ? overviewCompareDetailModal.querySelector("[data-overview-compare-detail-body]") : null;

      function ovLabel(key, fallback) {
        var ov = translations && translations.overview ? translations.overview : {};
        return (ov && ov[key]) ? ov[key] : fallback;
      }

      function renderOverviewCompareDetailHtml(comp) {
        if (!comp) {
          return "<p class=\\"overview-compare-detail-empty\\">" + esc(ovLabel("compareDetailNoData", "No comparison data is available for this baseline.")) + "</p>";
        }
        var html = "";
        html += "<section class=\\"overview-compare-detail-section\\">";
        html += "<p class=\\"overview-compare-detail-muted\\">" + esc(ovLabel("compareDetailSummary", "Summary")) + "</p>";
        html += "<ul class=\\"overview-compare-detail-list\\">";
        html += "<li>" + esc(ovLabel("compareDetailDeltaProjects", "Δ Projects")) + ": " + esc(String(comp.deltas && comp.deltas.projectCount != null ? comp.deltas.projectCount : 0)) + "</li>";
        html += "<li>" + esc(ovLabel("compareDetailDeltaComponents", "Δ Components")) + ": " + esc(String(comp.deltas && comp.deltas.componentCount != null ? comp.deltas.componentCount : 0)) + "</li>";
        html += "<li>" + esc(ovLabel("compareDetailDeltaFindings", "Δ Findings")) + ": " + esc(String(comp.deltas && comp.deltas.totalFindings != null ? comp.deltas.totalFindings : 0)) + "</li>";
        html += "<li>" + esc(ovLabel("compareDetailPrevRisk", "Previous risk")) + ": " + esc(String(comp.previous && comp.previous.riskLevel ? comp.previous.riskLevel : "—")) + "</li>";
        html += "</ul>";
        html += "</section>";
        return html;
      }

      function openOverviewCompareDetailModal() {
        if (!overviewCompareDetailModal || !overviewCompareDetailBody) return;
        var idx = window.__overviewCompareHistoryIndex__;
        if (idx == null || idx === undefined) return;
        var hist = getHistory();
        var row = hist[idx];
        var hash = row && row.snapshotHash ? row.snapshotHash : "";
        var comp = hash ? findComparisonFor(hash) : null;
        overviewCompareDetailBody.innerHTML = renderOverviewCompareDetailHtml(comp);
        overviewCompareDetailModal.removeAttribute("hidden");
        overviewCompareDetailModal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
      }

      function closeOverviewCompareDetailModal() {
        if (!overviewCompareDetailModal) return;
        overviewCompareDetailModal.setAttribute("hidden", "hidden");
        overviewCompareDetailModal.setAttribute("aria-hidden", "true");
        if (overviewCompareDetailBody) overviewCompareDetailBody.innerHTML = "";
        document.body.style.overflow = "";
      }

      function bindSnapshotCompare() {
        document.body.addEventListener("click", function(e) {
          var detailCloseEl = e.target && e.target.closest ? e.target.closest("[data-overview-compare-detail-close]") : null;
          if (detailCloseEl) {
            e.preventDefault();
            e.stopPropagation();
            closeOverviewCompareDetailModal();
            return;
          }
          var detailOpenBtn = e.target && e.target.closest ? e.target.closest("[data-overview-compare-details-open]") : null;
          var detailSummaryOpen = e.target && e.target.closest ? e.target.closest("[data-overview-compare-summary-open]") : null;
          if (detailOpenBtn || detailSummaryOpen) {
            e.preventDefault();
            e.stopPropagation();
            openOverviewCompareDetailModal();
            return;
          }

          var openBtn = e.target && e.target.closest ? e.target.closest("[data-components-compare-open]") : null;
          if (openBtn && !openBtn.disabled) {
            e.preventDefault();
            e.stopPropagation();
            openSnapshotCompareModal();
            return;
          }
          var openOverviewBtn = e.target && e.target.closest ? e.target.closest("[data-overview-compare-open]") : null;
          if (openOverviewBtn) {
            e.preventDefault();
            e.stopPropagation();
            openSnapshotCompareModal();
            return;
          }
          var closeBtn = e.target && e.target.closest ? e.target.closest("[data-snapshot-compare-close]") : null;
          if (closeBtn) {
            e.preventDefault();
            e.stopPropagation();
            closeSnapshotCompareModal();
            return;
          }

          var rowBtn = e.target && e.target.closest ? e.target.closest(".snapshot-compare-row") : null;
          if (rowBtn) {
            var idxStr = rowBtn.getAttribute("data-snapshot-index");
            var idx = idxStr ? parseInt(idxStr, 10) : -1;
            var hist = getHistory();
            var row = idx >= 0 && idx < hist.length ? hist[idx] : null;
            var hash = row && row.snapshotHash ? row.snapshotHash : "";
            window.__overviewCompareHistoryIndex__ = idx;
            if (hash) setBaseline(hash);
            closeSnapshotCompareModal();
            return;
          }

          var changeBtn = e.target && e.target.closest ? e.target.closest("#components-explorer-baseline-change") : null;
          if (changeBtn && !changeBtn.hidden) {
            e.preventDefault();
            e.stopPropagation();
            openSnapshotCompareModal();
            return;
          }
          var clearBtn = e.target && e.target.closest ? e.target.closest("#components-explorer-baseline-clear") : null;
          if (clearBtn && !clearBtn.hidden) {
            e.preventDefault();
            e.stopPropagation();
            clearBaseline();
            return;
          }
          var ovChangeBtn = e.target && e.target.closest ? e.target.closest("[data-overview-compare-change]") : null;
          if (ovChangeBtn) {
            e.preventDefault();
            e.stopPropagation();
            openSnapshotCompareModal();
            return;
          }
          var ovClearBtn = e.target && e.target.closest ? e.target.closest("[data-overview-compare-clear]") : null;
          if (ovClearBtn) {
            e.preventDefault();
            e.stopPropagation();
            clearBaseline();
            return;
          }
        });

        document.addEventListener("keydown", function(e) {
          if (e.key !== "Escape") return;
          if (overviewCompareDetailModal && !overviewCompareDetailModal.hasAttribute("hidden")) {
            closeOverviewCompareDetailModal();
            return;
          }
          closeSnapshotCompareModal();
        });
      }

      function bindDetailModal() {
        if (detailModalBack) detailModalBack.addEventListener("click", goBack);
        if (detailModalClose) detailModalClose.addEventListener("click", closeDetailModal);
        if (detailModalOverlay) detailModalOverlay.addEventListener("click", function(e) { if (e.target === detailModalOverlay) closeDetailModal(); });
        document.addEventListener("keydown", function(e) {
          if (e.key === "Escape") closeDetailModal();
        });
        document.addEventListener("click", function(e) {
          if (!detailModalBody) return;
          var copyBtn = e.target && e.target.closest ? e.target.closest("[data-copy-path]") : null;
          if (copyBtn) {
            var cp = copyBtn.getAttribute("data-copy-path") || "";
            try {
              if (navigator && navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(cp);
            } catch (_) {}
            return;
          }

          var compBtn = e.target && e.target.closest ? e.target.closest("[data-open-component]") : null;
          if (compBtn) {
            var p = compBtn.getAttribute("data-open-component");
            if (p) {
              e.preventDefault();
              closeDetailModal();
              showPage("components");
              window.location.hash = "components";
              openComponentDetail(p);
            }
            return;
          }
          var openComponentsStruct = e.target && e.target.closest ? e.target.closest("[data-open-components-with-structure]") : null;
          if (openComponentsStruct) {
            var st = openComponentsStruct.getAttribute("data-open-components-with-structure") || "";
            if (st) {
              e.preventDefault();
              closeDetailModal();
              showPage("components");
              window.location.hash = "components";
              var structureEl2 = document.getElementById("filter-structure-concern");
              if (structureEl2) {
                structureEl2.value = st;
                componentsExplorerState.page = 1;
                applyComponentsExplorerFilters();
              }
            }
            return;
          }
          var openComponentsBtn = e.target && e.target.closest ? e.target.closest("[data-open-components-with-rule]") : null;
          if (openComponentsBtn) {
            var rid = openComponentsBtn.getAttribute("data-open-components-with-rule");
            if (rid) {
              e.preventDefault();
              closeDetailModal();
              showPage("components");
              window.location.hash = "components";
              var ruleEl = document.getElementById("filter-rule-id");
              if (ruleEl) {
                ruleEl.value = rid;
                componentsExplorerState.page = 1;
                applyComponentsExplorerFilters();
              }
            }
            return;
          }

          // If modal content contains a component/rule entry, allow in-modal navigation with Back.
          var openComponentInline = e.target && e.target.closest ? e.target.closest("[data-file-path]") : null;
          if (openComponentInline && openComponentInline.closest && openComponentInline.closest("#detail-modal-body")) {
            var fp2 = openComponentInline.getAttribute("data-file-path");
            if (fp2) {
              e.preventDefault();
              pushDetail(buildComponentDetailPayload(fp2));
            }
            return;
          }
          var openRuleInline = e.target && e.target.closest ? e.target.closest("[data-rule-id]") : null;
          if (openRuleInline && openRuleInline.closest && openRuleInline.closest("#detail-modal-body")) {
            var rid2 = openRuleInline.getAttribute("data-rule-id");
            if (rid2) {
              e.preventDefault();
              pushDetail(buildRuleDetailPayload(rid2));
            }
            return;
          }

          var openPatternInline = e.target && e.target.closest ? e.target.closest("[data-pattern-key]") : null;
          if (openPatternInline && openPatternInline.closest && openPatternInline.closest("#detail-modal-body")) {
            var pk = openPatternInline.getAttribute("data-pattern-key");
            if (pk) {
              e.preventDefault();
              openPatternDetail(pk, true);
            }
            return;
          }
        });
      }

      function bindPlannerPage() {
        document.body.addEventListener("click", function(e) {
          var showMore = e.target && e.target.closest ? e.target.closest("[data-planner-show-more]") : null;
          if (showMore) {
            e.preventDefault();
            e.stopPropagation();
            var list = document.querySelector(".planner-targets-list");
            if (list) {
              var hidden = list.querySelectorAll(".planner-target-hidden");
              for (var i = 0; i < hidden.length; i++) hidden[i].classList.remove("planner-target-hidden");
            }
            showMore.style.display = "none";
            return;
          }

          var copyPathBtn = e.target && e.target.closest ? e.target.closest(".refactor-target-path-copy") : null;
          if (copyPathBtn) {
            e.preventDefault();
            e.stopPropagation();
            var pathToCopy = copyPathBtn.getAttribute("data-copy-path") || "";
            var success = (translations && translations.actions && translations.actions.copySuccessPath) || "File path copied";
            copyToClipboard(pathToCopy, copyPathBtn, success, "Copy path");
            return;
          }

          var copyStepsBtn = e.target && e.target.closest ? e.target.closest(".copy-refactor-steps-btn") : null;
          if (copyStepsBtn) {
            e.preventDefault();
            e.stopPropagation();
            var stepsRaw = copyStepsBtn.getAttribute("data-copy-steps") || "";
            var parsed = safeJsonParse(stepsRaw);
            var text = Array.isArray(parsed) ? parsed.join(\"\\\\n\") : (stepsRaw || "");
            var success2 = (translations && translations.actions && translations.actions.copySuccessSteps) || "Refactor steps copied";
            copyToClipboard(text, copyStepsBtn, success2, "Copy steps");
            return;
          }

          var navLink = e.target && e.target.closest ? e.target.closest(".planner-nav-link") : null;
          if (navLink) {
            e.preventDefault();
            e.stopPropagation();
            var nav = navLink.getAttribute("data-nav") || "";
            var search = navLink.getAttribute("data-search");
            var ruleId = navLink.getAttribute("data-rule-id");
            var structureConcern = navLink.getAttribute("data-structure-concern");
            var issueType = navLink.getAttribute("data-issue-type");
            var plannerSection = navLink.getAttribute("data-planner-section");
            if (nav && VALID_PAGES.indexOf(nav) >= 0) {
              closeDetailModal();
              showPage(nav);
              window.location.hash = nav;
              if (nav === "planner" && plannerSection) {
                requestAnimationFrame(function() {
                  var sectionEl = document.getElementById(plannerSection);
                  if (sectionEl && sectionEl.scrollIntoView) sectionEl.scrollIntoView({ behavior: "smooth", block: "start" });
                });
              }
              if (nav === "components") {
                var si = document.getElementById("components-search");
                var ruleEl = document.getElementById("filter-rule-id");
                var structureEl = document.getElementById("filter-structure-concern");
                var issueEl = document.getElementById("filter-issue-type");
                var severityEl = document.getElementById("filter-severity");
                var showHealthyEl = document.getElementById("show-healthy-components");
                if (si) si.value = "";
                if (ruleEl) ruleEl.value = "";
                if (structureEl) structureEl.value = "";
                if (issueEl) issueEl.value = "all";
                if (severityEl) severityEl.value = "all";
                if (showHealthyEl) showHealthyEl.checked = true;
                if (search && si) si.value = search;
                if (ruleId && ruleEl) ruleEl.value = ruleId;
                if (structureConcern && structureEl) structureEl.value = structureConcern;
                if (issueType && issueEl) issueEl.value = issueType;
                componentsExplorerState.page = 1;
                applyComponentsExplorerFilters();
              }
            }
            return;
          }
        });
      }

      function bindStructurePage() {
        var page = document.getElementById("page-structure");
        if (!page) return;

        function impactRank(v) {
          if (v === "high") return 3;
          if (v === "medium") return 2;
          return 1;
        }
        function confRank(v) {
          if (v === "high") return 3;
          if (v === "medium") return 2;
          return 1;
        }

        function applyStructureFiltersAndSort() {
          var list = document.getElementById("structure-concerns-list");
          if (!list) return;
          var cards = list.querySelectorAll(".structure-concern-card");
          var sortEl = document.getElementById("structure-sort");
          var sort = sortEl ? (sortEl.value || "impact") : "impact";
          var confEl = document.getElementById("structure-filter-confidence");
          var conf = confEl ? (confEl.value || "") : "";
          var impEl = document.getElementById("structure-filter-impact");
          var imp = impEl ? (impEl.value || "") : "";

          var visible = [];
          for (var i = 0; i < cards.length; i++) {
            var c = cards[i];
            var cConf = c.getAttribute("data-confidence") || "medium";
            var cImp = c.getAttribute("data-impact") || "medium";
            var ok = true;
            if (conf && cConf !== conf) ok = false;
            if (ok && imp && cImp !== imp) ok = false;
            c.style.display = ok ? "" : "none";
            if (ok) visible.push(c);
          }

          function strCompare(a, b) {
            a = (a || "").toString();
            b = (b || "").toString();
            return a === b ? 0 : (a < b ? -1 : 1);
          }

          visible.sort(function(a, b) {
            var aType = a.getAttribute("data-concern-type") || "";
            var bType = b.getAttribute("data-concern-type") || "";
            var aConf = a.getAttribute("data-confidence") || "medium";
            var bConf = b.getAttribute("data-confidence") || "medium";
            var aImp = a.getAttribute("data-impact") || "medium";
            var bImp = b.getAttribute("data-impact") || "medium";
            var aAff = parseInt(a.getAttribute("data-affected-count") || "0", 10) || 0;
            var bAff = parseInt(b.getAttribute("data-affected-count") || "0", 10) || 0;
            if (sort === "confidence") return compareNum(confRank(bConf), confRank(aConf)) || compareNum(impactRank(bImp), impactRank(aImp)) || compareNum(bAff, aAff) || strCompare(aType, bType);
            if (sort === "affected") return compareNum(bAff, aAff) || compareNum(impactRank(bImp), impactRank(aImp)) || compareNum(confRank(bConf), confRank(aConf)) || strCompare(aType, bType);
            if (sort === "type") return strCompare(aType, bType) || compareNum(impactRank(bImp), impactRank(aImp)) || compareNum(confRank(bConf), confRank(aConf));
            // default impact
            return compareNum(impactRank(bImp), impactRank(aImp)) || compareNum(confRank(bConf), confRank(aConf)) || compareNum(bAff, aAff) || strCompare(aType, bType);
          });

          for (var j = 0; j < visible.length; j++) list.appendChild(visible[j]);
        }

        var sortEl = document.getElementById("structure-sort");
        var confEl = document.getElementById("structure-filter-confidence");
        var impEl = document.getElementById("structure-filter-impact");
        if (sortEl) sortEl.addEventListener("change", applyStructureFiltersAndSort);
        if (confEl) confEl.addEventListener("change", applyStructureFiltersAndSort);
        if (impEl) impEl.addEventListener("change", applyStructureFiltersAndSort);

        page.addEventListener("click", function(e) {
          var viewBtn = e.target && e.target.closest ? e.target.closest(".structure-btn-view") : null;
          if (viewBtn) {
            var ct = viewBtn.getAttribute("data-concern-type") || "";
            if (ct) { e.preventDefault(); openStructureDetail(ct, false); }
            return;
          }

          var navLink = e.target && e.target.closest ? e.target.closest("[data-structure-concern]") : null;
          if (navLink) {
            var st = navLink.getAttribute("data-structure-concern") || "";
            var nav = navLink.getAttribute("data-nav") || "";
            if (st && nav === "components") {
              e.preventDefault();
              closeDetailModal();
              showPage("components");
              window.location.hash = "components";
              var sEl = document.getElementById("filter-structure-concern");
              if (sEl) {
                sEl.value = st;
                componentsExplorerState.page = 1;
                applyComponentsExplorerFilters();
              }
              return;
            }
          }
        });

        applyStructureFiltersAndSort();
      }

      function bindPatternsPage() {
        var page = document.getElementById("page-patterns");
        if (!page) return;
        page.addEventListener("click", function(e) {
          var btn = e.target && e.target.closest ? e.target.closest(".pattern-explore-btn") : null;
          if (!btn) return;
          var key = btn.getAttribute("data-pattern-key");
          if (!key) return;
          e.preventDefault();
          openPatternDetail(key, false);
        });
      }

      function bindRulesPage() {
        var page = document.getElementById("page-rules");
        if (!page) return;
        var sevEl = document.getElementById("rules-filter-severity");
        var trigEl = document.getElementById("rules-filter-triggered");
        var qEl = document.getElementById("rules-filter-search");
        var sortEl = document.getElementById("rules-filter-sort");
        var catEl = document.getElementById("rules-filter-category");

        function applyRulesFilters() {
          var cards = page.querySelectorAll(".rule-card-compact");
          var severityFilter = (sevEl && sevEl.value) || "";
          var triggeredFilter = (trigEl && trigEl.value) || "";
          var categoryFilter = (catEl && catEl.value) || "";
          var q = ((qEl && qEl.value) || "").trim().toLowerCase();
          var sortBy = (sortEl && sortEl.value) || "priority";

          var shown = 0;
          for (var i = 0; i < cards.length; i++) {
            var c = cards[i];
            var title = (c.querySelector(".rule-card-title") && c.querySelector(".rule-card-title").textContent) || "";
            var id = c.getAttribute("data-rule-id") || "";
            var cat = c.getAttribute("data-category") || "";
            var sev = (c.getAttribute("data-severity") || "").toLowerCase();
            var trig = c.getAttribute("data-triggered") || "false";
            var ok = true;
            if (q) {
              var hay = (title + " " + id + " " + cat).toLowerCase();
              if (hay.indexOf(q) < 0) ok = false;
            }
            if (ok && severityFilter && sev !== severityFilter) ok = false;
            if (ok && triggeredFilter && trig !== triggeredFilter) ok = false;
            if (ok && categoryFilter && cat !== categoryFilter) ok = false;
            c.style.display = ok ? "" : "none";
            if (ok) shown++;
          }

          // sorting: move visible cards within their list (best-effort)
          var visible = [];
          for (var j = 0; j < cards.length; j++) if (cards[j].style.display !== "none") visible.push(cards[j]);
          visible.sort(function(a, b) {
            var ap = parseInt(a.getAttribute("data-priority-score") || "0", 10) || 0;
            var bp = parseInt(b.getAttribute("data-priority-score") || "0", 10) || 0;
            var av = parseInt(a.getAttribute("data-violation-count") || "0", 10) || 0;
            var bv = parseInt(b.getAttribute("data-violation-count") || "0", 10) || 0;
            var aa = parseInt(a.getAttribute("data-affected-count") || "0", 10) || 0;
            var ba = parseInt(b.getAttribute("data-affected-count") || "0", 10) || 0;
            var ac = a.getAttribute("data-category") || "";
            var bc = b.getAttribute("data-category") || "";
            if (sortBy === "count") return compareNum(bv, av) || compareNum(bp, ap);
            if (sortBy === "affected") return compareNum(ba, aa) || compareNum(bp, ap);
            if (sortBy === "category") return compareNum(ac, bc) || compareNum(bp, ap);
            return compareNum(bp, ap) || compareNum(bv, av);
          });
          for (var k = 0; k < visible.length; k++) {
            var parent = visible[k].parentElement;
            if (parent) parent.appendChild(visible[k]);
          }

          var strip = document.getElementById("rules-showing-strip");
          if (strip) strip.textContent = shown ? (shown + " rules shown") : "No rules match the current filters.";
        }

        if (qEl) qEl.addEventListener("input", applyRulesFilters);
        if (sevEl) sevEl.addEventListener("change", applyRulesFilters);
        if (trigEl) trigEl.addEventListener("change", applyRulesFilters);
        if (catEl) catEl.addEventListener("change", applyRulesFilters);
        if (sortEl) sortEl.addEventListener("change", applyRulesFilters);

        page.addEventListener("click", function(e) {
          var card = e.target && e.target.closest ? e.target.closest(".rule-card-compact") : null;
          if (card) {
            var rid = card.getAttribute("data-rule-id");
            if (rid) { e.preventDefault(); openRuleDetail(rid); }
          }
        });
        page.addEventListener("keydown", function(e) {
          if (e.key !== "Enter") return;
          var card = e.target && e.target.closest ? e.target.closest(".rule-card-compact") : null;
          if (card) {
            var rid = card.getAttribute("data-rule-id");
            if (rid) { e.preventDefault(); openRuleDetail(rid); }
          }
        });

        applyRulesFilters();
      }

      function bindExport() {
        var btn = document.getElementById("export-report-btn");
        if (!btn) return;
        btn.disabled = false;
        btn.style.opacity = "";
        btn.style.cursor = "";
        btn.addEventListener("click", function() {
          try {
            var currentPage = window.__CURRENT_PAGE__ || "overview";
            document.body.setAttribute("data-initial-page", currentPage);
            var html = "<!DOCTYPE html>\\n" + document.documentElement.outerHTML;
            document.body.removeAttribute("data-initial-page");
            var wp = (window.__MODULENS_SNAPSHOT__ && window.__MODULENS_SNAPSHOT__.workspacePath) || "";
            var segments = (wp || "").replace(/\\\\/g, "/").replace(/\\/$/, "").split("/");
            var baseName = segments.length ? segments[segments.length - 1] : "report";
            var sanitized = baseName.replace(/[\\\\/:*?\"<>|]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "report";
            var filename = "modulens-react-report-" + sanitized + ".html";
            var blob = new Blob([html], { type: "text/html; charset=utf-8" });
            var a = document.createElement("a");
            a.href = URL.createObjectURL(blob);
            a.download = filename;
            a.click();
            URL.revokeObjectURL(a.href);
          } catch (err) {
            console.error("[Modulens] Export failed:", err);
          }
        });
      }

      bindSidebarNavigation();
      bindComponentsExplorer();
      bindDetailModal();
      bindSnapshotCompare();
      bindPatternsPage();
      bindRulesPage();
      bindStructurePage();
      bindPlannerPage();
      bindExport();
    })();`;

