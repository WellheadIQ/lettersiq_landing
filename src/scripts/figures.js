import { pointAt, release } from "./hairline.js";
import "../figures/cabinet.js";

const cabinet = document.querySelector('[data-hl="cabinet"]');
const rows = [...document.querySelectorAll("[data-hl-at]")];
if (cabinet && rows.length) {
  const point = (row) => pointAt(cabinet, row.dataset.hlAt.split(",").map(Number));
  const reset = () => {
    const open = rows.find((row) => row.open);
    if (open) point(open);
    else release(cabinet);
  };
  rows.forEach((row) => {
    row.addEventListener("pointerenter", (e) => e.pointerType === "mouse" && point(row));
    row.addEventListener("pointerleave", (e) => e.pointerType === "mouse" && reset());
    row.addEventListener("focusin", () => point(row));
    row.addEventListener("focusout", reset);
    row.addEventListener("toggle", reset);
  });
  cabinet.addEventListener("hl:read", (e) => {
    rows.forEach((row) => row.classList.toggle("is-pointed", row.dataset.hlName === e.detail));
  });
  cabinet.addEventListener("click", () => {
    const row = rows.find((item) => item.classList.contains("is-pointed"));
    if (row) row.open = true;
  });
  reset();
}
