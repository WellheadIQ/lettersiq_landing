const central = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago",
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

// Convert the field clock to calendar coordinates. Recheck the offset at
// delivery time because the clocks can change between now and seven.
export function briefingClock(date) {
  const local = (d) => {
    const parts = Object.fromEntries(central.formatToParts(d).map((p) => [p.type, Number(p.value)]));
    return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  };
  const now = local(date);
  const day = 86400000;
  const seven = Math.floor(now / day) * day + 7 * 3600000;
  const target = now < seven ? seven : seven + day;
  const delta = target - now;
  const remaining = (delta + target - local(new Date(date.getTime() + delta))) / 1000;
  const hhmmss = [Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60];
  return {
    digits: hhmmss.map((n) => String(n).padStart(2, "0")).join(":"),
    hour: remaining / 120,
    minute: remaining / 10,
  };
}

export function initClock() {
  const clock = document.querySelector("[data-next-briefing]");
  if (!clock) return;
  const handH = document.querySelector("[data-hour]");
  const handM = document.querySelector("[data-minute]");
  const tick = () => {
    const { digits, hour, minute } = briefingClock(new Date());
    clock.textContent = digits;
    handH.setAttribute("transform", "rotate(" + hour + ")");
    handM.setAttribute("transform", "rotate(" + minute + ")");
  };
  tick();
  setInterval(tick, 1000);
}
