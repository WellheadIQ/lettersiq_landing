import { initClock } from "./clock.js";
import { initNav } from "./nav.js";
import { initField, initNightField } from "./field.js";
import { initStory } from "./story.js";

initNav();
initClock();
initStory();
const hero = document.querySelector(".hero");
if (hero) {
  initField(hero);
  initNightField(document.querySelector(".night-field"));
}
