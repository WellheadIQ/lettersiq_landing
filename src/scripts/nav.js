export function initNav() {
  const nav = document.querySelector("[data-nav]");
  if (!nav) return;
  const toggle = nav.querySelector("[data-nav-toggle]");
  const sheet = nav.querySelector("[data-nav-sheet]");
  const setOpen = (open) => {
    toggle.setAttribute("aria-expanded", String(open));
    sheet.hidden = !open;
    nav.classList.toggle("is-open", open);
  };
  toggle.addEventListener("click", () => setOpen(sheet.hidden));
  document.addEventListener("click", (e) => {
    if (!sheet.hidden && !toggle.contains(e.target)) setOpen(false);
  });
  document.addEventListener("focusin", (e) => {
    if (!sheet.hidden && !nav.contains(e.target)) setOpen(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !sheet.hidden) {
      setOpen(false);
      toggle.focus();
    }
  });
  matchMedia("(max-width:960px)").addEventListener("change", () => setOpen(false));
  const onScroll = () => nav.classList.toggle("is-scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });
}
