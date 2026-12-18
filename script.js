let data;
let matches = new Map();
let selectedLeft = null;
let selectedRight = null;
let meaningsVisible = true;
let participlesVisible = true;
let sentenceItems = [];

const $ = (id) => document.getElementById(id);
const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
const presentForm = (v) => v.forms.present_simple;

async function init() {
  try {
    const response = await fetch("./data.json");
    if (!response.ok) throw new Error("Could not load data.json");
    data = await response.json();
    renderVocabulary();
    newMatchingRound();
    newSentenceRound();
  } catch (error) {
    document.querySelector("main").innerHTML =
      `<section class="panel"><h2>Data could not be loaded</h2><p>Please make sure data.json is in the same folder as index.html, and open the site through a local web server or online hosting.</p><p>${error.message}</p></section>`;
  }
}

function renderVocabulary() {
  $("present-list").innerHTML = data.verbs.map(v => `<div class="list-item">${presentForm(v)}</div>`).join("");
  $("meaning-list").innerHTML = data.verbs.map(v => `<div class="list-item meaning">${v.meaning}</div>`).join("");
  $("present-list-two").innerHTML = data.verbs.map(v => `<div class="list-item">${presentForm(v)}</div>`).join("");
  $("participle-list").innerHTML = data.verbs.map(v => `<div class="list-item">${v.forms.past_participle}</div>`).join("");
  updateVisibility();
}

function updateVisibility() {
  $("meaning-list").classList.toggle("hidden-meaning", !meaningsVisible);
  $("toggle-meanings").textContent = meaningsVisible ? "Hide meanings" : "Show meanings";
  $("participle-list").classList.toggle("hidden-meaning", !participlesVisible);
  $("toggle-participles").textContent = participlesVisible ? "Hide meanings" : "Show meanings";
}

$("toggle-meanings").addEventListener("click", () => { meaningsVisible = !meaningsVisible; updateVisibility(); });
$("toggle-participles").addEventListener("click", () => { participlesVisible = !participlesVisible; updateVisibility(); });

function newMatchingRound() {
  matches.clear(); selectedLeft = null; selectedRight = null;
  const left = shuffle(data.verbs);
  const right = shuffle(data.verbs);
  $("match-left").innerHTML = left.map(v => `<button class="match-item" type="button" data-id="${v.verb}" data-side="left">${presentForm(v)}</button>`).join("");
  $("match-right").innerHTML = right.map(v => `<button class="match-item" type="button" data-id="${v.verb}" data-side="right">${v.forms.past_participle}</button>`).join("");
  $("match-status").textContent = "Choose a verb to begin.";
  $("match-status").className = "feedback";
  $("match-lines").innerHTML = "";
  $("match-left").querySelectorAll("button").forEach(b => b.addEventListener("click", () => selectMatch(b)));
  $("match-right").querySelectorAll("button").forEach(b => b.addEventListener("click", () => selectMatch(b)));
}

function selectMatch(button) {
  const side = button.dataset.side;
  const id = button.dataset.id;
  if (side === "left") {
    selectedLeft = id;
    $("match-left").querySelectorAll("button").forEach(b => b.classList.toggle("selected", b === button));
  } else {
    selectedRight = id;
    $("match-right").querySelectorAll("button").forEach(b => b.classList.toggle("selected", b === button));
  }
  if (selectedLeft && selectedRight) {
    matches.set(selectedLeft, selectedRight);
    selectedLeft = null; selectedRight = null;
    $("match-left").querySelectorAll("button").forEach(b => b.classList.remove("selected"));
    $("match-right").querySelectorAll("button").forEach(b => b.classList.remove("selected"));
    drawMatchLines();
    $("match-status").textContent = "Pair selected. Continue matching or check your answers.";
    $("match-status").className = "feedback";
  }
}

