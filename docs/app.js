"use strict";

const form = document.querySelector("#project-form");
const type = form.elements.namedItem("type");
const custom = form.elements.namedItem("customType");
const description = form.elements.namedItem("description");
const result = document.querySelector("#result");
const copy = document.querySelector("#copy");
const download = document.querySelector("#download");
const status = document.querySelector("#status");
const steps = Array.from(document.querySelectorAll("[data-step]"));
const panels = Array.from(document.querySelectorAll("[data-panel]"));
const stepMarker = document.querySelector(".step-marker");
const back = document.querySelector("#back");
const next = document.querySelector("#next");
const generate = document.querySelector("#generate");
const progress = document.querySelector("#progress");
const progressValue = document.querySelector("#progress-value");
const draftStatus = document.querySelector("#draft-status");
const editorStatus = document.querySelector("#editor-status");
const caseButtons = Array.from(document.querySelectorAll("[data-case]"));
const strategyTitle = document.querySelector("#strategy-title");
const strategySections = document.querySelector("#strategy-sections");
const showStrategy = document.querySelector("#show-strategy");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const draftKey = "strategy-v4:draft";
const themeKey = "strategy-v4:theme";
const finalStep = panels.length - 1;

const labels = {
  name: "Название проекта", type: "Тип проекта", description: "Описание проекта",
  geography: "География продвижения", audience: "Целевая аудитория", goal: "Цель продвижения",
  deadline: "Срок достижения цели", budget: "Бюджет", hours: "Доступное рабочее время",
  resources: "Команда и ресурсы", channels: "Доступные каналы продвижения",
  constraints: "Ограничения и запреты", extra: "Дополнительные сведения"
};
const draftFields = [...Object.keys(labels), "customType"];
let current = 0;
let loadedCase = null;
let selectedCase = "N6";
let transition;

function value(name) {
  return form.elements.namedItem(name).value.trim();
}

function briefValue(name) {
  return name === "type" && type.value === "custom" ? value("customType") : value(name);
}

function buildPrompt() {
  const lines = Object.entries(labels).flatMap(([name, label]) => {
    const content = briefValue(name);
    return content ? [label + ": " + content] : [];
  });
  const separator = PROMPT_V4.endsWith("\n") ? "\n" : "\n\n";
  return PROMPT_V4 + separator + "Описание ниши\n" + lines.join("\n");
}

function syncType() {
  const active = type.value === "custom";
  document.querySelector("#custom-wrap").hidden = !active;
  custom.disabled = !active;
}

