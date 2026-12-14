import { paintBrush, paintLand, pumpSilhouette } from "./field/landscape.js";

function setup(canvas, { w, h, dpr }) {
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.scale(dpr, dpr);
  return context;
}

export function initField(hero) {
  const scene = hero.querySelector(".field-scene");
  const prairie = hero.querySelector(".prairie"),
    scrub = hero.querySelector(".scrub");
  const canvas = hero.querySelector(".rig"),
    pause = hero.querySelector(".pause");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const portrait = matchMedia("(max-width:760px), (max-aspect-ratio:1/1)");
  const options = hero.querySelectorAll("[data-sky]");
  let mode = "dawn",
    pump = null,
    frame,
    lost = false;
  let stopped = motion.matches,
    visible = true,
    theta = 1.57,
    id,
    last = 0;
  let mx = 0,
    my = 0,
    x = 0,
    y = 0;

  function render() {
    const scroll = stopped ? 0 : Math.min(1, Math.max(0, window.scrollY / frame.h));
    const shift = Math.min(0.35, scroll) * frame.h;
    // Different rates of travel keep the feet behind the near ridge.
    prairie.style.transform = `translateY(${shift * 0.141}px)`;
    canvas.style.transform = `translateY(${shift * 0.12}px)`;
    scrub.style.transform = canvas.style.transform;
    if (!lost)
      pump?.render(theta, -0.38 + x * 0.165 + scroll * 0.52, -0.078 + y * 0.044 - scroll * 0.08, mode);
  }
  function animate(now) {
    id = 0;
    if (stopped || !visible || !pump || lost || document.hidden) return;
    const dt = Math.min(0.075, (now - last) / 1000);
    if (dt >= 1 / 50) {
      theta += dt * 0.73;
      const easing = 1 - Math.exp(-dt * 4);
      x += (mx - x) * easing;
      y += (my - y) * easing;
      render();
      last = now;
    }
    run();
  }
  function run() {
    if (!id) id = requestAnimationFrame(animate);
  }
  function paintForeground() {
    const ground = setup(scrub, frame);
    paintBrush(ground, frame, mode);
    if (!pump || lost) {
      const head = mode === "night" ? "#b0bfd0" : "#ff9953";
      pumpSilhouette(ground, frame.cx, frame.base, frame.unit * 0.066, "#efecdf", -0.25, false, head);
    }
    render();
  }
  function paint() {
    paintLand(setup(prairie, frame), frame, mode);
    paintForeground();
  }
  function resize() {
    const w = scene.clientWidth,
      h = scene.clientHeight,
      mobile = portrait.matches;
    const base = h * (mobile ? 0.96 : 0.918);
    const copy = hero.querySelector(".hero-copy");
    const bottom = copy.offsetTop + copy.offsetHeight;
    const unit = mobile
      ? Math.min(w * 0.069, Math.max(12, (base - bottom - 34) / 8.55))
      : Math.min(w * 0.038, h * 0.079);
    if (frame?.w === w && frame?.h === h && frame.mobile === mobile && frame.unit === unit) return;
    frame = {
      w,
      h,
      base,
      unit,
      mobile,
      dpr: Math.min(2, devicePixelRatio, 2200 / w),
      cx: w * (mobile ? 0.584 : 0.728),
      sun: w * (mobile ? 0.17 : w < 960 ? 0.541 : 0.517),
    };
    if (!lost) pump?.size(frame);
    paint();
  }

  function setPaused(value) {
    stopped = value;
    pause.classList.toggle("paused", stopped);
    const label = stopped ? "Play motion" : "Pause motion";
    pause.setAttribute("aria-label", label);
    pause.title = label;
    render();
    run();
  }
  options.forEach((button) =>
    button.addEventListener("click", () => {
      if (mode === button.dataset.sky) return;
      let fade;
      if (!motion.matches) {
        fade = prairie.cloneNode(false);
        fade.getContext("2d").drawImage(prairie, 0, 0);
        prairie.after(fade);
      }
      mode = button.dataset.sky;
      document.documentElement.dataset.light = mode;
      options.forEach((item) => item.setAttribute("aria-pressed", String(button === item)));
      paint();
      if (fade)
        fade.animate({ opacity: [1, 0] }, { duration: 540, fill: "forwards" }).onfinish = () => fade.remove();
    })
  );
  pause.addEventListener("click", () => setPaused(!stopped));
  motion.addEventListener("change", () => setPaused(motion.matches));
  hero.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    mx = (event.clientX / frame.w) * 2 - 1;
    my = (event.clientY / frame.h) * 2 - 1;
  });
  hero.addEventListener("pointerleave", () => {
    mx = 0;
    my = 0;
  });
  document.addEventListener("visibilitychange", run);
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    run();
  });
  observer.observe(hero);
  const sizeObserver = new ResizeObserver(resize);
  sizeObserver.observe(scene);
  sizeObserver.observe(hero.querySelector(".hero-copy"));
  resize();
  hero.querySelector(".field-tools").hidden = false;
  pause.hidden = true;

  import("./field/pump.js")
    .then(({ createPump }) => {
      pump = createPump(canvas);
      if (!pump) return;
      pause.hidden = false;
      pump.size(frame);
      paintForeground();
      setPaused(stopped);
      canvas.addEventListener("webglcontextlost", () => {
        lost = true;
        canvas.hidden = pause.hidden = true;
        paintForeground();
      });
      canvas.addEventListener("webglcontextrestored", () => {
        lost = false;
        canvas.hidden = pause.hidden = false;
        pump.size(frame);
        paintForeground();
        run();
      });
      window.addEventListener("pagehide", (event) => {
        if (!event.persisted) pump.dispose();
      });
    })
    .catch((error) => console.warn("Keeping the static field view.", error));
}

// A second view of the same field at night, painted only as the form approaches.
export function initNightField(canvas) {
  const size = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const frame = {
      w,
      h,
      base: h * 0.82,
      dpr: Math.min(2, devicePixelRatio, 2200 / w),
      sun: w * 0.34,
      unit: Math.min(h * 0.092, w * 0.023),
      footer: true,
      mobile: false,
    };
    const ctx = setup(canvas, frame);
    paintLand(ctx, frame, "night");
    const unit = Math.min(h * 0.0045, w * 0.00143);
    pumpSilhouette(ctx, w * 0.68, h * 0.84, unit, "#dddcd2", -0.24, false, "#e3a369");
    pumpSilhouette(ctx, w * 0.85, h * 0.82, unit * 0.7, "#a9b9c4", 0.14, true);
    paintBrush(ctx, frame, "night");
  });
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      size.observe(canvas);
      observer.disconnect();
    },
    { rootMargin: "400px" }
  );
  observer.observe(canvas);
}
