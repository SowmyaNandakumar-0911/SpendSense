// Entry point: wires the modules together.
import { initSetup } from "./setup.js";

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

const state = { month: currentMonth() };

function render() {
  // Later stages add dashboard / chart rendering here.
}

function init() {
  const monthPicker = document.getElementById("month-picker");
  monthPicker.value = state.month;
  monthPicker.addEventListener("change", () => {
    state.month = monthPicker.value || currentMonth();
    render();
  });

  initSetup({ onChange: render });
  render();
}

init();