function drawMatchLines() {
  const svg = $("match-lines");
  const board = document.querySelector(".matching-board").getBoundingClientRect();
  svg.setAttribute("viewBox", `0 0 ${svg.clientWidth} ${svg.clientHeight}`);
  svg.innerHTML = "";
  for (const [leftId, rightId] of matches) {
    const left = [...$("match-left").querySelectorAll("button")].find(b => b.dataset.id === leftId);
    const right = [...$("match-right").querySelectorAll("button")].find(b => b.dataset.id === rightId);
    if (!left || !right) continue;
    const a = left.getBoundingClientRect(), b = right.getBoundingClientRect();
    const x1 = a.right - board.left, y1 = a.top + a.height / 2 - board.top;
    const x2 = b.left - board.left, y2 = b.top + b.height / 2 - board.top;
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", `M ${x1} ${y1} C ${x1 + 40} ${y1}, ${x2 - 40} ${y2}, ${x2} ${y2}`);
    path.setAttribute("class", "match-line");
    path.dataset.left = leftId;
    svg.appendChild(path);
  }
}

function checkMatches() {
  if (matches.size !== data.verbs.length) {
    $("match-status").textContent = `You have matched ${matches.size} of ${data.verbs.length} pairs. Finish all pairs first.`;
    $("match-status").className = "feedback bad";
    return;
  }
  let score = 0;
  for (const [left, right] of matches) if (left === right) score++;
  $("match-left").querySelectorAll("button").forEach(b => b.classList.toggle(b.dataset.id === matches.get(b.dataset.id) ? "correct" : "incorrect", true));
  $("match-right").querySelectorAll("button").forEach(b => {
    const pair = [...matches].find(([, r]) => r === b.dataset.id);
    b.classList.add(pair && pair[0] === b.dataset.id ? "correct" : "incorrect");
  });
  $("match-status").textContent = `You got ${score} out of ${data.verbs.length} pairs correct.`;
  $("match-status").className = score === data.verbs.length ? "feedback good" : "feedback bad";
  drawMatchLines();
  const lines = svgLines();
  lines.forEach(line => line.classList.add(matches.get(line.dataset.left) === line.dataset.left ? "correct" : "incorrect"));
}
function svgLines() { return [...$("match-lines").querySelectorAll("path")]; }

$("new-round").addEventListener("click", newMatchingRound);
$("check-matches").addEventListener("click", checkMatches);
window.addEventListener("resize", () => { if (data) drawMatchLines(); });

function newSentenceRound() {
  sentenceItems = [];
  data.verbs.forEach(v => {
    ["present_simple", "simple_past"].forEach(tense => {
      ["active_voice", "passive_voice"].forEach(voice => {
        const item = v.sentences[tense][voice];
        sentenceItems.push({ sentence: item.sentence, translation: item.translation, passive: voice === "passive_voice" });
      });
    });
  });
  sentenceItems = shuffle(sentenceItems);
  $("sentence-list").innerHTML = sentenceItems.map((item, i) =>
    `<label class="sentence-option" data-index="${i}"><input type="checkbox" value="${i}"><span>${item.sentence}</span></label>`
  ).join("");
  $("sentence-status").textContent = "";
  $("sentence-status").className = "feedback";
  $("sentence-list").querySelectorAll("label").forEach(label => label.classList.remove("correct-choice", "wrong-choice"));
}

function checkSentences() {
  const labels = [...$("sentence-list").querySelectorAll("label")];
  let correct = 0;
  labels.forEach((label, i) => {
    const chosen = label.querySelector("input").checked;
    const answer = sentenceItems[i].passive;
    label.classList.remove("correct-choice", "wrong-choice");
    if (chosen === answer) {
      correct++;
      if (answer) label.classList.add("correct-choice");
    } else {
      label.classList.add("wrong-choice");
    }
  });
  const totalPassive = sentenceItems.filter(x => x.passive).length;
  $("sentence-status").textContent = `You got ${correct} out of ${sentenceItems.length} sentences correct. There are ${totalPassive} passive voice sentences.`;
  $("sentence-status").className = correct === sentenceItems.length ? "feedback good" : "feedback bad";
}
$("check-sentences").addEventListener("click", checkSentences);

init();
