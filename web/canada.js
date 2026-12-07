// The full comparison and coordinates remain visible without JavaScript.
const panel = document.querySelector(".sky-panel");
const controls = document.getElementById("sky-controls");
const readings = {
  old: "Two positions appear in the July 2004 data. Remember where b and c sit relative to the bright star.",
  new: "Four years later b and c have shifted a little. The team also measured d, closer to the star. Choose Compare to test the background idea.",
  both: document.getElementById("sky-reading").textContent
};
for (const button of controls.querySelectorAll("button")) {
  button.addEventListener("click", () => {
    const view = button.dataset.view;
    panel.dataset.view = view;
    for (const other of controls.querySelectorAll("button")) {
      other.setAttribute("aria-pressed", String(other === button));
    }
    document.getElementById("sky-reading").textContent = readings[view];
  });
}
controls.hidden = false;
