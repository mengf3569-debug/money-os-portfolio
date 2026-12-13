const chapters = [
  { id: "cover", num: "01", title: "封面", note: "作品集入口" },
  { id: "workflow", num: "02", title: "AI Native 工作流", note: "从 PRD 到可行性验证" },
  { id: "tree", num: "03", title: "资产库结构", note: "Money OS 信息架构" },
  { id: "color", num: "04", title: "颜色分层", note: "基础、语义、组件 token" },
  { id: "type", num: "05", title: "圆角与字号", note: "只保留基础 token" },
  { id: "library", num: "06", title: "组件库搭建", note: "样式、交互、自验证" },
  { id: "illustration", num: "07", title: "插画流程", note: "手绘到可复用提示词" },
  { id: "plates", num: "08", title: "插画成果", note: "欢迎、失败、连接账户" },
  { id: "skills", num: "09", title: "skill.md", note: "变体、图标、动效" },
  { id: "experience", num: "10", title: "关键体验", note: "自然语言生成的高保真界面" },
  { id: "open", num: "11", title: "开放内容", note: "规范站、Storybook、代码仓", link: "https://github.com/mengf3569-debug/MoneyOS" },
  { id: "rewrite", num: "12", title: "AI 改稿", note: "在画板里直接改组件样式", video: "boards/12.mov" }
];

const rail = document.querySelector("#rail");
const story = document.querySelector("#story");
const now = document.querySelector("#now");
const meter = document.querySelector("#meter");
const zoom = document.querySelector("#zoom");
const zoomImg = document.querySelector("#zoom-img");
const zoomClose = document.querySelector("#zoom-close");

let activeId = chapters[0].id;
let ticking = false;
let hashTimer = 0;

for (const chapter of chapters) {
  const link = document.createElement("a");
  link.href = `#${chapter.id}`;
  link.dataset.label = chapter.title;
  link.textContent = chapter.num;
  link.addEventListener("click", (event) => {
    event.preventDefault();
    goTo(chapter.id);
  });
  rail.append(link);

  const section = document.createElement("section");
  section.className = "chapter";
  section.id = chapter.id;

  const figure = document.createElement("figure");
  figure.className = "board";
  if (chapter.video) {
    const video = document.createElement("video");
    video.className = "board-video";
    video.src = chapter.video;
    video.controls = true;
    video.playsInline = true;
    video.muted = true;
    video.loop = true;
    video.preload = "metadata";
    video.poster = `boards/${chapter.num}.png?v=2`;
    video.setAttribute("aria-label", `${chapter.num} ${chapter.title}`);
    figure.append(video);
    chapter.media = video;
  } else {
    const opener = document.createElement("button");
    opener.type = "button";
    opener.className = "board-open";
    opener.setAttribute("aria-label", `放大${chapter.title}`);
    const img = document.createElement("img");
    img.src = `boards/${chapter.num}.png?v=2`;
    img.alt = "";
    opener.append(img);
    opener.addEventListener("click", () => openZoom(img, `${chapter.num} ${chapter.title}`));
    figure.append(opener);
  }

  section.append(figure);

  if (chapter.link) {
    const extra = document.createElement("p");
    extra.className = "extra";
    const anchor = document.createElement("a");
    anchor.href = chapter.link;
    anchor.target = "_blank";
    anchor.rel = "noreferrer";
    anchor.textContent = chapter.link;
    extra.append("代码仓 ", anchor);
    section.append(extra);
  }

  story.append(section);
}

function setActive(id) {
  if (id === activeId) return;
  activeId = id;
  const chapter = chapters.find((item) => item.id === id);
  now.textContent = `${chapter.num} ${chapter.title}`;
  document.title = `${chapter.title} · Money OS`;
  for (const link of rail.querySelectorAll("a")) {
    const current = link.getAttribute("href") === `#${id}`;
    if (current) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
  const currentLink = rail.querySelector(`[href="#${id}"]`);
  if (currentLink && rail.scrollWidth > rail.clientWidth + 4) {
    currentLink.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  for (const chapter of chapters) {
    if (!chapter.media) continue;
    if (chapter.id === id) chapter.media.play().catch(() => {});
    else chapter.media.pause();
  }
}

let pendingId = null;
let pendingTimer = 0;

function alignedTop() {
  const horizontal = getComputedStyle(rail).flexDirection === "row";
  return horizontal ? 112 : 72;
}

function jumpTo(id, smooth) {
  const root = document.documentElement;
  if (!smooth) root.style.scrollBehavior = "auto";
  document.getElementById(id)?.scrollIntoView({ block: "start", behavior: smooth ? "smooth" : "auto" });
  if (!smooth) root.style.scrollBehavior = "";
}

function goTo(id) {
  pendingId = id;
  clearTimeout(pendingTimer);
  pendingTimer = setTimeout(() => { pendingId = null; }, 1200);
  jumpTo(id, true);
  history.replaceState(null, "", `#${id}`);
  setActive(id);
}

function updateFromScroll() {
  ticking = false;
  if (zoom.open) return;
  const line = alignedTop() + 24;
  if (pendingId) {
    const pendingTop = document.getElementById(pendingId).getBoundingClientRect().top;
    if (Math.abs(pendingTop - alignedTop()) > 48) return;
    pendingId = null;
  }
  let current = chapters[0].id;
  for (const chapter of chapters) {
    const top = document.getElementById(chapter.id).getBoundingClientRect().top;
    if (top <= line) current = chapter.id;
  }
  setActive(current);
  const max = document.documentElement.scrollHeight - window.innerHeight;
  meter.style.width = `${max > 0 ? (window.scrollY / max) * 100 : 0}%`;
  clearTimeout(hashTimer);
  hashTimer = setTimeout(() => {
    const nextHash = `#${activeId}`;
    if (location.hash !== nextHash) history.replaceState(null, "", nextHash);
  }, 180);
}

function openZoom(img, label) {
  zoomImg.src = img.src;
  zoomImg.alt = label;
  zoom.showModal();
}

zoomClose.addEventListener("click", () => zoom.close());
zoom.addEventListener("click", (event) => {
  if (event.target === zoom) zoom.close();
});

window.addEventListener("scroll", () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(updateFromScroll);
}, { passive: true });

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && zoom.open) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const index = chapters.findIndex((item) => item.id === activeId);
  if (event.key === "ArrowDown" || event.key === "j") {
    event.preventDefault();
    goTo(chapters[Math.min(chapters.length - 1, index + 1)].id);
  }
  if (event.key === "ArrowUp" || event.key === "k") {
    event.preventDefault();
    goTo(chapters[Math.max(0, index - 1)].id);
  }
});

const start = chapters.some((item) => item.id === location.hash.slice(1))
  ? location.hash.slice(1)
  : chapters[0].id;
jumpTo(start, false);
setActive(start);
requestAnimationFrame(updateFromScroll);
