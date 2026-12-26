// src/shared/constants.js
var STATES = {
  IDLE: "IDLE",
  RECORDING: "RECORDING",
  PLAYING: "PLAYING",
  PAUSED: "PAUSED",
  ERROR: "ERROR"
};
var DEFAULT_CONFIG = {
  totalLoops: 5,
  stepDelayMs: 300,
  loopDelayMs: 1500,
  elementTimeoutMs: 8e3,
  resumeOnReload: true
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

// src/popup/popup.js
var TYPE_LABELS = {
  input: "\u0110i\u1EC1n",
  change: "Ch\u1ECDn",
  click: "Click",
  keydown: "Ph\xEDm",
  submit: "Submit"
};
var el = {
  statusBadge: document.getElementById("status-badge"),
  btnOpenDemo: document.getElementById("btn-open-demo"),
  btnStartRecord: document.getElementById("btn-start-record"),
  btnStopRecord: document.getElementById("btn-stop-record"),
  flowSelect: document.getElementById("flow-select"),
  btnNewFlow: document.getElementById("btn-new-flow"),
  btnDeleteFlow: document.getElementById("btn-delete-flow"),
  flowNameInput: document.getElementById("flow-name-input"),
  btnSaveFlowName: document.getElementById("btn-save-flow-name"),
  btnExportJson: document.getElementById("btn-export-json"),
  inputImportJson: document.getElementById("input-import-json"),
  stepsCount: document.getElementById("steps-count"),
  stepsList: document.getElementById("steps-list"),
  cfgTotalLoops: document.getElementById("cfg-total-loops"),
  cfgInfinite: document.getElementById("cfg-infinite"),
  cfgStepDelay: document.getElementById("cfg-step-delay"),
  cfgLoopDelay: document.getElementById("cfg-loop-delay"),
  cfgTimeout: document.getElementById("cfg-timeout"),
  cfgResumeReload: document.getElementById("cfg-resume-reload"),
  btnStartLoop: document.getElementById("btn-start-loop"),
  btnPauseLoop: document.getElementById("btn-pause-loop"),
  btnResumeLoop: document.getElementById("btn-resume-loop"),
  btnStopLoop: document.getElementById("btn-stop-loop"),
  loopProgressText: document.getElementById("loop-progress-text"),
  progressBarFill: document.getElementById("progress-bar-fill"),
  logsList: document.getElementById("logs-list"),
  btnClearLogs: document.getElementById("btn-clear-logs")
};
var state = {
  runtime: { status: STATES.IDLE, logs: [] },
  flows: [],
  activeFlowId: null,
  config: { ...DEFAULT_CONFIG }
};
function sendMsg(payload) {
  return chrome.runtime.sendMessage(payload);
}
function getActiveFlow() {
  return state.flows.find((f) => f.id === state.activeFlowId) || state.flows[0] || null;
}
function renderStatus() {
  const status = state.runtime?.status || STATES.IDLE;
  el.statusBadge.className = "badge";
  if (status === STATES.RECORDING) {
    el.statusBadge.classList.add("badge-recording");
    el.statusBadge.textContent = "\u0110ang ghi";
  } else if (status === STATES.PLAYING) {
    el.statusBadge.classList.add("badge-playing");
    el.statusBadge.textContent = "\u0110ang ch\u1EA1y";
  } else if (status === STATES.PAUSED) {
    el.statusBadge.classList.add("badge-paused");
    el.statusBadge.textContent = "T\u1EA1m d\u1EEBng";
  } else if (status === STATES.ERROR) {
    el.statusBadge.classList.add("badge-error");
    el.statusBadge.textContent = "L\u1ED7i";
  } else {
    el.statusBadge.classList.add("badge-idle");
    el.statusBadge.textContent = "S\u1EB5n s\xE0ng";
  }
  const isRec = status === STATES.RECORDING;
  const isPlaying = status === STATES.PLAYING;
  const isPaused = status === STATES.PAUSED;
  el.btnStartRecord.classList.toggle("hidden", isRec);
  el.btnStopRecord.classList.toggle("hidden", !isRec);
  el.btnStartRecord.disabled = isPlaying || isPaused;
  el.btnStartLoop.classList.toggle("hidden", isPlaying || isPaused);
  el.btnPauseLoop.classList.toggle("hidden", !isPlaying);
  el.btnResumeLoop.classList.toggle("hidden", !isPaused);
  el.btnStartLoop.disabled = isRec;
  el.btnStopLoop.disabled = !isPlaying && !isPaused && !isRec && status !== STATES.ERROR;
  if (isPlaying || isPaused) {
    const rt = state.runtime;
    const totalL = rt.totalLoops === 0 ? "\u221E" : rt.totalLoops;
    const totalS = rt.flowSnapshot?.steps?.length || 0;
    const stepNum = Math.min((rt.currentStepIndex || 0) + 1, Math.max(totalS, 1));
    el.loopProgressText.textContent = `V\xF2ng ${rt.currentLoop}/${totalL} \u2022 B\u01B0\u1EDBc ${stepNum}/${totalS}`;
    const pct = totalS > 0 ? Math.round(stepNum / totalS * 100) : 0;
    el.progressBarFill.style.width = `${pct}%`;
  } else {
    el.loopProgressText.textContent = status === STATES.ERROR ? state.runtime?.lastError || "C\xF3 l\u1ED7i" : "Ch\u1EDD ch\u1EA1y";
    el.progressBarFill.style.width = "0%";
  }
}
function renderFlows() {
  el.flowSelect.innerHTML = "";
  if (state.flows.length === 0) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "-- Ch\u01B0a c\xF3 k\u1ECBch b\u1EA3n --";
    el.flowSelect.appendChild(opt);
    el.flowNameInput.value = "";
    el.btnDeleteFlow.disabled = true;
    el.btnExportJson.disabled = true;
  } else {
    state.flows.forEach((flow) => {
      const opt = document.createElement("option");
      opt.value = flow.id;
      opt.textContent = `${flow.name} (${flow.steps?.length || 0} b\u01B0\u1EDBc)`;
      if (flow.id === state.activeFlowId) opt.selected = true;
      el.flowSelect.appendChild(opt);
    });
    const active = getActiveFlow();
    el.flowNameInput.value = active?.name || "";
    el.btnDeleteFlow.disabled = false;
    el.btnExportJson.disabled = false;
  }
  renderSteps();
}
function renderSteps() {
  const active = getActiveFlow();
  const steps = active?.steps || [];
  el.stepsCount.textContent = String(steps.length);
  el.stepsList.innerHTML = "";
  if (steps.length === 0) {
    el.stepsList.innerHTML = '<div class="empty-state">Ch\u01B0a c\xF3 b\u01B0\u1EDBc n\xE0o. B\u1EA5m <strong>B\u1EAFt \u0111\u1EA7u Ghi</strong> r\u1ED3i thao t\xE1c tr\xEAn trang web.</div>';
    return;
  }
  const isRunning = state.runtime?.status === STATES.PLAYING || state.runtime?.status === STATES.PAUSED;
  const activeIdx = isRunning ? state.runtime?.currentStepIndex : -1;
  steps.forEach((step, idx) => {
    const item = document.createElement("div");
    item.className = `step-item${idx === activeIdx ? " active-step" : ""}`;
    const top = document.createElement("div");
    top.className = "step-top";
    const title = document.createElement("div");
    title.className = "step-title";
    const idxSpan = document.createElement("span");
    idxSpan.className = "step-idx";
    idxSpan.textContent = `#${idx + 1}`;
    const typeSpan = document.createElement("span");
    typeSpan.className = "step-type";
    typeSpan.textContent = TYPE_LABELS[step.type] || step.type;
    const labelSpan = document.createElement("span");
    labelSpan.className = "step-label";
    labelSpan.title = step.selectors?.primary || step.label || "";
    labelSpan.textContent = step.label || step.selectors?.primary || "Ph\u1EA7n t\u1EED";
    title.append(idxSpan, typeSpan, labelSpan);
    const actions = document.createElement("div");
    actions.className = "step-actions";
    const upBtn = document.createElement("button");
    upBtn.className = "icon-btn";
    upBtn.type = "button";
    upBtn.textContent = "\u2191";
    upBtn.disabled = idx === 0;
    upBtn.title = "Di chuy\u1EC3n l\xEAn";
    upBtn.addEventListener("click", () => moveStep(idx, -1));
    const downBtn = document.createElement("button");
    downBtn.className = "icon-btn";
    downBtn.type = "button";
    downBtn.textContent = "\u2193";
    downBtn.disabled = idx === steps.length - 1;
    downBtn.title = "Di chuy\u1EC3n xu\u1ED1ng";
    downBtn.addEventListener("click", () => moveStep(idx, 1));
    const delBtn = document.createElement("button");
    delBtn.className = "icon-btn del";
    delBtn.type = "button";
    delBtn.textContent = "\u2715";
    delBtn.title = "X\xF3a b\u01B0\u1EDBc";
    delBtn.addEventListener("click", () => deleteStep(idx));
    actions.append(upBtn, downBtn, delBtn);
    top.append(title, actions);
    item.appendChild(top);
    const editRow = document.createElement("div");
    editRow.className = "step-edit-row";
    if (step.type === "change" && (step.inputType === "checkbox" || step.inputType === "radio")) {
      const chkLabel = document.createElement("label");
      chkLabel.className = "check-inline step-val-input";
      const chk = document.createElement("input");
      chk.type = "checkbox";
      chk.checked = Boolean(step.checked);
      chk.addEventListener("change", () => updateStepField(idx, { checked: chk.checked }));
      const txt = document.createElement("span");
      txt.textContent = step.inputType === "radio" ? `Ch\u1ECDn (${step.value || "radio"})` : "\u0110\xE1nh d\u1EA5u (Checked)";
      chkLabel.append(chk, txt);
      editRow.appendChild(chkLabel);
    } else if (step.type === "input" || step.type === "change" || step.type === "keydown") {
      const valInput = document.createElement("input");
      valInput.type = "text";
      valInput.className = "step-val-input";
      valInput.value = step.value ?? "";
      valInput.placeholder = "Gi\xE1 tr\u1ECB...";
      valInput.addEventListener("change", () => updateStepField(idx, { value: valInput.value, selectedText: "" }));
      editRow.appendChild(valInput);
    } else {
      const infoSpan = document.createElement("span");
      infoSpan.className = "hint step-val-input";
      infoSpan.textContent = step.selectors?.primary || "";
      editRow.appendChild(infoSpan);
    }
    const delayWrap = document.createElement("label");
    delayWrap.className = "step-delay-wrap";
    const delayInput = document.createElement("input");
    delayInput.type = "number";
    delayInput.min = "0";
    delayInput.step = "50";
    delayInput.className = "step-delay-input";
    delayInput.placeholder = String(state.config?.stepDelayMs ?? 300);
    delayInput.value = step.delayAfterMs !== void 0 && step.delayAfterMs !== null ? String(step.delayAfterMs) : "";
    delayInput.title = "Delay ri\xEAng sau b\u01B0\u1EDBc n\xE0y (ms)";
    delayInput.addEventListener("change", () => {
      const raw = delayInput.value.trim();
      updateStepField(idx, { delayAfterMs: raw === "" ? void 0 : Math.max(0, Number(raw) || 0) });
    });
    const msSpan = document.createElement("span");
    msSpan.textContent = "ms";
    delayWrap.append(delayInput, msSpan);
    editRow.appendChild(delayWrap);
    item.appendChild(editRow);
    el.stepsList.appendChild(item);
  });
}
function renderConfig() {
  const cfg = state.config || DEFAULT_CONFIG;
  const isInfinite = Number(cfg.totalLoops) === 0;
  el.cfgInfinite.checked = isInfinite;
  el.cfgTotalLoops.disabled = isInfinite;
  if (!isInfinite) {
    el.cfgTotalLoops.value = String(cfg.totalLoops || 5);
  }
  el.cfgStepDelay.value = String(cfg.stepDelayMs ?? 300);
  el.cfgLoopDelay.value = String(cfg.loopDelayMs ?? 1500);
  el.cfgTimeout.value = String(cfg.elementTimeoutMs ?? 8e3);
  el.cfgResumeReload.checked = Boolean(cfg.resumeOnReload);
}
function renderLogs() {
  const logs = state.runtime?.logs || [];
  el.logsList.innerHTML = "";
  if (logs.length === 0) {
    el.logsList.innerHTML = '<div class="log-item log-info">S\u1EB5n s\xE0ng ghi v\xE0 ph\xE1t l\u1EA1i thao t\xE1c.</div>';
    return;
  }
  logs.slice(-30).forEach((entry) => {
    const div = document.createElement("div");
    div.className = `log-item log-${entry.level || "info"}`;
    div.textContent = `[${entry.time}] ${entry.message}`;
    el.logsList.appendChild(div);
  });
  el.logsList.scrollTop = el.logsList.scrollHeight;
}
function renderAll() {
  renderStatus();
  renderFlows();
  renderConfig();
  renderLogs();
}
async function saveCurrentFlow(updatedFlow) {
  const res = await sendMsg({ type: MSG.SAVE_FLOW, flow: updatedFlow });
  if (res?.ok) {
    state.flows = res.flows;
    state.activeFlowId = res.flow.id;
    renderFlows();
  }
}
async function updateStepField(idx, patch) {
  const active = getActiveFlow();
  if (!active) return;
  const steps = [...active.steps];
  steps[idx] = { ...steps[idx], ...patch };
  await saveCurrentFlow({ ...active, steps });
}
async function deleteStep(idx) {
  const active = getActiveFlow();
  if (!active) return;
  const steps = active.steps.filter((_, i) => i !== idx);
  await saveCurrentFlow({ ...active, steps });
}
async function moveStep(idx, delta) {
  const active = getActiveFlow();
  if (!active) return;
  const target = idx + delta;
  if (target < 0 || target >= active.steps.length) return;
  const steps = [...active.steps];
  const [moved] = steps.splice(idx, 1);
  steps.splice(target, 0, moved);
  await saveCurrentFlow({ ...active, steps });
}
function readConfigFromInputs() {
  const infinite = el.cfgInfinite.checked;
  return {
    totalLoops: infinite ? 0 : Math.max(1, Number(el.cfgTotalLoops.value) || 1),
    stepDelayMs: Math.max(0, Number(el.cfgStepDelay.value) || 0),
    loopDelayMs: Math.max(0, Number(el.cfgLoopDelay.value) || 0),
    elementTimeoutMs: Math.max(500, Number(el.cfgTimeout.value) || 8e3),
    resumeOnReload: el.cfgResumeReload.checked
  };
}
async function persistConfig() {
  const next = readConfigFromInputs();
  state.config = next;
  await sendMsg({ type: MSG.UPDATE_CONFIG, config: next });
}
async function refreshState() {
  const res = await sendMsg({ type: MSG.GET_STATE });
  if (res?.ok && res.state) {
    state = res.state;
    if (!state.activeFlowId && state.flows.length > 0) {
      state.activeFlowId = state.flows[0].id;
    }
    renderAll();
  }
}
el.btnOpenDemo.addEventListener("click", () => {
  const url = chrome.runtime.getURL("demo/test-forms.html");
  chrome.tabs.create({ url });
});
el.btnStartRecord.addEventListener("click", async () => {
  const active = getActiveFlow();
  const res = await sendMsg({
    type: MSG.START_RECORDING,
    flowId: active?.id || null
  });
  if (res?.ok) {
    await refreshState();
  }
});
el.btnStopRecord.addEventListener("click", async () => {
  await sendMsg({ type: MSG.STOP_RECORDING });
  await refreshState();
});
el.flowSelect.addEventListener("change", async () => {
  state.activeFlowId = el.flowSelect.value || null;
  await sendMsg({ type: MSG.SELECT_FLOW, flowId: state.activeFlowId });
  renderFlows();
});
el.btnNewFlow.addEventListener("click", async () => {
  const count = state.flows.length + 1;
  await saveCurrentFlow({ name: `K\u1ECBch b\u1EA3n #${count}`, steps: [] });
});
el.btnSaveFlowName.addEventListener("click", async () => {
  const active = getActiveFlow();
  if (!active) return;
  const name = el.flowNameInput.value.trim() || active.name;
  await saveCurrentFlow({ ...active, name });
});
el.btnDeleteFlow.addEventListener("click", async () => {
  const active = getActiveFlow();
  if (!active) return;
  const res = await sendMsg({ type: MSG.DELETE_FLOW, flowId: active.id });
  if (res?.ok) {
    state.flows = res.flows;
    state.activeFlowId = res.activeFlowId;
    renderFlows();
  }
});
el.btnExportJson.addEventListener("click", () => {
  const active = getActiveFlow();
  const payload = active ? { version: 1, exportedAt: (/* @__PURE__ */ new Date()).toISOString(), flows: [active] } : { version: 1, flows: state.flows };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(active?.name || "autoclick-flows").replace(/[^\w.-]+/g, "_")}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1e3);
});
el.inputImportJson.addEventListener("change", async () => {
  const file = el.inputImportJson.files?.[0];
  if (!file) return;
  try {
    const text = await file.text();
    const res = await sendMsg({ type: MSG.IMPORT_FLOWS, payload: text });
    if (res?.ok) {
      state.flows = res.flows;
      state.activeFlowId = res.activeFlowId;
      renderFlows();
    } else {
      alert(res?.error || "Kh\xF4ng th\u1EC3 nh\u1EADp file JSON.");
    }
  } catch (err) {
    alert(`L\u1ED7i \u0111\u1ECDc JSON: ${err.message}`);
  } finally {
    el.inputImportJson.value = "";
  }
});
[el.cfgTotalLoops, el.cfgStepDelay, el.cfgLoopDelay, el.cfgTimeout, el.cfgResumeReload].forEach((input) => {
  input.addEventListener("change", persistConfig);
});
el.cfgInfinite.addEventListener("change", () => {
  el.cfgTotalLoops.disabled = el.cfgInfinite.checked;
  persistConfig();
});
el.btnStartLoop.addEventListener("click", async () => {
  const active = getActiveFlow();
  if (!active || !active.steps || active.steps.length === 0) {
    alert("Vui l\xF2ng ghi ho\u1EB7c nh\u1EADp m\u1ED9t k\u1ECBch b\u1EA3n c\xF3 \xEDt nh\u1EA5t 1 b\u01B0\u1EDBc.");
    return;
  }
  const config = readConfigFromInputs();
  const res = await sendMsg({
    type: MSG.START_LOOP,
    flowId: active.id,
    config
  });
  if (!res?.ok) {
    alert(res?.error || "Kh\xF4ng th\u1EC3 b\u1EAFt \u0111\u1EA7u Auto Loop.");
  }
  await refreshState();
});
el.btnPauseLoop.addEventListener("click", async () => {
  await sendMsg({ type: MSG.PAUSE_LOOP });
  await refreshState();
});
el.btnResumeLoop.addEventListener("click", async () => {
  await sendMsg({ type: MSG.RESUME_LOOP });
  await refreshState();
});
el.btnStopLoop.addEventListener("click", async () => {
  await sendMsg({ type: MSG.STOP_LOOP });
  await refreshState();
});
el.btnClearLogs.addEventListener("click", async () => {
  await sendMsg({ type: MSG.CLEAR_LOGS });
  await refreshState();
});
chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === MSG.STATE_UPDATED && message.state) {
    state = {
      ...state,
      ...message.state
    };
    renderAll();
  }
});
refreshState();
