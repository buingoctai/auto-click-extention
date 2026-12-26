(() => {
  // src/shared/constants.js
  var STATES = {
    IDLE: "IDLE",
    RECORDING: "RECORDING",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    ERROR: "ERROR"
  };
  var STORAGE_KEYS = {
    FLOWS: "autoclick_flows",
    ACTIVE_FLOW_ID: "autoclick_active_flow_id",
    RUNTIME: "autoclick_runtime",
    CONFIG: "autoclick_config"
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
  function createInitialRuntime(config = DEFAULT_CONFIG) {
    return {
      status: STATES.IDLE,
      tabId: null,
      flowId: null,
      flowSnapshot: null,
      currentLoop: 0,
      totalLoops: config.totalLoops,
      currentStepIndex: 0,
      pendingStepIndex: null,
      config: { ...DEFAULT_CONFIG, ...config },
      lastError: null,
      logs: []
    };
  }
  function generateId(prefix = "id") {
    const rand = Math.random().toString(36).slice(2, 8);
    return `${prefix}_${Date.now().toString(36)}_${rand}`;
  }

  // src/shared/storage.js
  function createStorageAdapter(chromeStorageLocal) {
    async function get(key, fallback) {
      const res = await chromeStorageLocal.get([key]);
      return res && res[key] !== void 0 ? res[key] : fallback;
    }
    async function set(key, value) {
      await chromeStorageLocal.set({ [key]: value });
    }
    async function getFlows() {
      const flows = await get(STORAGE_KEYS.FLOWS, []);
      return Array.isArray(flows) ? flows : [];
    }
    async function saveFlows(flows) {
      await set(STORAGE_KEYS.FLOWS, flows);
    }
    async function getActiveFlowId() {
      return await get(STORAGE_KEYS.ACTIVE_FLOW_ID, null);
    }
    async function setActiveFlowId(flowId) {
      await set(STORAGE_KEYS.ACTIVE_FLOW_ID, flowId || null);
    }
    async function getConfig() {
      const cfg = await get(STORAGE_KEYS.CONFIG, {});
      return { ...DEFAULT_CONFIG, ...cfg || {} };
    }
    async function saveConfig(partial) {
      const current = await getConfig();
      const next = {
        ...current,
        ...partial,
        totalLoops: Math.max(0, Number(partial?.totalLoops ?? current.totalLoops) || 0),
        stepDelayMs: Math.max(0, Number(partial?.stepDelayMs ?? current.stepDelayMs) || 0),
        loopDelayMs: Math.max(0, Number(partial?.loopDelayMs ?? current.loopDelayMs) || 0),
        elementTimeoutMs: Math.max(500, Number(partial?.elementTimeoutMs ?? current.elementTimeoutMs) || 8e3),
        resumeOnReload: typeof partial?.resumeOnReload === "boolean" ? partial.resumeOnReload : current.resumeOnReload
      };
      await set(STORAGE_KEYS.CONFIG, next);
      return next;
    }
    async function getRuntime() {
      const cfg = await getConfig();
      const rt = await get(STORAGE_KEYS.RUNTIME, null);
      if (!rt) return createInitialRuntime(cfg);
      return {
        ...createInitialRuntime(cfg),
        ...rt,
        config: { ...DEFAULT_CONFIG, ...cfg, ...rt.config || {} },
        logs: Array.isArray(rt.logs) ? rt.logs : []
      };
    }
    async function saveRuntime(runtime) {
      await set(STORAGE_KEYS.RUNTIME, runtime);
    }
    async function upsertFlow(flow) {
      const flows = await getFlows();
      const now = Date.now();
      const normalized = {
        id: flow.id || generateId("flow"),
        name: (flow.name || "K\u1ECBch b\u1EA3n m\u1EDBi").trim(),
        createdAt: flow.createdAt || now,
        updatedAt: now,
        steps: Array.isArray(flow.steps) ? flow.steps : []
      };
      const idx = flows.findIndex((f) => f.id === normalized.id);
      if (idx >= 0) {
        flows[idx] = normalized;
      } else {
        flows.unshift(normalized);
      }
      await saveFlows(flows);
      await setActiveFlowId(normalized.id);
      return normalized;
    }
    async function deleteFlow(flowId) {
      const flows = await getFlows();
      const next = flows.filter((f) => f.id !== flowId);
      await saveFlows(next);
      const activeId = await getActiveFlowId();
      if (activeId === flowId) {
        await setActiveFlowId(next[0]?.id || null);
      }
      return next;
    }
    function validateImportedPayload(raw) {
      let parsed = raw;
      if (typeof raw === "string") {
        parsed = JSON.parse(raw);
      }
      const items = Array.isArray(parsed) ? parsed : parsed && Array.isArray(parsed.flows) ? parsed.flows : parsed && Array.isArray(parsed.steps) ? [parsed] : null;
      if (!items || items.length === 0) {
        throw new Error("D\u1EEF li\u1EC7u JSON kh\xF4ng h\u1EE3p l\u1EC7: c\u1EA7n ch\u1EE9a danh s\xE1ch k\u1ECBch b\u1EA3n ho\u1EB7c tr\u01B0\u1EDDng steps.");
      }
      const now = Date.now();
      return items.map((item, idx) => {
        if (!item || !Array.isArray(item.steps)) {
          throw new Error(`K\u1ECBch b\u1EA3n th\u1EE9 ${idx + 1} thi\u1EBFu danh s\xE1ch steps h\u1EE3p l\u1EC7.`);
        }
        return {
          id: generateId("flow"),
          name: typeof item.name === "string" && item.name.trim() ? item.name.trim() : `K\u1ECBch b\u1EA3n nh\u1EADp #${idx + 1}`,
          createdAt: Number(item.createdAt) || now,
          updatedAt: now,
          steps: item.steps.map((step) => ({
            id: step.id || generateId("step"),
            type: step.type || "click",
            label: step.label || step.tagName || "Ph\u1EA7n t\u1EED",
            tagName: step.tagName || "",
            inputType: step.inputType || "",
            value: step.value ?? "",
            checked: typeof step.checked === "boolean" ? step.checked : void 0,
            key: step.key || void 0,
            delayAfterMs: step.delayAfterMs !== void 0 ? Number(step.delayAfterMs) : void 0,
            selectors: step.selectors || { primary: "", fallbacks: [], attributes: {} },
            timestamp: Number(step.timestamp) || now
          }))
        };
      });
    }
    async function importFlows(raw) {
      const imported = validateImportedPayload(raw);
      const existing = await getFlows();
      const merged = [...imported, ...existing];
      await saveFlows(merged);
      await setActiveFlowId(imported[0].id);
      return { imported, flows: merged, activeFlowId: imported[0].id };
    }
    function exportFlowsPayload(flows) {
      return JSON.stringify(
        {
          version: 1,
          exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
          flows
        },
        null,
        2
      );
    }
    return {
      getFlows,
      saveFlows,
      getActiveFlowId,
      setActiveFlowId,
      getConfig,
      saveConfig,
      getRuntime,
      saveRuntime,
      upsertFlow,
      deleteFlow,
      importFlows,
      validateImportedPayload,
      exportFlowsPayload
    };
  }

  // src/background/loop-engine.js
  function formatTime(ts = Date.now()) {
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }
  function createLoopEngine({
    storage: storage2,
    sendToTab: sendToTab2,
    ensureContentScript: ensureContentScript2,
    setBadge: setBadge2,
    broadcastState: broadcastState2,
    scheduleTimer = (fn, ms) => setTimeout(fn, ms),
    cancelTimer = (id) => clearTimeout(id)
  }) {
    let activeTimerId = null;
    let runGeneration = 0;
    function clearPendingTimer() {
      if (activeTimerId !== null) {
        cancelTimer(activeTimerId);
        activeTimerId = null;
      }
    }
    function appendLog(runtime, level, message) {
      const logs = Array.isArray(runtime.logs) ? [...runtime.logs] : [];
      logs.push({
        id: generateId("log"),
        time: formatTime(),
        level,
        message
      });
      runtime.logs = logs.slice(-80);
    }
    function buildUiState(runtime, activeFlow) {
      const stepsCount = runtime.status === STATES.RECORDING ? activeFlow?.steps?.length ?? 0 : runtime.flowSnapshot?.steps?.length ?? 0;
      return {
        status: runtime.status,
        recordedCount: stepsCount,
        currentLoop: runtime.currentLoop,
        totalLoops: runtime.totalLoops,
        currentStepIndex: runtime.currentStepIndex,
        totalSteps: stepsCount,
        lastError: runtime.lastError,
        initialSteps: runtime.status === STATES.RECORDING ? activeFlow?.steps || [] : []
      };
    }
    async function updateBadgeForRuntime(runtime) {
      if (!setBadge2) return;
      if (runtime.status === STATES.RECORDING) {
        await setBadge2("REC", "#ef4444");
      } else if (runtime.status === STATES.PLAYING) {
        const total = runtime.totalLoops === 0 ? "\u221E" : runtime.totalLoops;
        await setBadge2(`${runtime.currentLoop}/${total}`, "#10b981");
      } else if (runtime.status === STATES.PAUSED) {
        await setBadge2("PAUSE", "#f59e0b");
      } else if (runtime.status === STATES.ERROR) {
        await setBadge2("ERR", "#ef4444");
      } else {
        await setBadge2("", "#6b7280");
      }
    }
    async function syncTabAndPopup(runtime) {
      await updateBadgeForRuntime(runtime);
      const flows = await storage2.getFlows();
      const activeFlowId = await storage2.getActiveFlowId();
      const activeFlow = flows.find((f) => f.id === activeFlowId) || flows[0] || null;
      const uiState = buildUiState(runtime, activeFlow);
      if (runtime.tabId) {
        try {
          await sendToTab2(runtime.tabId, { type: "SYNC_UI_STATE", uiState });
        } catch {
        }
      }
      if (broadcastState2) {
        try {
          await broadcastState2({
            runtime,
            flows,
            activeFlowId: activeFlow?.id || null
          });
        } catch {
        }
      }
    }
    function advanceCursor(runtime) {
      const steps = runtime.flowSnapshot?.steps || [];
      const nextStepIdx = runtime.currentStepIndex + 1;
      if (nextStepIdx < steps.length) {
        runtime.currentStepIndex = nextStepIdx;
        return { finished: false, wrappedLoop: false };
      }
      const infinite = runtime.totalLoops === 0;
      if (infinite || runtime.currentLoop < runtime.totalLoops) {
        runtime.currentLoop += 1;
        runtime.currentStepIndex = 0;
        return { finished: false, wrappedLoop: true };
      }
      return { finished: true, wrappedLoop: false };
    }
    function scheduleNextExecution(delayMs, generation) {
      clearPendingTimer();
      activeTimerId = scheduleTimer(() => {
        activeTimerId = null;
        executeCurrentStep(generation);
      }, Math.max(0, delayMs));
    }
    async function finishLoop(runtime, message) {
      clearPendingTimer();
      runtime.status = STATES.IDLE;
      runtime.pendingStepIndex = null;
      runtime.lastError = null;
      appendLog(runtime, "success", message);
      await storage2.saveRuntime(runtime);
      await syncTabAndPopup(runtime);
    }
    async function failLoop(runtime, errorMessage) {
      clearPendingTimer();
      runtime.status = STATES.ERROR;
      runtime.pendingStepIndex = null;
      runtime.lastError = errorMessage;
      appendLog(runtime, "error", errorMessage);
      await storage2.saveRuntime(runtime);
      await syncTabAndPopup(runtime);
    }
    async function executeCurrentStep(generation) {
      if (generation !== runGeneration) return;
      const runtime = await storage2.getRuntime();
      if (runtime.status !== STATES.PLAYING) return;
      const steps = runtime.flowSnapshot?.steps || [];
      if (steps.length === 0) {
        await finishLoop(runtime, "K\u1ECBch b\u1EA3n kh\xF4ng c\xF3 b\u01B0\u1EDBc n\xE0o \u0111\u1EC3 ch\u1EA1y.");
        return;
      }
      const step = steps[runtime.currentStepIndex];
      if (!step) {
        await finishLoop(runtime, "\u0110\xE3 ho\xE0n th\xE0nh t\u1EA5t c\u1EA3 c\xE1c b\u01B0\u1EDBc.");
        return;
      }
      runtime.pendingStepIndex = runtime.currentStepIndex;
      await storage2.saveRuntime(runtime);
      await syncTabAndPopup(runtime);
      try {
        if (ensureContentScript2) {
          await ensureContentScript2(runtime.tabId);
        }
        const nextStep = steps[runtime.currentStepIndex + 1] || null;
        const uiState = buildUiState(runtime, null);
        const res = await sendToTab2(runtime.tabId, {
          type: "EXECUTE_STEP",
          step,
          nextStep,
          timeoutMs: runtime.config?.elementTimeoutMs ?? DEFAULT_CONFIG.elementTimeoutMs,
          uiState
        });
        const latest = await storage2.getRuntime();
        if (generation !== runGeneration || latest.status !== STATES.PLAYING) {
          return;
        }
        if (res && res.ok === false) {
          await failLoop(latest, res.error || "Th\u1EF1c thi b\u01B0\u1EDBc th\u1EA5t b\u1EA1i.");
          return;
        }
        latest.pendingStepIndex = null;
        const stepDelay = step.delayAfterMs !== void 0 && step.delayAfterMs !== null ? Number(step.delayAfterMs) : Number(latest.config?.stepDelayMs ?? DEFAULT_CONFIG.stepDelayMs);
        const { finished, wrappedLoop } = advanceCursor(latest);
        if (finished) {
          const totalLabel = latest.totalLoops === 0 ? "\u221E" : latest.totalLoops;
          await finishLoop(latest, `Ho\xE0n th\xE0nh Auto Loop (${totalLabel} v\xF2ng).`);
          return;
        }
        if (wrappedLoop) {
          const totalLabel = latest.totalLoops === 0 ? "\u221E" : latest.totalLoops;
          appendLog(latest, "info", `B\u1EAFt \u0111\u1EA7u v\xF2ng ${latest.currentLoop}/${totalLabel}.`);
        }
        await storage2.saveRuntime(latest);
        await syncTabAndPopup(latest);
        const waitMs = wrappedLoop ? Number(latest.config?.loopDelayMs ?? DEFAULT_CONFIG.loopDelayMs) : stepDelay;
        scheduleNextExecution(waitMs, generation);
      } catch (err) {
        const latest = await storage2.getRuntime();
        if (generation !== runGeneration || latest.status !== STATES.PLAYING) {
          return;
        }
        const msg = String(err?.message || "");
        const isNavigationDisconnect = msg.includes("Receiving end does not exist") || msg.includes("message port closed") || msg.includes("Could not establish connection") || msg.includes("Frame was removed") || msg.includes("navigation");
        if (isNavigationDisconnect) {
          if (latest.config?.resumeOnReload) {
            appendLog(latest, "info", "Trang \u0111ang reload/chuy\u1EC3n h\u01B0\u1EDBng \u2014 ch\u1EDD t\u1EA3i xong \u0111\u1EC3 ch\u1EA1y ti\u1EBFp...");
            await storage2.saveRuntime(latest);
            await syncTabAndPopup(latest);
            return;
          }
          await finishLoop(latest, "\u0110\xE3 d\u1EEBng Auto Loop do trang reload (t\xF9y ch\u1ECDn ti\u1EBFp t\u1EE5c \u0111ang t\u1EAFt).");
          return;
        }
        await failLoop(latest, msg || "Kh\xF4ng th\u1EC3 k\u1EBFt n\u1ED1i t\u1EDBi tab \u0111ang ch\u1EA1y.");
      }
    }
    async function startRecording(tabId, flowId = null) {
      clearPendingTimer();
      runGeneration += 1;
      const flows = await storage2.getFlows();
      let flow = flowId ? flows.find((f) => f.id === flowId) : null;
      if (!flow) {
        flow = await storage2.upsertFlow({
          name: `K\u1ECBch b\u1EA3n ${(/* @__PURE__ */ new Date()).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}`,
          steps: []
        });
      } else {
        await storage2.setActiveFlowId(flow.id);
      }
      const runtime = await storage2.getRuntime();
      runtime.status = STATES.RECORDING;
      runtime.tabId = tabId;
      runtime.flowId = flow.id;
      runtime.flowSnapshot = null;
      runtime.pendingStepIndex = null;
      runtime.lastError = null;
      appendLog(runtime, "info", `B\u1EAFt \u0111\u1EA7u ghi thao t\xE1c v\xE0o "${flow.name}".`);
      await storage2.saveRuntime(runtime);
      if (ensureContentScript2) {
        await ensureContentScript2(tabId);
      }
      await sendToTab2(tabId, {
        type: "SET_RECORDER_ACTIVE",
        active: true,
        initialSteps: flow.steps
      });
      await syncTabAndPopup(runtime);
      return { runtime, flow };
    }
    async function stopRecording() {
      const runtime = await storage2.getRuntime();
      const prevTabId = runtime.tabId;
      runtime.status = STATES.IDLE;
      runtime.pendingStepIndex = null;
      const flows = await storage2.getFlows();
      const activeId = runtime.flowId || await storage2.getActiveFlowId();
      const flow = flows.find((f) => f.id === activeId);
      appendLog(runtime, "info", `\u0110\xE3 d\u1EEBng ghi (${flow?.steps?.length ?? 0} b\u01B0\u1EDBc).`);
      await storage2.saveRuntime(runtime);
      if (prevTabId) {
        try {
          await sendToTab2(prevTabId, { type: "SET_RECORDER_ACTIVE", active: false });
        } catch {
        }
      }
      await syncTabAndPopup(runtime);
      return { runtime, flow };
    }
    async function recordStep(step, updated = false) {
      const runtime = await storage2.getRuntime();
      if (runtime.status !== STATES.RECORDING) return null;
      const flows = await storage2.getFlows();
      const activeId = runtime.flowId || await storage2.getActiveFlowId();
      let flow = flows.find((f) => f.id === activeId);
      if (!flow) {
        flow = await storage2.upsertFlow({ name: "K\u1ECBch b\u1EA3n m\u1EDBi", steps: [] });
      }
      const nextSteps = Array.isArray(flow.steps) ? [...flow.steps] : [];
      if (updated && nextSteps.length > 0) {
        const idx = nextSteps.findIndex((s) => s.id === step.id);
        if (idx >= 0) nextSteps[idx] = step;
        else nextSteps[nextSteps.length - 1] = step;
      } else {
        nextSteps.push(step);
      }
      const saved = await storage2.upsertFlow({ ...flow, steps: nextSteps });
      await syncTabAndPopup(runtime);
      return saved;
    }
    async function startLoop(tabId, flowId, overrideConfig = {}) {
      clearPendingTimer();
      runGeneration += 1;
      const gen = runGeneration;
      const flows = await storage2.getFlows();
      const flow = flows.find((f) => f.id === flowId) || flows[0];
      if (!flow || !Array.isArray(flow.steps) || flow.steps.length === 0) {
        throw new Error("Vui l\xF2ng ch\u1ECDn k\u1ECBch b\u1EA3n c\xF3 \xEDt nh\u1EA5t 1 b\u01B0\u1EDBc tr\u01B0\u1EDBc khi ch\u1EA1y Auto Loop.");
      }
      const config = await storage2.saveConfig(overrideConfig);
      await storage2.setActiveFlowId(flow.id);
      const runtime = await storage2.getRuntime();
      runtime.status = STATES.PLAYING;
      runtime.tabId = tabId;
      runtime.flowId = flow.id;
      runtime.flowSnapshot = JSON.parse(JSON.stringify(flow));
      runtime.currentLoop = 1;
      runtime.totalLoops = config.totalLoops;
      runtime.currentStepIndex = 0;
      runtime.pendingStepIndex = null;
      runtime.config = config;
      runtime.lastError = null;
      const loopLabel = config.totalLoops === 0 ? "v\xF4 h\u1EA1n" : `${config.totalLoops} v\xF2ng`;
      appendLog(runtime, "info", `B\u1EAFt \u0111\u1EA7u Auto Loop "${flow.name}" (${loopLabel}).`);
      await storage2.saveRuntime(runtime);
      await syncTabAndPopup(runtime);
      scheduleNextExecution(50, gen);
      return runtime;
    }
    async function pauseLoop() {
      clearPendingTimer();
      runGeneration += 1;
      const runtime = await storage2.getRuntime();
      if (runtime.status !== STATES.PLAYING) return runtime;
      runtime.status = STATES.PAUSED;
      runtime.pendingStepIndex = null;
      appendLog(runtime, "warn", `\u0110\xE3 t\u1EA1m d\u1EEBng \u1EDF v\xF2ng ${runtime.currentLoop}, b\u01B0\u1EDBc ${runtime.currentStepIndex + 1}.`);
      await storage2.saveRuntime(runtime);
      if (runtime.tabId) {
        try {
          await sendToTab2(runtime.tabId, { type: "ABORT_STEP" });
        } catch {
        }
      }
      await syncTabAndPopup(runtime);
      return runtime;
    }
    async function resumeLoop() {
      const runtime = await storage2.getRuntime();
      if (runtime.status !== STATES.PAUSED) return runtime;
      clearPendingTimer();
      runGeneration += 1;
      const gen = runGeneration;
      runtime.status = STATES.PLAYING;
      runtime.pendingStepIndex = null;
      appendLog(runtime, "info", `Ti\u1EBFp t\u1EE5c Auto Loop t\u1EA1i v\xF2ng ${runtime.currentLoop}, b\u01B0\u1EDBc ${runtime.currentStepIndex + 1}.`);
      await storage2.saveRuntime(runtime);
      await syncTabAndPopup(runtime);
      scheduleNextExecution(100, gen);
      return runtime;
    }
    async function stopLoop() {
      clearPendingTimer();
      runGeneration += 1;
      const runtime = await storage2.getRuntime();
      if (runtime.status === STATES.RECORDING) {
        return (await stopRecording()).runtime;
      }
      const wasActive = runtime.status === STATES.PLAYING || runtime.status === STATES.PAUSED || runtime.status === STATES.ERROR;
      runtime.status = STATES.IDLE;
      runtime.pendingStepIndex = null;
      runtime.lastError = null;
      if (wasActive) {
        appendLog(runtime, "warn", "\u0110\xE3 d\u1EEBng kh\u1EA9n c\u1EA5p Auto Loop.");
      }
      await storage2.saveRuntime(runtime);
      if (runtime.tabId) {
        try {
          await sendToTab2(runtime.tabId, { type: "ABORT_STEP" });
        } catch {
        }
      }
      await syncTabAndPopup(runtime);
      return runtime;
    }
    async function togglePauseFromFloating() {
      const runtime = await storage2.getRuntime();
      if (runtime.status === STATES.PLAYING) {
        return await pauseLoop();
      }
      if (runtime.status === STATES.PAUSED) {
        return await resumeLoop();
      }
      return runtime;
    }
    async function handleTabReady(tabId) {
      const runtime = await storage2.getRuntime();
      if (runtime.tabId !== tabId) return;
      if (runtime.status === STATES.RECORDING) {
        const flows = await storage2.getFlows();
        const flow = flows.find((f) => f.id === runtime.flowId);
        try {
          await sendToTab2(tabId, {
            type: "SET_RECORDER_ACTIVE",
            active: true,
            initialSteps: flow?.steps || []
          });
        } catch {
        }
        await syncTabAndPopup(runtime);
        return;
      }
      if (runtime.status === STATES.PAUSED) {
        await syncTabAndPopup(runtime);
        return;
      }
      if (runtime.status !== STATES.PLAYING) return;
      if (!runtime.config?.resumeOnReload) {
        await finishLoop(runtime, "\u0110\xE3 d\u1EEBng Auto Loop do trang reload (t\xF9y ch\u1ECDn ti\u1EBFp t\u1EE5c \u0111ang t\u1EAFt).");
        return;
      }
      if (runtime.pendingStepIndex !== null && runtime.pendingStepIndex !== void 0) {
        const steps = runtime.flowSnapshot?.steps || [];
        const completedStep = steps[runtime.pendingStepIndex];
        runtime.currentStepIndex = runtime.pendingStepIndex;
        runtime.pendingStepIndex = null;
        const { finished, wrappedLoop } = advanceCursor(runtime);
        if (finished) {
          const totalLabel = runtime.totalLoops === 0 ? "\u221E" : runtime.totalLoops;
          await finishLoop(runtime, `Ho\xE0n th\xE0nh Auto Loop (${totalLabel} v\xF2ng) sau khi t\u1EA3i l\u1EA1i trang.`);
          return;
        }
        if (wrappedLoop) {
          const totalLabel = runtime.totalLoops === 0 ? "\u221E" : runtime.totalLoops;
          appendLog(runtime, "info", `Trang \u0111\xE3 reload \u2014 ti\u1EBFp t\u1EE5c v\xF2ng ${runtime.currentLoop}/${totalLabel}.`);
        } else {
          appendLog(runtime, "info", `Trang \u0111\xE3 reload \u2014 ti\u1EBFp t\u1EE5c b\u01B0\u1EDBc ${runtime.currentStepIndex + 1}.`);
        }
        await storage2.saveRuntime(runtime);
        await syncTabAndPopup(runtime);
        runGeneration += 1;
        const gen = runGeneration;
        const stepDelay = completedStep?.delayAfterMs ?? runtime.config?.stepDelayMs ?? DEFAULT_CONFIG.stepDelayMs;
        const waitMs = wrappedLoop ? Number(runtime.config?.loopDelayMs ?? DEFAULT_CONFIG.loopDelayMs) : Number(stepDelay);
        scheduleNextExecution(waitMs, gen);
        return;
      }
      await syncTabAndPopup(runtime);
      if (activeTimerId === null) {
        runGeneration += 1;
        scheduleNextExecution(Number(runtime.config?.stepDelayMs ?? 300), runGeneration);
      }
    }
    return {
      startRecording,
      stopRecording,
      recordStep,
      startLoop,
      pauseLoop,
      resumeLoop,
      stopLoop,
      togglePauseFromFloating,
      handleTabReady,
      syncTabAndPopup
    };
  }

  // src/background/service-worker.js
  var storage = createStorageAdapter(chrome.storage.local);
  async function getActiveTabId() {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    return tabs[0]?.id || null;
  }
  async function ensureContentScript(tabId) {
    if (!tabId) return;
    let tab = null;
    try {
      tab = await chrome.tabs.get(tabId);
    } catch {
      return;
    }
    const url = tab?.url || "";
    if (url.startsWith("chrome-extension://") || url.startsWith("chrome://") || url.startsWith("edge://")) {
      return;
    }
    try {
      await chrome.tabs.sendMessage(tabId, { type: "PING_AUTOCLICK" });
    } catch {
      try {
        await chrome.scripting.executeScript({
          target: { tabId },
          files: ["content/content-script.js"]
        });
      } catch {
      }
    }
  }
  async function sendToTab(tabId, payload) {
    if (!tabId) return null;
    return await chrome.tabs.sendMessage(tabId, payload);
  }
  async function setBadge(text, color) {
    try {
      await chrome.action.setBadgeText({ text: text || "" });
      if (color) {
        await chrome.action.setBadgeBackgroundColor({ color });
      }
    } catch {
    }
  }
  async function broadcastState(state) {
    try {
      await chrome.runtime.sendMessage({ type: MSG.STATE_UPDATED, state });
    } catch {
    }
  }
  var engine = createLoopEngine({
    storage,
    sendToTab,
    ensureContentScript,
    setBadge,
    broadcastState
  });
  chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
    if (changeInfo.status === "complete") {
      engine.handleTabReady(tabId);
    }
  });
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || !message.type) return false;
    (async () => {
      try {
        if (message.type === MSG.GET_STATE) {
          const [runtime, flows, activeFlowId, config] = await Promise.all([
            storage.getRuntime(),
            storage.getFlows(),
            storage.getActiveFlowId(),
            storage.getConfig()
          ]);
          sendResponse({ ok: true, state: { runtime, flows, activeFlowId, config } });
          return;
        }
        if (message.type === MSG.START_RECORDING) {
          const tabId = message.tabId || await getActiveTabId();
          if (!tabId) throw new Error("Kh\xF4ng t\xECm th\u1EA5y tab \u0111ang m\u1EDF.");
          const res = await engine.startRecording(tabId, message.flowId || null);
          sendResponse({ ok: true, ...res });
          return;
        }
        if (message.type === MSG.STOP_RECORDING) {
          const res = await engine.stopRecording();
          sendResponse({ ok: true, ...res });
          return;
        }
        if (message.type === MSG.RECORDED_STEP) {
          const flow = await engine.recordStep(message.step, Boolean(message.updated));
          sendResponse({ ok: true, flow });
          return;
        }
        if (message.type === MSG.CONTENT_READY) {
          const tabId = sender?.tab?.id;
          if (tabId) {
            await engine.handleTabReady(tabId);
          }
          sendResponse({ ok: true });
          return;
        }
        if (message.type === MSG.START_LOOP) {
          const tabId = message.tabId || await getActiveTabId();
          if (!tabId) throw new Error("Kh\xF4ng t\xECm th\u1EA5y tab \u0111ang m\u1EDF.");
          const runtime = await engine.startLoop(tabId, message.flowId, message.config || {});
          sendResponse({ ok: true, runtime });
          return;
        }
        if (message.type === MSG.PAUSE_LOOP) {
          const runtime = await engine.pauseLoop();
          sendResponse({ ok: true, runtime });
          return;
        }
        if (message.type === MSG.RESUME_LOOP) {
          const runtime = await engine.resumeLoop();
          sendResponse({ ok: true, runtime });
          return;
        }
        if (message.type === MSG.STOP_LOOP || message.type === MSG.FLOATING_STOP) {
          const runtime = await engine.stopLoop();
          sendResponse({ ok: true, runtime });
          return;
        }
        if (message.type === MSG.FLOATING_PAUSE_TOGGLE) {
          const runtime = await engine.togglePauseFromFloating();
          sendResponse({ ok: true, runtime });
          return;
        }
        if (message.type === MSG.UPDATE_CONFIG) {
          const config = await storage.saveConfig(message.config || {});
          const runtime = await storage.getRuntime();
          runtime.config = config;
          await storage.saveRuntime(runtime);
          sendResponse({ ok: true, config });
          return;
        }
        if (message.type === MSG.SAVE_FLOW) {
          const flow = await storage.upsertFlow(message.flow);
          const flows = await storage.getFlows();
          sendResponse({ ok: true, flow, flows });
          return;
        }
        if (message.type === MSG.DELETE_FLOW) {
          const flows = await storage.deleteFlow(message.flowId);
          const activeFlowId = await storage.getActiveFlowId();
          sendResponse({ ok: true, flows, activeFlowId });
          return;
        }
        if (message.type === MSG.SELECT_FLOW) {
          await storage.setActiveFlowId(message.flowId);
          sendResponse({ ok: true, activeFlowId: message.flowId });
          return;
        }
        if (message.type === MSG.IMPORT_FLOWS) {
          const res = await storage.importFlows(message.payload);
          sendResponse({ ok: true, ...res });
          return;
        }
        if (message.type === MSG.CLEAR_LOGS) {
          const runtime = await storage.getRuntime();
          runtime.logs = [];
          runtime.lastError = null;
          await storage.saveRuntime(runtime);
          await engine.syncTabAndPopup(runtime);
          sendResponse({ ok: true, runtime });
          return;
        }
        sendResponse({ ok: false, error: "Unknown message type" });
      } catch (err) {
        sendResponse({ ok: false, error: err?.message || "L\u1ED7i x\u1EED l\xFD trong Service Worker." });
      }
    })();
    return true;
  });
})();