function readStorage(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function saveDraft() {
  const fields = Object.fromEntries(draftFields.map((name) => [name, form.elements.namedItem(name).value]));
  const hasDraft = Object.values(fields).some((entry) => entry.trim());
  const saved = writeStorage(draftKey, hasDraft ? JSON.stringify({fields, current, loadedCase}) : null);
  draftStatus.textContent = saved
    ? (hasDraft ? "Черновик сохранён в браузере" : "Черновик хранится в браузере")
    : "Локальное сохранение недоступно";
}

function syncProgress() {
  const filled = Object.keys(labels).filter(briefValue).length;
  progress.value = filled;
  progressValue.textContent = filled + " из " + progress.max;
}

function updateStep(step) {
  panels[current].hidden = true;
  steps[current].removeAttribute("aria-current");
  current = step;
  panels[current].hidden = false;
  steps[current].setAttribute("aria-current", "step");
  steps[current].append(stepMarker);
  document.querySelector("#step-position").textContent = "Шаг " + (step + 1) + " из " + panels.length;
  back.hidden = step === 0;
  next.hidden = step >= finalStep - 1;
  generate.hidden = step === finalStep;
}

function showStep(step, {animate = true, focus = true, save = true} = {}) {
  transition?.skipTransition();
  transition = null;
  const previous = current;
  const canAnimate = animate && !reducedMotion.matches && previous !== step;
  const update = () => {
    updateStep(step);
    if (focus) {
      panels[step].querySelector("h3").focus({preventScroll: true});
      if (step === finalStep) panels[step].scrollIntoView({block: "nearest"});
    }
    if (save) saveDraft();
  };
  if (canAnimate && document.startViewTransition && step === finalStep) {
    const active = document.startViewTransition(() => {
      if (transition === active) update();
    });
    transition = active;
    active.ready.catch(() => {});
    active.finished.finally(() => {
      if (transition === active) transition = null;
    });
    return;
  }
  const flipState = canAnimate ? window.Flip?.getState(stepMarker) : null;
  update();
  if (flipState) window.Flip.from(flipState, {duration: .25, ease: "power2.out"});
}

function requireDescription() {
  if (value("description")) return true;
  showStep(0, {animate: false, focus: false});
  description.setCustomValidity("Добавьте описание проекта.");
  description.setAttribute("aria-invalid", "true");
  description.reportValidity();
  return false;
}

function showResult(text, message) {
  result.value = text;
  copy.disabled = download.disabled = !text;
  status.textContent = message;
  showStrategy.hidden = !text || !loadedCase;
}

function generateResult(options) {
  if (!requireDescription()) return;
  showResult(buildPrompt(), "Промпт готов.");
  showStep(finalStep, options);
}

function readDraft() {
  try {
    const draft = JSON.parse(readStorage(draftKey));
    if (!draft?.fields) return;
    for (const name of draftFields) {
      if (typeof draft.fields[name] === "string") form.elements.namedItem(name).value = draft.fields[name];
    }
    loadedCase = Object.hasOwn(DEMOS, draft.loadedCase) ? draft.loadedCase : null;
    // Migrate only the exact old preset. Keep user-edited descriptions intact.
    if (loadedCase && description.value === DEMOS[loadedCase].originalBrief) {
      description.value = DEMOS[loadedCase].fields.description;
      draft.fields.description = description.value;
      writeStorage(draftKey, JSON.stringify(draft));
    }
    const step = Number.isInteger(draft.current) && panels[draft.current] ? draft.current : 0;
    if (step === finalStep && value("description")) generateResult({animate: false, focus: false, save: false});
    else showStep(step === finalStep ? 0 : step, {animate: false, focus: false, save: false});
    draftStatus.textContent = "Черновик восстановлен";
  } catch {
    // An unreadable draft should never stop the editor.
  }
}

function clearDescriptionError() {
  description.setCustomValidity("");
  description.removeAttribute("aria-invalid");
}

form.addEventListener("input", () => {
  clearDescriptionError();
  syncType();
  syncProgress();
  saveDraft();
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  generateResult();
});

function goToStep(step) {
  if (step === finalStep) generateResult();
  else if (step === 0 || requireDescription()) showStep(step);
}

steps.forEach((button, index) => button.addEventListener("click", () => goToStep(index)));
back.addEventListener("click", () => showStep(current - 1));
next.addEventListener("click", () => goToStep(current + 1));
document.querySelector("#clear").addEventListener("click", () => {
  form.reset();
  loadedCase = null;
  clearDescriptionError();
  syncType();
  syncProgress();
  showResult("", "");
  showStep(0, {animate: false});
  editorStatus.textContent = "Форма и черновик очищены.";
});

copy.addEventListener("click", async () => {
  if (!result.value) return;
  try {
    await navigator.clipboard.writeText(result.value);
    status.textContent = "Промпт скопирован.";
  } catch {
    result.focus();
    result.select();
    const copied = typeof document.execCommand === "function" && document.execCommand("copy");
    status.textContent = copied ? "Промпт скопирован." : "Текст выделен. Скопируйте его с клавиатуры или скачайте TXT.";
  }
});

download.addEventListener("click", () => {
  if (!result.value) return;
  const file = new Blob([result.value], {type: "text/plain;charset=utf-8"});
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = "strategy-prompt-v4.txt";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  status.textContent = "TXT подготовлен к скачиванию.";
});

function renderStrategyText(text, parent) {
  for (const [index, piece] of text.split(/\*\*/).entries()) {
    if (index % 2 === 0) parent.append(document.createTextNode(piece));
    else {
      const strong = document.createElement("strong");
      strong.textContent = piece;
      parent.append(strong);
    }
  }
}

function selectCase(id) {
  selectedCase = id;
  const demo = DEMOS[id];
  caseButtons.forEach((button) => button.setAttribute("aria-pressed", String(button.dataset.case === id)));
  document.querySelector("#case-brief").textContent = demo.originalBrief;
  strategyTitle.textContent = demo.fields.name;
  const source = document.querySelector("#strategy-source");
  source.href = "https://github.com/kubsu-ai-student/promotion-prompt-benchmark/blob/main/" + demo.source;
  source.textContent = "Ответ " + demo.record + " ↗";
  const sections = demo.response.split(/(?:^|\n)#{2,3} ([1-6])\. ([^\n]+)\n/).slice(1);
  strategySections.replaceChildren();
  for (let index = 0; index < sections.length; index += 3) {
    const [number, title, text] = sections.slice(index, index + 3);
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    const order = document.createElement("span");
    order.textContent = number.padStart(2, "0");
    order.setAttribute("aria-hidden", "true");
    summary.append(order, document.createTextNode(title));
    const content = document.createElement("div");
    content.className = "strategy-text";
    renderStrategyText(text.trim(), content);
    details.append(summary, content);
    details.open = index === 0;
    strategySections.append(details);
  }
  window.ScrollTrigger?.refresh();
}

caseButtons.forEach((button) => button.addEventListener("click", () => selectCase(button.dataset.case)));
document.querySelector("#load-case").addEventListener("click", () => {
  form.reset();
  loadedCase = selectedCase;
  for (const [name, content] of Object.entries(DEMOS[selectedCase].fields)) {
    form.elements.namedItem(name).value = content;
  }
  clearDescriptionError();
  syncType();
  syncProgress();
  showResult("", "");
  showStep(0, {animate: false});
  editorStatus.textContent = "Демонстрационный бриф заполнен.";
  document.querySelector("#builder").scrollIntoView({block: "start"});
});

showStrategy.addEventListener("click", () => {
  selectCase(loadedCase);
  strategyTitle.focus({preventScroll: true});
});

const theme = document.querySelector("#theme");
function applyTheme(value) {
  document.documentElement.dataset.theme = value;
  theme.setAttribute("aria-label", value === "dark" ? "Включить светлую тему" : "Включить тёмную тему");
}
theme.addEventListener("click", () => {
  const value = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(value);
  writeStorage(themeKey, value);
});

applyTheme(readStorage(themeKey) === "light" ? "light" : "dark");
readDraft();
syncType();
syncProgress();
selectCase(loadedCase || selectedCase);
