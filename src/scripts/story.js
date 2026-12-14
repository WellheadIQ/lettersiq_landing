// Let the browser handle scrolling, history and anchor navigation.
export function initStory() {
  const story = document.querySelector(".story");
  if (!story) return;
  const panels = [...story.querySelectorAll(".chapter")];
  const links = story.querySelectorAll(".map-controls a");
  const map = story.querySelector(".story-map");
  const small = matchMedia("(max-width: 800px)");
  let active = -1;

  function update() {
    const mark = small.matches ? (innerHeight + map.getBoundingClientRect().bottom) / 2 : innerHeight * 0.51;
    let step = 0;
    panels.forEach((panel, index) => {
      if (panel.getBoundingClientRect().top <= mark) step = index;
    });
    if (step === active) return;
    active = step;
    story.dataset.step = String(step);
    links.forEach((link, i) => {
      if (i === step) link.setAttribute("aria-current", "step");
      else link.removeAttribute("aria-current");
      panels[i].classList.toggle("active", i === step);
    });
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      update();
      window.addEventListener("scroll", update, { passive: true });
    } else {
      window.removeEventListener("scroll", update);
    }
  });
  observer.observe(story);
  window.addEventListener("resize", update);
}
