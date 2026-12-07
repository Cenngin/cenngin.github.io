// The HTML contains all three explanations. JavaScript adds the tab controls.
const tablist = document.querySelector(".tabs");
const tabs = [...tablist.querySelectorAll('[role="tab"]')];

function selectTab(active) {
  for (const tab of tabs) {
    const panel = document.getElementById(tab.getAttribute("aria-controls"));
    const selected = tab === active;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    panel.hidden = !selected;
  }
}

for (const tab of tabs) {
  const panel = document.getElementById(tab.getAttribute("aria-controls"));
  panel.setAttribute("role", "tabpanel");
  panel.setAttribute("aria-labelledby", tab.id);
  panel.tabIndex = 0;
  tab.addEventListener("click", () => selectTab(tab));
}

tablist.addEventListener("keydown", (event) => {
  const index = tabs.indexOf(event.target);
  const destinations = {
    ArrowRight: (index + 1) % tabs.length,
    ArrowLeft: (index + tabs.length - 1) % tabs.length,
    Home: 0, End: tabs.length - 1
  };
  if (index < 0 || !Object.hasOwn(destinations, event.key)) return;
  event.preventDefault();
  const next = tabs[destinations[event.key]];
  selectTab(next);
  next.focus();
});

selectTab(tabs[0]);
tablist.hidden = false;
