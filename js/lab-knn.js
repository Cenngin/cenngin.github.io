/* Euclidean distance is measured in the same coordinate space as the SVG. */
(() => {
  "use strict";
  const POINTS = [
    [13, 38,"A"], [24, 49,"A"], [28, 32,"A"], [35, 47,"A"],
    [39, 38,"A"], [43, 27,"A"], [17, 23,"A"], [32, 17,"A"],
    [51, 31,"B"], [60, 23,"B"], [67, 36,"B"], [75, 20,"B"],
    [83, 28,"B"], [58, 48,"B"], [76, 45,"B"], [88, 13,"B"]
  ];
  function initialState() {
    return { samples: POINTS.map(([x,y,label], id) => ({ id, x, y, label })), query: { x: 47, y: 32 }, k: 3 };
  }
  function classify(samples, query, k) {
    const count = Math.min(samples.length, Math.max(0, Math.floor(k) || 0));
    const neighbours = samples.map((sample, order) => ({
      sample, order, distance: Math.hypot(sample.x - query.x, sample.y - query.y)
    })).sort((a, b) => a.distance - b.distance || a.order - b.order).slice(0, count);
    const votes = { A: 0, B: 0 };
    neighbours.forEach(({sample}) => { votes[sample.label]++; });
    const highest = Math.max(votes.A, votes.B);
    const firstWinner = neighbours.find(({sample}) => votes[sample.label] === highest);
    return { neighbours, votes, winner: firstWinner?.sample.label ?? null };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = { classify, initialState };
  if (typeof document === "undefined") return;
  const byId = id => document.getElementById(id);
  const plot = byId("knn-plot");
  if (!plot) return;
  const state = initialState();
  const namespace = "http://www.w3.org/2000/svg";
  const ink = { A: "#9ae1df", B: "#b8a3f3", query: "#f5eaba" };
  const mode = byId("knn-mode");
  const kSelect = byId("knn-k");
  const xField = byId("knn-x");
  const yField = byId("knn-y");
  const result = byId("knn-result");
  const neighboursList = byId("knn-neighbours");
  const sampleLayer = byId("knn-samples");
  const connectionLayer = byId("knn-connections");
  const queryLayer = byId("knn-query");
  const announcement = byId("knn-announcement");

  function svg(tag, attributes) {
    const node = document.createElementNS(namespace, tag);
    Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
    return node;
  }
  function appendSample(sample) {
    const group = svg("g", { transform: "translate(" + sample.x + " " + (60 - sample.y) + ")" });
    group.append(sample.label === "A"
      ? svg("circle", { r: 0.97, fill: ink.A })
      : svg("path", { d: "M0 -1.26 1.26 0 0 1.26 -1.26 0Z", fill: ink.B }));
    sampleLayer.append(group);
  }
  function setFields(point) { xField.value = point.x; yField.value = point.y; }
  function render(announce = false) {
    const prediction = classify(state.samples, state.query, state.k);
    const { x, y } = state.query;
    connectionLayer.replaceChildren();
    neighboursList.replaceChildren();
    for (const {sample, distance} of prediction.neighbours) {
      const cy = 60 - sample.y;
      connectionLayer.append(
        svg("line", { x1: x, y1: 60 - y, x2: sample.x, y2: cy, stroke: ink[sample.label], opacity: .82, "stroke-width": .28, "stroke-dasharray": "1 .7" }),
        svg("circle", { cx: sample.x, cy, r: 1.95, fill: "none", stroke: ink[sample.label], "stroke-width": .31 })
      );
      const entry = document.createElement("li");
      entry.textContent = "Sample " + (sample.id + 1) + " · " + sample.label + " · (" + sample.x + ", " + sample.y + ") · distance " + distance.toFixed(2);
      neighboursList.append(entry);
    }
    queryLayer.setAttribute("transform", "translate(" + x + " " + (60 - y) + ")");
    byId("knn-count").textContent = state.samples.length + " samples";
    byId("knn-votes").textContent = "Votes: A · " + prediction.votes.A + " / B · " + prediction.votes.B;
    result.textContent = prediction.winner ? "Class " + prediction.winner : "No neighbours";
    result.dataset.label = prediction.winner ?? "";
    if (announce) announcement.textContent = "Query (" + x + ", " + y + "). " + state.samples.length + " samples. Predicted " + result.textContent + ". Votes A " + prediction.votes.A + ", B " + prediction.votes.B + ".";
  }

  function syncK() {
    for (const option of kSelect.options) option.disabled = Number(option.value) > state.samples.length;
    const allowed = Array.from(kSelect.options).filter(option => !option.disabled).map(option => Number(option.value));
    if (!allowed.includes(state.k)) state.k = allowed.at(-1) ?? 0;
    kSelect.value = state.k;
  }
  function actionName() { return mode.value === "query" ? "Move query" : "Add class " + mode.value; }
  function applyPoint(point, announce = true) {
    if (mode.value === "query") state.query = point;
    else {
      const sample = { ...point, id: state.samples.length, label: mode.value };
      state.samples.push(sample);
      appendSample(sample);
      syncK();
    }
    setFields(point);
    render(announce);
  }

  function rebuild() {
    sampleLayer.replaceChildren();
    state.samples.forEach(appendSample);
    mode.value = "query";
    byId("knn-apply").textContent = actionName();
    setFields(state.query);
    syncK();
  }
  queryLayer.append(svg("circle", { r: 2.02, stroke: ink.query, "stroke-width": .42, fill: "#13202b" }),
    svg("path", { d:"M-1 0h2M0 -1v2", stroke: ink.query, "stroke-width": .42 }));
  kSelect.addEventListener("change", () => {
    state.k = Number(kSelect.value);
    syncK();
    render(true);
  });
  mode.addEventListener("change", () => {
    byId("knn-apply").textContent = actionName();
    byId("knn-instructions").textContent = mode.value === "query"
      ? "Drag or tap to move the query. With the plot focused, use the arrow keys to move it one unit."
      : "Tap the plot to add a class " + mode.value + " sample, or enter its coordinates and choose Add class " + mode.value + ".";
    if (mode.value === "query") setFields(state.query);
  });

  function applyCoordinates() {
    const point = { x: xField.valueAsNumber, y: yField.valueAsNumber };
    for (const field of [xField,yField]) {
      field.required = true;
      if (!field.reportValidity()) { field.focus(); return; }
    }
    applyPoint(point);
  }
  byId("knn-apply").addEventListener("click", applyCoordinates);
  [xField, yField].forEach(field => field.addEventListener("keydown", event => {
    if (event.key === "Enter") { event.preventDefault(); applyCoordinates(); }
  }));
  byId("knn-reset").addEventListener("click", () => {
    Object.assign(state, initialState());
    rebuild();
    byId("knn-instructions").textContent = "Drag or tap to move the query. With the plot focused, use the arrow keys to move it one unit.";
    render(true);
  });

  const clamp = (value, max) => Math.min(max, Math.max(0, value));
  plot.addEventListener("keydown", event => {
    const changes = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,1], ArrowDown: [0,-1] };
    if (!Object.hasOwn(changes, event.key)) return;
    event.preventDefault();
    const [dx,dy] = changes[event.key];
    state.query = { x: clamp(state.query.x + dx,100), y: clamp(state.query.y + dy,60) };
    if (mode.value === "query") setFields(state.query);
    render(true);
  });
  function pointAt(event) {
    const matrix = plot.getScreenCTM();
    if (!matrix) return null;
    const p = new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    return { x: Math.round(p.x), y: Math.round(60 - p.y) };
  }
  let pointer = null;
  plot.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0) return;
    const p = pointAt(event);
    if (!p || p.x < 0 || p.x > 100 || p.y < 0 || p.y > 60) return;
    if (mode.value === "query") {
      pointer = event.pointerId;
      plot.setPointerCapture(pointer);
    }
    applyPoint(p, mode.value !== "query");
  });
  plot.addEventListener("pointermove", event => {
    if (event.pointerId !== pointer) return;
    const p = pointAt(event);
    if (!p) return;
    const point = { x: clamp(p.x,100), y: clamp(p.y,60) };
    if (point.x !== state.query.x || point.y !== state.query.y) applyPoint(point, false);
  });
  function endPointer(event) {
    if (event.pointerId !== pointer) return;
    pointer = null;
    render(true);
  }
  plot.addEventListener("pointerup", endPointer);
  plot.addEventListener("pointercancel", endPointer);
  plot.addEventListener("lostpointercapture", endPointer);
  rebuild();
  render();
})();