// Without JavaScript all layers and the conclusion are visible.
const panel = document.querySelector(".sky-panel");
const controls = document.getElementById("sky-controls");
const next = document.getElementById("sky-next");
const reading = document.getElementById("sky-reading");
const steps = {
  old: ["July 2004. Find the gold ring marked b at upper left. The yellow star stays pinned in place throughout this test. Where would b appear four years later?", "predict", "Show the prediction →"],
  predict: ["Suppose b is a distant star that barely moves. As we follow HR 8799, b should appear to slide along the dashed line to the pink diamond. The diamond marks the predicted centre. What would it mean if the real dot landed there?", "both", "Reveal the 2008 measurements →"],
  both: [reading.textContent, "old", "Start again ↺"]
};
function show(view) {
  panel.dataset.view = view;
  for (const button of controls.querySelectorAll("button"))
    button.setAttribute("aria-pressed", String(button.dataset.view === view));
  const [message, following, label] = steps[view];
  reading.textContent = message;
  next.textContent = label;
  next.onclick = () => show(following);
}
for (const button of controls.querySelectorAll("button"))
  button.addEventListener("click", () => show(button.dataset.view));
show("old");
controls.hidden = next.hidden = false;
