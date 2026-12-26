(() => {
  // src/shared/constants.js
  var STATES = {
    IDLE: "IDLE",
    RECORDING: "RECORDING",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    ERROR: "ERROR"
  };
  var MSG = {
    // Popup -> Background
    GET_STATE: "GET_STATE",
    START_RECORDING: "START_RECORDING",
    STOP_RECORDING: "STOP_RECORDING",
    START_LOOP: "START_LOOP",
    PAUSE_LOOP: "PAUSE_LOOP",
    RESUME_LOOP: "RESUME_LOOP",
    STOP_LOOP: "STOP_LOOP",
    UPDATE_CONFIG: "UPDATE_CONFIG",
    SAVE_FLOW: "SAVE_FLOW",
    DELETE_FLOW: "DELETE_FLOW",
    SELECT_FLOW: "SELECT_FLOW",
    IMPORT_FLOWS: "IMPORT_FLOWS",
    CLEAR_LOGS: "CLEAR_LOGS",
    // Background -> Content
    SET_RECORDER_ACTIVE: "SET_RECORDER_ACTIVE",
    EXECUTE_STEP: "EXECUTE_STEP",
    ABORT_STEP: "ABORT_STEP",
    SYNC_UI_STATE: "SYNC_UI_STATE",
    // Content -> Background
    RECORDED_STEP: "RECORDED_STEP",
    CONTENT_READY: "CONTENT_READY",
    FLOATING_PAUSE_TOGGLE: "FLOATING_PAUSE_TOGGLE",
    FLOATING_STOP: "FLOATING_STOP",
    // Background -> Popup broadcast
    STATE_UPDATED: "STATE_UPDATED"
  };
  var FLOATING_HOST_ID = "thi-autoclick-floating-host";
  function generateId(prefix = "id") {
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${Date.now().toString(36)}_${rand}`;
  }

  // src/content/selector-engine.js
  function isStableId(id) {
    if (!id || typeof id !== "string") return false;
    const trimmed = id.trim();
    if (!trimmed) return false;
    if (/^:[a-zA-Z0-9_-]+:$/.test(trimmed)) return false;
    if (/^\d+$/.test(trimmed)) return false;
    if (/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i.test(trimmed)) return false;
    if (/^(radix|headlessui|react-select|mui|ember|downshift|select2|el-id)-/i.test(trimmed)) return false;
    if (/\d{6,}/.test(trimmed)) return false;
    if (/[-_][0-9a-f]{7,}$/i.test(trimmed)) return false;
    return true;
  }
  function cssEscape(str) {
    if (typeof globalThis.CSS !== "undefined" && typeof globalThis.CSS.escape === "function") {
      return globalThis.CSS.escape(str);
    }
    return String(str).replace(/([^\w-])/g, "\\$1");
  }
  function escapeAttrValue(str) {
    return String(str).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  }
  function escapeXPathLiteral(str) {
    const s = String(str);
    if (!s.includes("'")) return `'${s}'`;
    if (!s.includes('"')) return `"${s}"`;
    const parts = s.split("'").map((p) => `'${p}'`);
    return `concat(${parts.join(`, "'", `)})`;
  }
  function normalizeText(str) {
    return String(str || "").replace(/\s+/g, " ").trim();
  }
  function isElementDisabled(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.disabled === true) return true;
    const ariaDisabled = (el.getAttribute?.("aria-disabled") || "").toLowerCase();
    if (ariaDisabled === "true") return true;
    const dataDisabled = (el.getAttribute?.("data-disabled") || "").toLowerCase();
    if (dataDisabled === "true") return true;
    return false;
  }
  function isElementVisible(el) {
    if (!el || !el.isConnected) return false;
    const win = el.ownerDocument?.defaultView;
    let cur = el;
    while (cur && cur.nodeType === 1) {
      if (cur.hidden) return false;
      if (win && typeof win.getComputedStyle === "function") {
        const style = win.getComputedStyle(cur);
        if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
          return false;
        }
      } else {
        if (cur.style?.display === "none" || cur.style?.visibility === "hidden" || cur.style?.opacity === "0") {
          return false;
        }
      }
      cur = cur.parentElement;
    }
    return true;
  }
  function isOptionLikeElement(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = (el.tagName || "").toLowerCase();
    const role = (el.getAttribute?.("role") || "").toLowerCase();
    if (tag === "li" || tag === "option") return true;
    if (["option", "menuitem", "menuitemradio", "menuitemcheckbox", "tab"].includes(role)) {
      return true;
    }
    if (el.closest?.('[role="listbox"], [role="menu"]')) {
      return true;
    }
    return false;
  }
  function getElementLabelText(el, doc = el?.ownerDocument) {
    if (!el) return "";
    const ariaLabel = normalizeText(el.getAttribute?.("aria-label"));
    if (ariaLabel) return ariaLabel;
    const id = el.getAttribute?.("id");
    if (id && doc) {
      try {
        const label = doc.querySelector(`label[for="${escapeAttrValue(id)}"]`);
        if (label) {
          const text = normalizeText(label.textContent);
          if (text) return text;
        }
      } catch {
      }
    }
    const parentLabel = el.closest?.("label");
    if (parentLabel) {
      const clone = parentLabel.cloneNode(true);
      clone.querySelectorAll("input, select, textarea, button").forEach((child) => child.remove());
      const text = normalizeText(clone.textContent);
      if (text) return text;
    }
    const placeholder = normalizeText(el.getAttribute?.("placeholder"));
    if (placeholder) return placeholder;
    const tag = (el.tagName || "").toLowerCase();
    const role = (el.getAttribute?.("role") || "").toLowerCase();
    if (tag === "button" || tag === "a" || role === "button" || isOptionLikeElement(el)) {
      const text = normalizeText(el.textContent);
      if (text && text.length <= 100) return text;
    }
    if (tag === "input" && ["submit", "button", "reset"].includes((el.type || "").toLowerCase())) {
      const val = normalizeText(el.value);
      if (val) return val;
    }
    return normalizeText(el.getAttribute?.("name") || el.getAttribute?.("data-testid") || "");
  }
  function queryAllCss(selector, doc) {
    try {
      return Array.from(doc.querySelectorAll(selector));
    } catch {
      return [];
    }
  }
  function buildCssPath(el, doc = el?.ownerDocument) {
    if (!el || el.nodeType !== 1) return "";
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1 && cur !== doc.documentElement) {
      const tag = cur.tagName.toLowerCase();
      if (cur.id && isStableId(cur.id)) {
        parts.unshift(`#${cssEscape(cur.id)}`);
        break;
      }
      const testId = cur.getAttribute("data-testid");
      if (testId) {
        parts.unshift(`${tag}[data-testid="${escapeAttrValue(testId)}"]`);
        break;
      }
      let nth = 1;
      let sib = cur.previousElementSibling;
      while (sib) {
        if (sib.tagName === cur.tagName) nth += 1;
        sib = sib.previousElementSibling;
      }
      let hasSameTagSibling = nth > 1;
      if (!hasSameTagSibling) {
        let next = cur.nextElementSibling;
        while (next) {
          if (next.tagName === cur.tagName) {
            hasSameTagSibling = true;
            break;
          }
          next = next.nextElementSibling;
        }
      }
      parts.unshift(hasSameTagSibling ? `${tag}:nth-of-type(${nth})` : tag);
      cur = cur.parentElement;
      if (parts.length >= 6) break;
    }
    return parts.join(" > ");
  }
  function buildXPath(el, doc = el?.ownerDocument) {
    if (!el || el.nodeType !== 1) return "";
    const tag = el.tagName.toLowerCase();
    const testId = el.getAttribute("data-testid");
    if (testId) {
      return `xpath://*[@data-testid=${escapeXPathLiteral(testId)}]`;
    }
    if (el.id && isStableId(el.id)) {
      return `xpath://*[@id=${escapeXPathLiteral(el.id)}]`;
    }
    const name = el.getAttribute("name");
    if (name) {
      const inputType = (el.getAttribute("type") || "").toLowerCase();
      if (inputType === "radio" && el.value) {
        return `xpath://${tag}[@name=${escapeXPathLiteral(name)} and @value=${escapeXPathLiteral(el.value)}]`;
      }
      return `xpath://${tag}[@name=${escapeXPathLiteral(name)}]`;
    }
    const parts = [];
    let cur = el;
    while (cur && cur.nodeType === 1 && cur !== doc.documentElement) {
      const cTag = cur.tagName.toLowerCase();
      let idx = 1;
      let sib = cur.previousElementSibling;
      while (sib) {
        if (sib.tagName === cur.tagName) idx += 1;
        sib = sib.previousElementSibling;
      }
      parts.unshift(`${cTag}[${idx}]`);
      cur = cur.parentElement;
      if (parts.length >= 6) break;
    }
    return parts.length ? `xpath://*/${parts.join("/")}` : `xpath://${tag}`;
  }
  function buildSelectors(el, doc = el?.ownerDocument) {
    if (!el || el.nodeType !== 1) {
      return { primary: "", fallbacks: [], attributes: {} };
    }
    const tag = el.tagName.toLowerCase();
    const inputType = (el.getAttribute("type") || "").toLowerCase();
    const stableCssCandidates = [];
    const testId = el.getAttribute("data-testid");
    const dataTest = el.getAttribute("data-test");
    const dataCy = el.getAttribute("data-cy");
    const name = el.getAttribute("name");
    const id = el.getAttribute("id");
    const ariaLabel = el.getAttribute("aria-label");
    const placeholder = el.getAttribute("placeholder");
    const role = el.getAttribute("role");
    const dataValue = el.getAttribute("data-value");
    const optionLike = isOptionLikeElement(el);
    const labelText = getElementLabelText(el, doc);
    const rawText = tag === "button" || tag === "a" || role === "button" || optionLike ? normalizeText(el.textContent).slice(0, 100) : "";
    if (testId) stableCssCandidates.push(`[data-testid="${escapeAttrValue(testId)}"]`);
    if (dataTest) stableCssCandidates.push(`[data-test="${escapeAttrValue(dataTest)}"]`);
    if (dataCy) stableCssCandidates.push(`[data-cy="${escapeAttrValue(dataCy)}"]`);
    if (id && isStableId(id)) {
      stableCssCandidates.push(`#${cssEscape(id)}`);
    }
    if (name) {
      if (inputType === "radio" && el.value) {
        stableCssCandidates.push(`${tag}[name="${escapeAttrValue(name)}"][value="${escapeAttrValue(el.value)}"]`);
      } else if (inputType === "checkbox" && el.value && el.value !== "on") {
        stableCssCandidates.push(`${tag}[name="${escapeAttrValue(name)}"][value="${escapeAttrValue(el.value)}"]`);
      } else {
        stableCssCandidates.push(`${tag}[name="${escapeAttrValue(name)}"]`);
      }
    }
    if (dataValue) {
      if (role) {
        stableCssCandidates.push(`[role="${escapeAttrValue(role)}"][data-value="${escapeAttrValue(dataValue)}"]`);
      }
      stableCssCandidates.push(`${tag}[data-value="${escapeAttrValue(dataValue)}"]`);
    }
    if (ariaLabel) {
      stableCssCandidates.push(`${tag}[aria-label="${escapeAttrValue(ariaLabel)}"]`);
    }
    if (placeholder) {
      stableCssCandidates.push(`${tag}[placeholder="${escapeAttrValue(placeholder)}"]`);
    }
    let textXPath = "";
    if (optionLike && rawText) {
      const lit = escapeXPathLiteral(rawText);
      textXPath = role ? `xpath://*[@role=${escapeXPathLiteral(role)} and normalize-space(.)=${lit}]` : `xpath://${tag}[normalize-space(.)=${lit} and not(.//${tag}[normalize-space(.)=${lit}])]`;
    }
    const positionalCandidates = [];
    const cssPath = buildCssPath(el, doc);
    if (cssPath) positionalCandidates.push(cssPath);
    const xpath = buildXPath(el, doc);
    if (xpath) positionalCandidates.push(xpath);
    const allCandidates = [...stableCssCandidates, ...textXPath ? [textXPath] : [], ...positionalCandidates];
    const unique = [];
    const seen = /* @__PURE__ */ new Set();
    for (const sel of allCandidates) {
      if (!sel || seen.has(sel)) continue;
      seen.add(sel);
      unique.push(sel);
    }
    let primary = "";
    for (const sel of stableCssCandidates) {
      const matches = queryAllCss(sel, doc);
      if (matches.length === 1 && matches[0] === el) {
        primary = sel;
        break;
      }
    }
    if (!primary && textXPath) {
      const matches = evaluateXPath(textXPath, doc);
      if (matches.length === 1 && matches[0] === el) {
        primary = textXPath;
      }
    }
    if (!primary) {
      for (const sel of unique) {
        if (sel.startsWith("xpath:")) continue;
        const matches = queryAllCss(sel, doc);
        if (matches.length === 1 && matches[0] === el) {
          primary = sel;
          break;
        }
      }
    }
    if (!primary) {
      primary = unique[0] || "";
    }
    const fallbacks = unique.filter((s) => s !== primary);
    return {
      primary,
      fallbacks,
      attributes: {
        tagName: tag,
        inputType,
        testId: testId || "",
        name: name || "",
        id: id && isStableId(id) ? id : "",
        ariaLabel: ariaLabel || "",
        placeholder: placeholder || "",
        labelText: labelText || "",
        text: rawText || "",
        role: role || "",
        value: inputType === "radio" ? el.value || "" : ""
      }
    };
  }
  function evaluateXPath(xpathExpr, doc) {
    try {
      const raw = xpathExpr.replace(/^xpath:/, "");
      const XPathResultCtor = doc.defaultView?.XPathResult || globalThis.XPathResult;
      const resultType = XPathResultCtor ? XPathResultCtor.ORDERED_NODE_SNAPSHOT_TYPE : 7;
      const res = doc.evaluate(raw, doc, null, resultType, null);
      const items = [];
      for (let i = 0; i < res.snapshotLength; i++) {
        const node = res.snapshotItem(i);
        if (node && node.nodeType === 1) items.push(node);
      }
      return items;
    } catch {
      return [];
    }
  }
  function pickBestMatch(elements, { onlyInteractable = false } = {}) {
    if (!elements || elements.length === 0) return null;
    const visibleEnabled = elements.filter((el) => isElementVisible(el) && !isElementDisabled(el));
    if (visibleEnabled.length > 0) return visibleEnabled[0];
    if (onlyInteractable) return null;
    const anyVisible = elements.filter((el) => isElementVisible(el));
    if (anyVisible.length > 0) return anyVisible[0];
    return elements[0];
  }
  function findBySemanticAttributes(attrs, doc, options = {}) {
    if (!attrs || !doc) return null;
    const { onlyInteractable = false } = options;
    const tag = attrs.tagName || "*";
    if (attrs.labelText) {
      const targetText = normalizeText(attrs.labelText).toLowerCase();
      const labels = Array.from(doc.querySelectorAll("label"));
      for (const label of labels) {
        const clone = label.cloneNode(true);
        clone.querySelectorAll("input, select, textarea, button").forEach((c) => c.remove());
        const lText = normalizeText(clone.textContent).toLowerCase();
        if (lText === targetText || lText.includes(targetText)) {
          const forId = label.getAttribute("for");
          if (forId) {
            const target = doc.getElementById(forId);
            const hit2 = pickBestMatch(target ? [target] : [], { onlyInteractable });
            if (hit2) return hit2;
          }
          const nested = label.querySelector(tag === "*" ? "input, select, textarea" : tag);
          const hit = pickBestMatch(nested ? [nested] : [], { onlyInteractable });
          if (hit) return hit;
        }
      }
    }
    if (attrs.text && (tag === "button" || tag === "a" || attrs.role === "button")) {
      const targetText = normalizeText(attrs.text).toLowerCase();
      const candidates = Array.from(doc.querySelectorAll('button, a, [role="button"], input[type="submit"], input[type="button"]'));
      const matched = candidates.filter((c) => {
        const cText = normalizeText(c.tagName === "INPUT" ? c.value : c.textContent).toLowerCase();
        return cText === targetText;
      });
      const hit = pickBestMatch(matched, { onlyInteractable });
      if (hit) return hit;
    }
    if (attrs.text) {
      const targetText = normalizeText(attrs.text).toLowerCase();
      const optionCandidates = Array.from(
        doc.querySelectorAll('li, option, [role="option"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="tab"], [role="listbox"] > *, [role="menu"] > *')
      );
      const matched = optionCandidates.filter((c) => normalizeText(c.textContent).toLowerCase() === targetText);
      const hit = pickBestMatch(matched, { onlyInteractable });
      if (hit) return hit;
    }
    if (attrs.placeholder) {
      const matches = queryAllCss(`${tag}[placeholder="${escapeAttrValue(attrs.placeholder)}"]`, doc);
      const hit = pickBestMatch(matches, { onlyInteractable });
      if (hit) return hit;
    }
    if (attrs.ariaLabel) {
      const matches = queryAllCss(`${tag}[aria-label="${escapeAttrValue(attrs.ariaLabel)}"]`, doc);
      const hit = pickBestMatch(matches, { onlyInteractable });
      if (hit) return hit;
    }
    return null;
  }
  function findElement(selectors, doc = globalThis.document, options = {}) {
    if (!selectors || !doc) return null;
    const { onlyInteractable = false } = options;
    const list = [selectors.primary, ...selectors.fallbacks || []].filter(Boolean);
    for (const sel of list) {
      const matches = sel.startsWith("xpath:") ? evaluateXPath(sel, doc) : queryAllCss(sel, doc);
      const hit = pickBestMatch(matches, { onlyInteractable });
      if (hit) return hit;
    }
    return findBySemanticAttributes(selectors.attributes, doc, { onlyInteractable });
  }
  function waitForElement(selectors, options = {}) {
    const {
      doc = globalThis.document,
      timeoutMs = 8e3,
      pollIntervalMs = 100,
      signal = null,
      onlyInteractable = true
    } = options;
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(new Error("Thao t\xE1c \u0111\xE3 b\u1ECB d\u1EEBng b\u1EDFi ng\u01B0\u1EDDi d\xF9ng."));
        return;
      }
      const immediate = findElement(selectors, doc, { onlyInteractable });
      if (immediate) {
        resolve(immediate);
        return;
      }
      let settled = false;
      let observer = null;
      let intervalId = null;
      let timeoutId = null;
      const cleanup = () => {
        if (observer) {
          observer.disconnect();
          observer = null;
        }
        if (intervalId) {
          clearInterval(intervalId);
          intervalId = null;
        }
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }
        if (signal) {
          signal.removeEventListener("abort", onAbort);
        }
      };
      const onAbort = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("Thao t\xE1c \u0111\xE3 b\u1ECB d\u1EEBng b\u1EDFi ng\u01B0\u1EDDi d\xF9ng."));
      };
      const check = () => {
        if (settled) return;
        const found = findElement(selectors, doc, { onlyInteractable });
        if (found) {
          settled = true;
          cleanup();
          resolve(found);
        }
      };
      if (signal) {
        signal.addEventListener("abort", onAbort, { once: true });
      }
      const ObserverCtor = doc.defaultView?.MutationObserver || globalThis.MutationObserver;
      if (ObserverCtor && doc.documentElement) {
        observer = new ObserverCtor(check);
        observer.observe(doc.documentElement, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["style", "class", "hidden", "disabled", "aria-disabled", "data-disabled"]
        });
      }
      intervalId = setInterval(check, pollIntervalMs);
      timeoutId = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        const desc = selectors?.attributes?.labelText || selectors?.attributes?.text || selectors?.primary || "ph\u1EA7n t\u1EED";
        reject(new Error(`H\u1EBFt th\u1EDDi gian ch\u1EDD (${timeoutMs}ms) kh\xF4ng t\xECm th\u1EA5y ho\u1EB7c ph\u1EA7n t\u1EED \u0111ang b\u1ECB kh\xF3a: ${desc}`));
      }, timeoutMs);
    });
  }

  // src/content/recorder.js
  var IMPORTANT_KEYS = /* @__PURE__ */ new Set(["Enter", "Tab", "Escape"]);
  var TEXT_INPUT_TYPES = /* @__PURE__ */ new Set([
    "",
    "text",
    "email",
    "number",
    "password",
    "search",
    "tel",
    "url",
    "date",
    "time",
    "datetime-local",
    "month",
    "week"
  ]);
  function isExtensionUiEvent(event, hostId = FLOATING_HOST_ID) {
    if (!event) return false;
    if (typeof event.composedPath === "function") {
      const path = event.composedPath();
      for (const node of path) {
        if (!node || typeof node !== "object") continue;
        if (node.id === hostId || node.dataset?.autoclickUi === "true") {
          return true;
        }
      }
    }
    const target = event.target;
    if (target && typeof target.closest === "function") {
      if (target.closest(`#${hostId}, [data-autoclick-ui="true"]`)) {
        return true;
      }
    }
    return false;
  }
  function isTextInputElement(el) {
    if (!el || el.nodeType !== 1) return false;
    const tag = el.tagName.toLowerCase();
    if (tag === "textarea") return true;
    if (tag === "input") {
      const t = (el.getAttribute("type") || "text").toLowerCase();
      return TEXT_INPUT_TYPES.has(t);
    }
    if (el.isContentEditable) return true;
    return false;
  }
  function getClickableTarget(target) {
    if (!target || target.nodeType !== 1) return null;
    const tag = target.tagName.toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select" || target.isContentEditable) {
      return target;
    }
    const interactive = target.closest(
      'button, a, [role="button"], [role="option"], [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="tab"], input[type="submit"], input[type="button"], input[type="reset"], summary'
    );
    if (interactive) return interactive;
    const li = target.closest("li");
    if (li && !li.querySelector("input, textarea, select, form")) {
      return li;
    }
    return target;
  }
  function createRecorder({ doc = globalThis.document, onRecordStep, onUpdateLastStep } = {}) {
    let active = false;
    let steps = [];
    let lastTargetRef = null;
    let lastSubmitTimestamp = 0;
    let lastSubmitForm = null;
    let lastLabelClickTime = 0;
    let lastLabelTargetInput = null;
    function emitNewStep(step) {
      steps.push(step);
      if (typeof onRecordStep === "function") {
        onRecordStep(step, steps);
      }
    }
    function emitUpdateLast(step) {
      if (typeof onUpdateLastStep === "function") {
        onUpdateLastStep(step, steps);
      } else if (typeof onRecordStep === "function") {
        onRecordStep(step, steps, { updated: true });
      }
    }
    function makeBaseStep(el, type) {
      const tag = el.tagName.toLowerCase();
      const inputType = (el.getAttribute("type") || "").toLowerCase();
      return {
        id: generateId("step"),
        type,
        label: getElementLabelText(el, doc) || tag,
        tagName: tag,
        inputType,
        selectors: buildSelectors(el, doc),
        timestamp: Date.now()
      };
    }
    function handleInput(event) {
      if (!active || isExtensionUiEvent(event)) return;
      const el = event.target;
      if (!isTextInputElement(el)) return;
      const value = el.isContentEditable ? el.textContent || "" : el.value ?? "";
      const lastStep = steps[steps.length - 1];
      if (lastStep && lastStep.type === "click" && lastTargetRef === el) {
        const updated = {
          ...makeBaseStep(el, "input"),
          id: lastStep.id,
          value
        };
        steps[steps.length - 1] = updated;
        lastTargetRef = el;
        emitUpdateLast(updated);
        return;
      }
      if (lastStep && lastStep.type === "input" && lastTargetRef === el) {
        lastStep.value = value;
        lastStep.timestamp = Date.now();
        emitUpdateLast(lastStep);
        return;
      }
      const step = {
        ...makeBaseStep(el, "input"),
        value
      };
      lastTargetRef = el;
      emitNewStep(step);
    }
    function handleChange(event) {
      if (!active || isExtensionUiEvent(event)) return;
      const el = event.target;
      if (!el || el.nodeType !== 1) return;
      const tag = el.tagName.toLowerCase();
      const inputType = (el.getAttribute("type") || "").toLowerCase();
      if (tag === "select") {
        const selectedOption = el.options && el.selectedIndex >= 0 ? el.options[el.selectedIndex] : null;
        const selectedText = selectedOption ? normalizeText(selectedOption.textContent) : "";
        const step = {
          ...makeBaseStep(el, "change"),
          inputType: "select",
          value: el.value,
          selectedText
        };
        lastTargetRef = el;
        emitNewStep(step);
        return;
      }
      if (tag === "input" && (inputType === "checkbox" || inputType === "radio")) {
        const step = {
          ...makeBaseStep(el, "change"),
          checked: Boolean(el.checked),
          value: el.value
        };
        const now = Date.now();
        const lastStep = steps[steps.length - 1];
        if (lastStep && lastStep.type === "click" && lastLabelTargetInput === el && now - lastLabelClickTime < 150) {
          step.id = lastStep.id;
          steps[steps.length - 1] = step;
          lastTargetRef = el;
          lastLabelTargetInput = null;
          emitUpdateLast(step);
          return;
        }
        lastTargetRef = el;
        emitNewStep(step);
        return;
      }
      if (tag === "input" && ["date", "time", "datetime-local", "month", "week"].includes(inputType)) {
        const lastStep = steps[steps.length - 1];
        if (lastStep && lastStep.type === "input" && lastTargetRef === el) {
          lastStep.value = el.value;
          lastStep.timestamp = Date.now();
          emitUpdateLast(lastStep);
        } else {
          const step = {
            ...makeBaseStep(el, "input"),
            value: el.value
          };
          lastTargetRef = el;
          emitNewStep(step);
        }
      }
    }
    function handleClick(event) {
      if (!active || isExtensionUiEvent(event)) return;
      const rawTarget = event.target;
      if (!rawTarget || rawTarget.nodeType !== 1) return;
      const el = getClickableTarget(rawTarget);
      const tag = el.tagName.toLowerCase();
      const inputType = (el.getAttribute("type") || "").toLowerCase();
      if (tag === "select" || tag === "input" && (inputType === "checkbox" || inputType === "radio")) {
        return;
      }
      if (tag === "label") {
        const forId = el.getAttribute("for");
        const targetInput = forId ? doc.getElementById(forId) : el.querySelector('input[type="checkbox"], input[type="radio"]');
        if (targetInput) {
          lastLabelClickTime = Date.now();
          lastLabelTargetInput = targetInput;
        }
      }
      const step = {
        ...makeBaseStep(el, "click"),
        value: ""
      };
      lastTargetRef = el;
      if (tag === "button" && inputType !== "button" && el.form || tag === "input" && inputType === "submit" && el.form) {
        lastSubmitTimestamp = Date.now();
        lastSubmitForm = el.form;
      }
      emitNewStep(step);
    }
    function handleKeyDown(event) {
      if (!active || isExtensionUiEvent(event)) return;
      if (!IMPORTANT_KEYS.has(event.key)) return;
      const el = event.target;
      if (!el || el.nodeType !== 1) return;
      const step = {
        ...makeBaseStep(el, "keydown"),
        key: event.key,
        value: event.key
      };
      if (event.key === "Enter" && el.form) {
        lastSubmitTimestamp = Date.now();
        lastSubmitForm = el.form;
      }
      lastTargetRef = el;
      emitNewStep(step);
    }
    function handleSubmit(event) {
      if (!active || isExtensionUiEvent(event)) return;
      const form = event.target;
      if (!form || form.tagName?.toLowerCase() !== "form") return;
      const now = Date.now();
      if (lastSubmitForm === form && now - lastSubmitTimestamp < 150) {
        return;
      }
      const step = {
        ...makeBaseStep(form, "submit"),
        label: form.getAttribute("name") || form.id || "G\u1EEDi bi\u1EC3u m\u1EABu (Submit)",
        value: ""
      };
      lastTargetRef = form;
      emitNewStep(step);
    }
    function start(initialSteps = []) {
      if (active) return;
      active = true;
      steps = Array.isArray(initialSteps) ? [...initialSteps] : [];
      lastTargetRef = null;
      doc.addEventListener("input", handleInput, true);
      doc.addEventListener("change", handleChange, true);
      doc.addEventListener("click", handleClick, true);
      doc.addEventListener("keydown", handleKeyDown, true);
      doc.addEventListener("submit", handleSubmit, true);
    }
    function stop() {
      if (!active) return steps;
      active = false;
      doc.removeEventListener("input", handleInput, true);
      doc.removeEventListener("change", handleChange, true);
      doc.removeEventListener("click", handleClick, true);
      doc.removeEventListener("keydown", handleKeyDown, true);
      doc.removeEventListener("submit", handleSubmit, true);
      return steps;
    }
    function isActive() {
      return active;
    }
    function getSteps() {
      return [...steps];
    }
    return {
      start,
      stop,
      isActive,
      getSteps
    };
  }

  // src/content/replayer.js
  function getWindow(el) {
    return el?.ownerDocument?.defaultView || globalThis;
  }
  function setNativeValue(el, value) {
    const win = getWindow(el);
    const tag = (el.tagName || "").toLowerCase();
    let proto = win.HTMLInputElement?.prototype;
    if (tag === "textarea") proto = win.HTMLTextAreaElement?.prototype;
    else if (tag === "select") proto = win.HTMLSelectElement?.prototype;
    const descriptor = proto ? Object.getOwnPropertyDescriptor(proto, "value") : null;
    if (descriptor && typeof descriptor.set === "function") {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }
  }
  function setNativeChecked(el, checked) {
    const win = getWindow(el);
    const proto = win.HTMLInputElement?.prototype;
    const descriptor = proto ? Object.getOwnPropertyDescriptor(proto, "checked") : null;
    if (descriptor && typeof descriptor.set === "function") {
      descriptor.set.call(el, checked);
    } else {
      el.checked = checked;
    }
  }
  function dispatchSimpleEvent(el, type, EventCtorName = "Event", init = { bubbles: true, cancelable: true }) {
    const win = getWindow(el);
    const Ctor = win[EventCtorName] || win.Event || globalThis.Event;
    const ev = new Ctor(type, init);
    return el.dispatchEvent(ev);
  }
  function ensureFocus(el) {
    const doc = el.ownerDocument;
    const wasFocused = doc?.activeElement === el;
    if (typeof el.focus === "function") {
      el.focus();
    }
    if (wasFocused || doc?.activeElement !== el) {
      dispatchSimpleEvent(el, "focus", "FocusEvent", { bubbles: false });
    }
  }
  function ensureBlur(el) {
    const doc = el.ownerDocument;
    const isFocused = doc?.activeElement === el;
    if (typeof el.blur === "function") {
      el.blur();
    }
    if (!isFocused || doc?.activeElement === el) {
      dispatchSimpleEvent(el, "blur", "FocusEvent", { bubbles: false });
    }
  }
  function dispatchInputEvent(el, data) {
    const win = getWindow(el);
    const InputEventCtor = win.InputEvent || globalThis.InputEvent;
    if (InputEventCtor) {
      try {
        const ev = new InputEventCtor("input", {
          bubbles: true,
          cancelable: true,
          inputType: "insertText",
          data: data === void 0 ? "" : String(data)
        });
        el.dispatchEvent(ev);
        return;
      } catch {
      }
    }
    dispatchSimpleEvent(el, "input", "Event", { bubbles: true, cancelable: true });
  }
  function dispatchMouseEvent(el, type) {
    const win = getWindow(el);
    const MouseCtor = win.MouseEvent || win.Event || globalThis.Event;
    const ev = new MouseCtor(type, {
      bubbles: true,
      cancelable: true,
      view: win
    });
    return el.dispatchEvent(ev);
  }
  function dispatchKeyboardEvent(el, type, key) {
    const win = getWindow(el);
    const KeyCtor = win.KeyboardEvent || win.Event || globalThis.Event;
    const code = key === "Enter" ? "Enter" : key === "Tab" ? "Tab" : key === "Escape" ? "Escape" : key;
    const ev = new KeyCtor(type, {
      key,
      code,
      bubbles: true,
      cancelable: true
    });
    return el.dispatchEvent(ev);
  }
  function shouldKeepFocusAfterInput(el, step, options = {}) {
    if (options.skipBlur === true || step?.skipBlur === true || step?.keepFocus === true) {
      return true;
    }
    const role = (el.getAttribute?.("role") || "").toLowerCase();
    const ariaAuto = (el.getAttribute?.("aria-autocomplete") || "").toLowerCase();
    const inputType = (el.getAttribute?.("type") || "").toLowerCase();
    if (role === "combobox" || ariaAuto && ariaAuto !== "none" || el.hasAttribute?.("aria-controls") || el.hasAttribute?.("aria-owns") || el.hasAttribute?.("list") || el.getAttribute?.("aria-expanded") === "true" || inputType === "search") {
      return true;
    }
    const nextStep = options.nextStep;
    if (!nextStep) return false;
    if (nextStep.type === "keydown") return true;
    if (nextStep.type === "click") {
      const nextTag = (nextStep.tagName || nextStep.selectors?.attributes?.tagName || "").toLowerCase();
      const nextRole = (nextStep.selectors?.attributes?.role || "").toLowerCase();
      if (["option", "menuitem", "menuitemradio", "menuitemcheckbox", "tab", "listitem"].includes(nextRole)) {
        return true;
      }
      if (nextTag && !["button", "input"].includes(nextTag)) {
        return true;
      }
    }
    return false;
  }
  function findMatchingSelectOption(selectEl, wantedValue, wantedText = "") {
    const opts = Array.from(selectEl?.options || []);
    const valStr = wantedValue === void 0 || wantedValue === null ? "" : String(wantedValue);
    const normVal = normalizeText(valStr);
    const normText = normalizeText(wantedText);
    const enabled = opts.filter((o) => !isElementDisabled(o));
    const byValue = enabled.find((o) => o.value === valStr);
    if (byValue) return byValue;
    if (normVal) {
      const byValAsText = enabled.find((o) => normalizeText(o.textContent) === normVal);
      if (byValAsText) return byValAsText;
    }
    if (normText) {
      const bySelectedText = enabled.find((o) => normalizeText(o.textContent) === normText);
      if (bySelectedText) return bySelectedText;
    }
    return null;
  }
  function waitForSelectOption(selectEl, wantedValue, wantedText = "", options = {}) {
    const {
      timeoutMs = 8e3,
      pollIntervalMs = 100,
      signal = null
    } = options;
    return new Promise((resolve, reject) => {
      if (signal?.aborted) {
        reject(new Error("Thao t\xE1c \u0111\xE3 b\u1ECB d\u1EEBng b\u1EDFi ng\u01B0\u1EDDi d\xF9ng."));
        return;
      }
      const immediate = findMatchingSelectOption(selectEl, wantedValue, wantedText);
      if (immediate) {
        resolve(immediate);
        return;
      }
      let settled = false;
      let observer = null;
      let intervalId = null;
      let timeoutId = null;
      const cleanup = () => {
        if (observer) {
          observer.disconnect();
          observer = null;
        }
        if (intervalId) {
          clearInterval(intervalId);
          intervalId = null;
        }
        if (timeoutId) {
          clearTimeout(timeoutId);
          timeoutId = null;
        }
        if (signal) {
          signal.removeEventListener("abort", onAbort);
        }
      };
      const onAbort = () => {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error("Thao t\xE1c \u0111\xE3 b\u1ECB d\u1EEBng b\u1EDFi ng\u01B0\u1EDDi d\xF9ng."));
      };
      const check = () => {
        if (settled) return;
        const found = findMatchingSelectOption(selectEl, wantedValue, wantedText);
        if (found) {
          settled = true;
          cleanup();
          resolve(found);
        }
      };
      if (signal) {
        signal.addEventListener("abort", onAbort, { once: true });
      }
      const doc = selectEl?.ownerDocument;
      const ObserverCtor = doc?.defaultView?.MutationObserver || globalThis.MutationObserver;
      if (ObserverCtor && selectEl) {
        observer = new ObserverCtor(check);
        observer.observe(selectEl, {
          childList: true,
          subtree: true,
          characterData: true,
          attributes: true,
          attributeFilter: ["disabled", "value"]
        });
      }
      intervalId = setInterval(check, pollIntervalMs);
      timeoutId = setTimeout(() => {
        if (settled) return;
        settled = true;
        cleanup();
        const wantedLabel = normalizeText(wantedText) || String(wantedValue ?? "");
        reject(new Error(`H\u1EBFt th\u1EDDi gian ch\u1EDD (${timeoutMs}ms) option "${wantedLabel}" ch\u01B0a xu\u1EA5t hi\u1EC7n ho\u1EB7c \u0111ang b\u1ECB kh\xF3a.`));
      }, timeoutMs);
    });
  }
  async function executeStep(step, options = {}) {
    const {
      doc = globalThis.document,
      timeoutMs = 8e3,
      signal = null
    } = options;
    if (!step || !step.selectors) {
      throw new Error("B\u01B0\u1EDBc kh\xF4ng h\u1EE3p l\u1EC7: thi\u1EBFu b\u1ED9 \u0111\u1ECBnh v\u1ECB selector.");
    }
    const startedAt = Date.now();
    const el = await waitForElement(step.selectors, {
      doc,
      timeoutMs,
      signal
    });
    if (typeof el.scrollIntoView === "function") {
      try {
        el.scrollIntoView({ block: "center", behavior: "instant" });
      } catch {
        el.scrollIntoView();
      }
    }
    const tag = (el.tagName || "").toLowerCase();
    const inputType = (el.getAttribute?.("type") || "").toLowerCase();
    if (step.type === "input") {
      ensureFocus(el);
      const strVal = step.value === void 0 || step.value === null ? "" : String(step.value);
      const lastKey = strVal.length > 0 ? strVal[strVal.length - 1] : "Backspace";
      dispatchKeyboardEvent(el, "keydown", lastKey);
      if (el.isContentEditable) {
        el.textContent = strVal;
        dispatchInputEvent(el, strVal);
        dispatchKeyboardEvent(el, "keyup", lastKey);
      } else {
        setNativeValue(el, strVal);
        dispatchInputEvent(el, strVal);
        dispatchKeyboardEvent(el, "keyup", lastKey);
        dispatchSimpleEvent(el, "change", "Event", { bubbles: true, cancelable: true });
      }
      if (!shouldKeepFocusAfterInput(el, step, options)) {
        ensureBlur(el);
      }
      return { ok: true, element: el };
    }
    if (step.type === "change") {
      if (tag === "select") {
        ensureFocus(el);
        const wanted = step.value === void 0 || step.value === null ? "" : String(step.value);
        const elapsed = Date.now() - startedAt;
        const remainingTimeout = Math.max(200, timeoutMs - elapsed);
        const matchedOption = await waitForSelectOption(el, wanted, step.selectedText || "", {
          timeoutMs: remainingTimeout,
          signal
        });
        setNativeValue(el, matchedOption.value);
        matchedOption.selected = true;
        dispatchInputEvent(el, matchedOption.value);
        dispatchSimpleEvent(el, "change", "Event", { bubbles: true, cancelable: true });
        ensureBlur(el);
        return { ok: true, element: el };
      }
      if (tag === "input" && inputType === "checkbox") {
        const desired = typeof step.checked === "boolean" ? step.checked : true;
        if (el.checked !== desired) {
          if (typeof el.click === "function") {
            el.click();
          }
          if (el.checked !== desired) {
            setNativeChecked(el, desired);
            dispatchInputEvent(el, "");
            dispatchSimpleEvent(el, "change", "Event", { bubbles: true, cancelable: true });
          }
        }
        return { ok: true, element: el };
      }
      if (tag === "input" && inputType === "radio") {
        if (!el.checked) {
          if (typeof el.click === "function") {
            el.click();
          }
          if (!el.checked) {
            setNativeChecked(el, true);
            dispatchInputEvent(el, el.value);
            dispatchSimpleEvent(el, "change", "Event", { bubbles: true, cancelable: true });
          }
        }
        return { ok: true, element: el };
      }
      setNativeValue(el, step.value ?? "");
      dispatchInputEvent(el, step.value ?? "");
      dispatchSimpleEvent(el, "change", "Event", { bubbles: true, cancelable: true });
      return { ok: true, element: el };
    }
    if (step.type === "click") {
      dispatchMouseEvent(el, "pointerdown");
      const mousedownNotCancelled = dispatchMouseEvent(el, "mousedown");
      if (el.isConnected && mousedownNotCancelled && typeof el.focus === "function") {
        el.focus();
      }
      if (el.isConnected) {
        dispatchMouseEvent(el, "mouseup");
        if (typeof el.click === "function") {
          el.click();
        } else {
          dispatchMouseEvent(el, "click");
        }
      }
      return { ok: true, element: el };
    }
    if (step.type === "keydown") {
      const key = step.key || step.value || "Enter";
      if (typeof el.focus === "function") el.focus();
      const notCancelled = dispatchKeyboardEvent(el, "keydown", key);
      dispatchKeyboardEvent(el, "keypress", key);
      dispatchKeyboardEvent(el, "keyup", key);
      if (key === "Enter" && notCancelled && el.form && tag === "input") {
        if (typeof el.form.requestSubmit === "function") {
          el.form.requestSubmit();
        } else {
          el.form.dispatchEvent(new (getWindow(el).Event || globalThis.Event)("submit", { bubbles: true, cancelable: true }));
        }
      }
      return { ok: true, element: el };
    }
    if (step.type === "submit") {
      const form = tag === "form" ? el : el.closest?.("form");
      if (!form) {
        throw new Error("Kh\xF4ng t\xECm th\u1EA5y bi\u1EC3u m\u1EABu (form) \u0111\u1EC3 submit.");
      }
      if (typeof form.requestSubmit === "function") {
        form.requestSubmit();
      } else {
        const notCancelled = dispatchSimpleEvent(form, "submit", "Event", { bubbles: true, cancelable: true });
        if (notCancelled && typeof form.submit === "function") {
          form.submit();
        }
      }
      return { ok: true, element: form };
    }
    throw new Error(`Lo\u1EA1i b\u01B0\u1EDBc kh\xF4ng \u0111\u01B0\u1EE3c h\u1ED7 tr\u1EE3: ${step.type}`);
  }

  // src/content/floating-bar.js
  var BAR_STYLES = `
  :host {
    all: initial;
    position: fixed;
    right: 16px;
    bottom: 16px;
    z-index: 2147483647;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  }
  .bar {
    display: flex;
    align-items: center;
    gap: 10px;
    background: #111827;
    color: #f9fafb;
    border: 1px solid #374151;
    border-radius: 9999px;
    padding: 8px 14px;
    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.32);
    font-size: 13px;
    line-height: 1.2;
    user-select: none;
  }
  .bar.hidden {
    display: none;
  }
  .dot {
    width: 10px;
    height: 10px;
    border-radius: 50%;
    flex-shrink: 0;
  }
  .dot.recording {
    background: #ef4444;
    box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.35);
    animation: pulse 1.2s infinite;
  }
  .dot.playing {
    background: #10b981;
    box-shadow: 0 0 0 3px rgba(16, 185, 129, 0.3);
  }
  .dot.paused {
    background: #f59e0b;
  }
  .dot.error {
    background: #ef4444;
  }
  @keyframes pulse {
    0%, 100% { transform: scale(1); opacity: 1; }
    50% { transform: scale(1.25); opacity: 0.7; }
  }
  .label {
    font-weight: 600;
    white-space: nowrap;
  }
  .actions {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  button {
    border: none;
    border-radius: 9999px;
    padding: 5px 10px;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    transition: opacity 0.15s ease;
  }
  button:hover {
    opacity: 0.9;
  }
  .btn-pause {
    background: #f59e0b;
    color: #111827;
  }
  .btn-resume {
    background: #10b981;
    color: #052e16;
  }
  .btn-stop {
    background: #ef4444;
    color: #ffffff;
  }
`;
  function createFloatingBar({ doc = globalThis.document, onPauseToggle, onStop } = {}) {
    let host = null;
    let shadow = null;
    let barEl = null;
    let dotEl = null;
    let labelEl = null;
    let pauseBtn = null;
    let stopBtn = null;
    function ensureMounted() {
      if (host && host.isConnected) return;
      host = doc.getElementById(FLOATING_HOST_ID);
      if (!host) {
        host = doc.createElement("div");
        host.id = FLOATING_HOST_ID;
        host.dataset.autoclickUi = "true";
        (doc.body || doc.documentElement).appendChild(host);
      }
      shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
      shadow.innerHTML = `
      <style>${BAR_STYLES}</style>
      <div class="bar hidden" data-autoclick-ui="true">
        <span class="dot"></span>
        <span class="label">S\u1EB5n s\xE0ng</span>
        <div class="actions">
          <button type="button" class="btn-pause" data-action="pause">T\u1EA1m d\u1EEBng</button>
          <button type="button" class="btn-stop" data-action="stop">D\u1EEBng</button>
        </div>
      </div>
    `;
      barEl = shadow.querySelector(".bar");
      dotEl = shadow.querySelector(".dot");
      labelEl = shadow.querySelector(".label");
      pauseBtn = shadow.querySelector('[data-action="pause"]');
      stopBtn = shadow.querySelector('[data-action="stop"]');
      pauseBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof onPauseToggle === "function") onPauseToggle();
      });
      stopBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (typeof onStop === "function") onStop();
      });
    }
    function update(state) {
      if (!state || state.status === STATES.IDLE) {
        if (barEl) barEl.classList.add("hidden");
        return;
      }
      ensureMounted();
      barEl.classList.remove("hidden");
      dotEl.className = "dot";
      if (state.status === STATES.RECORDING) {
        dotEl.classList.add("recording");
        const count = state.recordedCount ?? 0;
        labelEl.textContent = `\u0110ang ghi: ${count} b\u01B0\u1EDBc`;
        pauseBtn.style.display = "none";
        stopBtn.textContent = "D\u1EEBng ghi";
        return;
      }
      if (state.status === STATES.PLAYING) {
        dotEl.classList.add("playing");
        const loopTotal = state.totalLoops === 0 ? "\u221E" : state.totalLoops;
        const stepTotal = state.totalSteps || 0;
        const stepNum = Math.min((state.currentStepIndex || 0) + 1, Math.max(stepTotal, 1));
        labelEl.textContent = `V\xF2ng ${state.currentLoop}/${loopTotal} \u2022 B\u01B0\u1EDBc ${stepNum}/${stepTotal}`;
        pauseBtn.style.display = "inline-block";
        pauseBtn.className = "btn-pause";
        pauseBtn.textContent = "T\u1EA1m d\u1EEBng";
        stopBtn.textContent = "D\u1EEBng";
        return;
      }
      if (state.status === STATES.PAUSED) {
        dotEl.classList.add("paused");
        const loopTotal = state.totalLoops === 0 ? "\u221E" : state.totalLoops;
        labelEl.textContent = `T\u1EA1m d\u1EEBng \u2022 V\xF2ng ${state.currentLoop}/${loopTotal}`;
        pauseBtn.style.display = "inline-block";
        pauseBtn.className = "btn-resume";
        pauseBtn.textContent = "Ti\u1EBFp t\u1EE5c";
        stopBtn.textContent = "D\u1EEBng";
        return;
      }
      if (state.status === STATES.ERROR) {
        dotEl.classList.add("error");
        labelEl.textContent = `L\u1ED7i: ${state.lastError || "Kh\xF4ng x\xE1c \u0111\u1ECBnh"}`;
        pauseBtn.style.display = "none";
        stopBtn.textContent = "\u0110\xF3ng";
      }
    }
    function destroy() {
      if (host && host.parentNode) {
        host.parentNode.removeChild(host);
      }
      host = null;
      shadow = null;
    }
    return { update, destroy };
  }

  // src/content/content-script.js
  (function initAutoClickContentScript() {
    if (window.__AUTO_CLICK_EXT_LOADED__) return;
    window.__AUTO_CLICK_EXT_LOADED__ = true;
    if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.onMessage) {
      return;
    }
    let currentAbortController = null;
    function safeSendMessage(payload) {
      try {
        const maybePromise = chrome.runtime.sendMessage(payload);
        if (maybePromise && typeof maybePromise.catch === "function") {
          maybePromise.catch(() => {
          });
        }
      } catch {
      }
    }
    const floatingBar = createFloatingBar({
      doc: document,
      onPauseToggle: () => safeSendMessage({ type: MSG.FLOATING_PAUSE_TOGGLE }),
      onStop: () => {
        if (currentAbortController) {
          currentAbortController.abort();
        }
        if (recorder.isActive()) {
          recorder.stop();
          safeSendMessage({ type: MSG.STOP_RECORDING });
        } else {
          safeSendMessage({ type: MSG.FLOATING_STOP });
        }
      }
    });
    const recorder = createRecorder({
      doc: document,
      onRecordStep: (step, allSteps) => {
        floatingBar.update({ status: STATES.RECORDING, recordedCount: allSteps.length });
        safeSendMessage({ type: MSG.RECORDED_STEP, step, updated: false });
      },
      onUpdateLastStep: (step, allSteps) => {
        floatingBar.update({ status: STATES.RECORDING, recordedCount: allSteps.length });
        safeSendMessage({ type: MSG.RECORDED_STEP, step, updated: true });
      }
    });
    chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
      if (!message || !message.type) return false;
      if (message.type === "PING_AUTOCLICK") {
        sendResponse({ ok: true });
        return false;
      }
      if (message.type === MSG.SET_RECORDER_ACTIVE) {
        if (message.active) {
          recorder.start(message.initialSteps || []);
          floatingBar.update({
            status: STATES.RECORDING,
            recordedCount: (message.initialSteps || []).length
          });
        } else {
          recorder.stop();
          floatingBar.update({ status: STATES.IDLE });
        }
        sendResponse({ ok: true });
        return false;
      }
      if (message.type === MSG.SYNC_UI_STATE) {
        const ui = message.uiState || { status: STATES.IDLE };
        if (ui.status !== STATES.RECORDING && recorder.isActive()) {
          recorder.stop();
        }
        if (ui.status === STATES.RECORDING && !recorder.isActive()) {
          recorder.start(ui.initialSteps || []);
        }
        floatingBar.update(ui);
        sendResponse({ ok: true });
        return false;
      }
      if (message.type === MSG.ABORT_STEP) {
        if (currentAbortController) {
          currentAbortController.abort();
          currentAbortController = null;
        }
        sendResponse({ ok: true });
        return false;
      }
      if (message.type === MSG.EXECUTE_STEP) {
        if (currentAbortController) {
          currentAbortController.abort();
        }
        currentAbortController = new AbortController();
        const timeoutMs = message.timeoutMs ?? 8e3;
        if (message.uiState) {
          floatingBar.update(message.uiState);
        }
        executeStep(message.step, {
          doc: document,
          timeoutMs,
          nextStep: message.nextStep || null,
          signal: currentAbortController.signal
        }).then(() => {
          currentAbortController = null;
          sendResponse({ ok: true });
        }).catch((err) => {
          currentAbortController = null;
          sendResponse({
            ok: false,
            error: err?.message || "L\u1ED7i khi th\u1EF1c thi b\u01B0\u1EDBc."
          });
        });
        return true;
      }
      return false;
    });
    safeSendMessage({ type: MSG.CONTENT_READY });
  })();
})();
