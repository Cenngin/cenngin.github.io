/* A discrete-event, browser-local teaching model. Times are simulated seconds. */
(() => {
  "use strict";

  const LOSS_ORDER = [2, 5, 0, 7, 3, 6, 1, 4];
  const FLIGHT = 1.55;
  const ROUTES = [0, 1, 2, 1, 2, 0, 2, 1];
  const RETRY_WAIT = 0.76;
  const SPACING = 0.38;

  class Transfer {
    constructor(protocol = "TCP", lossCount = 2) { this.configure(protocol, lossCount); }

    configure(protocol, lossCount) {
      this.protocol = protocol === "UDP" ? "UDP" : "TCP";
      this.lossCount = Math.max(0, Math.min(8, Math.round(lossCount)));
      this.reset();
    }

    reset() {
      this.elapsed = 0;
      this.phase = "Ready";
      this.units = Array.from({ length: 8 }, (_, id) => ({
        id, route: ROUTES[id], lossPosition: 0.36 + ((id * 7) % 32) / 100, stage: "queued", start: null,
        lost: false, retried: false, arrived: false, delivered: false
      }));
      this.losses = new Set(LOSS_ORDER.slice(0, this.lossCount));
      this.events = this.units.map(unit => ({ time: unit.id * SPACING, id: unit.id, type: "send" }));
      this.nextDelivery = 0;
      this.message = "Eight original units are ready to send.";
    }

    start() {
      if (this.phase === "Complete") this.reset();
      this.phase = "Running";
      this.advance(0);
    }

    pause() { if (this.phase === "Running") this.phase = "Paused"; }

    schedule(time, unit, type) {
      this.events.push({ time, id: unit.id, type });
      this.events.sort((a, b) => a.time - b.time || a.id - b.id);
    }

    advance(seconds) {
      if (this.phase !== "Running" || !Number.isFinite(seconds) || seconds < 0) return;
      const until = this.elapsed + seconds;
      while (this.events.length && this.events[0].time <= until) {
        const event = this.events.shift();
        this.elapsed = event.time;
        this.handle(this.units[event.id], event.type);
      }
      if (this.events.length) this.elapsed = until;
      else {
        this.phase = "Complete";
        const stats = this.statistics();
        this.message = stats.delivered + " of 8 original units delivered to the application.";
      }
    }

    handle(unit, type) {
      const number = "Unit " + (unit.id + 1);
      switch (type) {
        case "send":
          unit.stage = "flying";
          unit.start = this.elapsed;
          this.message = number + " left the sender.";
          if (this.losses.has(unit.id)) this.schedule(this.elapsed + FLIGHT * unit.lossPosition, unit, "loss");
          else this.schedule(this.elapsed + FLIGHT, unit, "arrival");
          break;
        case "loss":
          unit.lost = true;
          unit.stage = "lost";
          this.message = number + " was lost on its first journey.";
          if (this.protocol === "TCP") this.schedule(this.elapsed + RETRY_WAIT, unit, "retry");
          break;
        case "retry":
          unit.retried = true;
          unit.stage = "retrying";
          unit.start = this.elapsed;
          this.message = number + " is being retransmitted.";
          this.schedule(this.elapsed + FLIGHT, unit, "arrival");
          break;
        case "arrival":
          unit.arrived = true;
          unit.stage = "buffered";
          if (this.protocol === "UDP") this.deliver(unit);
          else {
            while (this.nextDelivery < this.units.length && this.units[this.nextDelivery].arrived) {
              this.deliver(this.units[this.nextDelivery++]);
            }
          }
          this.message = unit.delivered ? number + " reached the application." : number + " arrived and is waiting for an earlier unit.";
          break;
      }
    }

    deliver(unit) {
      unit.delivered = true;
      unit.stage = unit.retried ? "recovered" : "delivered";
    }

    statistics() {
      const count = predicate => this.units.filter(predicate).length;
      return {
        original: this.units.length,
        lost: count(unit => unit.lost),
        retries: count(unit => unit.retried),
        recovered: count(unit => unit.retried && unit.arrived),
        delivered: count(unit => unit.delivered),
        missing: count(unit => unit.lost && !unit.arrived)
      };
    }
  }

  if (typeof module !== "undefined" && module.exports) module.exports = { Transfer };
  if (typeof document === "undefined") return;
  const byId = id => document.getElementById(id);
  const panel = byId("network-playground");
  if (!panel) return;

  const run = new Transfer();
  const tabs = [byId("lab-network-tab"), byId("lab-knn-tab")];
  const panels = tabs.map(tab => byId(tab.getAttribute("aria-controls")));
  const loss = byId("net-loss");
  const action = byId("net-run");
  const status = byId("net-status");
  const ledger = byId("net-ledger");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const svgNs = "http://www.w3.org/2000/svg";
  const symbols = { queued: "·", flying: "→", lost: "×", retrying: "↻", buffered: "∥", recovered: "◇", delivered: "✓" };
  const views = run.units.map(unit => {
    const group = document.createElementNS(svgNs, "g");
    const dot = document.createElementNS(svgNs, "circle");
    dot.setAttribute("r", "4.5");
    dot.setAttribute("fill", "#a7f0e7");
    const diamond = document.createElementNS(svgNs, "path");
    diamond.setAttribute("d", "M0 -6 6 0 0 6 -6 0Z");
    diamond.setAttribute("fill", "#c2adff");
    const cross = document.createElementNS(svgNs, "path");
    cross.setAttribute("d", "M-4 -4 4 4M-4 4 4 -4");
    cross.setAttribute("stroke", "#f2a48f");
    cross.setAttribute("stroke-width", "2.3");
    group.append(dot, diamond, cross);
    byId("net-units").append(group);
    const cell = document.createElement("span");
    const symbol = document.createElement("b");
    symbol.setAttribute("aria-hidden", "true");
    cell.append(String(unit.id + 1).padStart(2, "0"), symbol);
    ledger.append(cell);
    return { group, dot, diamond, cross, cell, symbol };
  });

  function textIfChanged(element, value) {
    const string = String(value);
    if (element.textContent !== string) element.textContent = string;
  }

  function render() {
    for (const unit of run.units) {
      const view = views[unit.id];
      if (view.cell.dataset.phase !== unit.stage) {
        view.cell.dataset.phase = unit.stage;
        const label = "Unit " + (unit.id + 1) + ", " + unit.stage;
        view.cell.title = label;
        view.cell.setAttribute("aria-label", label);
        view.symbol.textContent = symbols[unit.stage];
        view.dot.style.display = unit.stage === "flying" ? "" : "none";
        view.cross.style.display = unit.stage === "lost" ? "" : "none";
        view.diamond.style.display = unit.stage === "retrying" ? "" : "none";
      }
      if (["flying", "retrying", "lost"].includes(unit.stage)) {
        let progress = unit.stage === "lost" ? unit.lossPosition : Math.min(1, (run.elapsed - unit.start) / FLIGHT);
        if (reduced.matches && unit.stage !== "lost") progress = 0.25 + unit.route * 0.1;
        const curve = [-130, 0, 130][unit.route];
        const x = 50 + progress * 400;
        const y = 80 + 2 * progress * (1 - progress) * curve;
        view.group.setAttribute("transform", "translate(" + x.toFixed(2) + " " + y.toFixed(2) + ")");
      }
    }
    Object.entries(run.statistics()).forEach(([key, value]) => textIfChanged(byId("net-" + key), value));
    textIfChanged(status, run.phase);
    textIfChanged(action, { Ready: "Start transfer", Running: "Pause", Paused: "Resume", Complete: "Run again" }[run.phase]);
    textIfChanged(byId("net-event"), run.message);
    textIfChanged(byId("net-loss-value"), run.lossCount + " / 8");
  }

  let frame = 0;
  let last = 0;
  function stopFrame() {
    cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
  }
  function pause() {
    stopFrame();
    run.pause();
    render();
  }
  function tick(time) {
    const delta = time - last;
    if (delta >= (reduced.matches ? 125 : 35)) {
      run.advance(delta / 1000);
      render();
      last = time;
    }
    frame = run.phase === "Running" ? requestAnimationFrame(tick) : 0;
  }
  action.addEventListener("click", () => {
    if (run.phase === "Running") { pause(); return; }
    stopFrame();
    run.start();
    render();
    last = performance.now();
    frame = requestAnimationFrame(tick);
  });
  function configure() {
    stopFrame();
    run.configure(document.querySelector("input[name=net-protocol]:checked").value, Number(loss.value));
    render();
  }
  loss.addEventListener("input", configure);
  document.querySelectorAll("input[name=net-protocol]").forEach(radio => radio.addEventListener("change", configure));
  byId("net-reset").addEventListener("click", configure);
  document.addEventListener("visibilitychange", () => { if (document.hidden && run.phase === "Running") pause(); });
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && run.phase === "Running") pause();
    });
    observer.observe(panel);
  }

  function selectTab(index, focus = false) {
    tabs.forEach((tab, i) => {
      const selected = index === i;
      tab.setAttribute("aria-selected", String(selected));
      tab.tabIndex = selected ? 0 : -1;
      panels[i].hidden = !selected;
    });
    if (index === 1 && run.phase === "Running") pause();
    if (focus) tabs[index].focus();
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener("click", () => selectTab(index));
    tab.addEventListener("keydown", event => {
      const keys = { ArrowRight: 1-index, ArrowLeft: 1-index, Home: 0, End: 1 };
      if (Object.hasOwn(keys, event.key)) { event.preventDefault(); selectTab(keys[event.key], true); }
    });
  });
  function followFragment() {
    const index = panels.findIndex(item => location.hash === "#" + item.id);
    if (index !== -1) { selectTab(index); panels[index].scrollIntoView({ block: "start", behavior: "instant" }); }
  }
  window.addEventListener("hashchange", followFragment);
  followFragment();
  render();
})();