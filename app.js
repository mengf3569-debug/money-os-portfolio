const GH_OWNER = "mengf3569-debug";
const GH_REPO = "money-os-portfolio";
const GH_BRANCH = "main";
const DRAFT_KEY = "money-os-portfolio-draft-v3";
const TOKEN_KEY = "money-os-portfolio-token";
const MAX_UPLOAD_BYTES = 40 * 1024 * 1024;

const rail = document.querySelector("#rail");
const story = document.querySelector("#story");
const tabs = document.querySelector("#tabs");
const meter = document.querySelector("#meter");
const zoom = document.querySelector("#zoom");
const zoomImg = document.querySelector("#zoom-img");
const zoomClose = document.querySelector("#zoom-close");
const editToggle = document.querySelector("#edit-toggle");
const editor = document.querySelector("#editor");
const editorClose = document.querySelector("#editor-close");
const editorStatus = document.querySelector("#editor-status");
const chapterList = document.querySelector("#chapter-list");
const siteTitleInput = document.querySelector("#site-title");
const projectNameInput = document.querySelector("#project-name");

const state = {
  content: null,
  projectId: "",
  chapters: [],
  editing: new URLSearchParams(location.search).has("edit"),
  activeId: "",
  ticking: false,
  hashTimer: 0,
  pendingId: null,
  pendingTimer: 0,
  uploads: new Map()
};

function padNum(index) {
  return String(index + 1).padStart(2, "0");
}

function slugify(title, index) {
  const base = (title || `chapter-${index + 1}`)
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
  return base || `chapter-${index + 1}`;
}

function uniqueId(title, index) {
  let id = slugify(title, index);
  const used = new Set(state.chapters.map((item) => item.id));
  if (!used.has(id)) return id;
  let n = 2;
  while (used.has(`${id}-${n}`)) n += 1;
  return `${id}-${n}`;
}

function renumber() {
  state.chapters.forEach((chapter, index) => {
    chapter.num = padNum(index);
  });
}

function currentProject() {
  return state.content?.projects?.find((item) => item.id === state.projectId) || null;
}

function syncProjectChapters() {
  const project = currentProject();
  if (project) project.chapters = state.chapters;
}

function setStatus(message, kind = "") {
  editorStatus.textContent = message || "";
  editorStatus.dataset.kind = kind;
}

function normalizeContent(raw) {
  if (raw?.projects?.length) {
    return {
      siteTitle: raw.siteTitle || "作品集",
      projects: raw.projects.map((project) => ({
        id: project.id,
        name: project.name || project.id,
        layout: project.layout === "fullpage" ? "fullpage" : "scroll",
        chapters: Array.isArray(project.chapters) ? project.chapters : []
      }))
    };
  }
  return {
    siteTitle: raw?.siteTitle || "作品集",
    projects: [
      {
        id: "about",
        name: "个人简介",
        layout: "fullpage",
        chapters: [
          {
            id: "profile",
            num: "01",
            title: "个人简介",
            note: "作品集首页",
            image: "boards/01.png",
            video: "",
            link: "",
            linkLabel: "",
            caption: ""
          }
        ]
      },
      {
        id: "money-os",
        name: "Money OS",
        layout: "scroll",
        chapters: Array.isArray(raw?.chapters) ? raw.chapters : []
      },
      {
        id: "gallery-agent",
        name: "图库agent",
        layout: "scroll",
        chapters: [
          {
            id: "intro",
            num: "01",
            title: "项目介绍",
            note: "在这里介绍图库agent",
            image: "",
            video: "",
            link: "",
            linkLabel: "",
            caption: "点击右上角「编辑」，可添加图片、视频和更多章节。"
          }
        ]
      }
    ]
  };
}

function serializeChapter(chapter) {
  return {
    id: chapter.id,
    num: chapter.num,
    title: chapter.title || "",
    note: chapter.note || "",
    image: chapter.image || "",
    video: chapter.video || "",
    link: chapter.link || "",
    linkLabel: chapter.linkLabel || "",
    caption: chapter.caption || ""
  };
}

function serializeContent() {
  syncProjectChapters();
  return {
    siteTitle: state.content.siteTitle || "作品集",
    projects: state.content.projects.map((project) => ({
      id: project.id,
      name: project.name,
      layout: project.layout === "fullpage" ? "fullpage" : "scroll",
      chapters: (project.id === state.projectId ? state.chapters : project.chapters).map(serializeChapter)
    }))
  };
}

function isFullpage() {
  return currentProject()?.layout === "fullpage";
}

function renderAboutSlide(chapter) {
  const section = document.createElement("section");
  section.className = "chapter about-chapter";
  section.id = chapter.id;

  const slide = document.createElement("article");
  slide.className = "about-slide";
  slide.setAttribute("aria-label", chapter.title || "个人简介");

  slide.innerHTML = `
    <div class="about-stage">
      <img class="about-wave" src="assets/about/hero-wave.svg" alt="" aria-hidden="true" />
      <img class="about-portrait" src="assets/about/portrait-blob.png" alt="" aria-hidden="true" />
      <div class="about-copy">
        <div class="about-block about-name-block">
          <h1 class="about-name">孟芳羽</h1>
          <p class="about-role">组件系统/C端产品设计</p>
        </div>
        <div class="about-block about-contact-block">
          <p>出生年月：2000.8</p>
          <p>联系方式：15961643608</p>
        </div>
        <div class="about-block about-work-block">
          <p class="about-heading">工作经历</p>
          <p class="about-sub">2018.9~2023.6</p>
          <p>华为 AI设计系统设计师</p>
          <p>华为 图库编辑AI产品设计师</p>
        </div>
        <div class="about-block about-edu-block">
          <p class="about-heading">教育背景</p>
          <p class="about-sub">2018.9~2023.12</p>
          <p>爱丁堡大学·硕士·插画</p>
          <p>天津大学·学士·动画</p>
        </div>
        <img class="about-wordmark" src="assets/about/portfolio-word.png" alt="Portfolio" />
      </div>
    </div>
  `;
  section.append(slide);
  return section;
}

function saveDraft() {
  const payload = {
    content: serializeContent(),
    projectId: state.projectId,
    savedAt: new Date().toISOString()
  };
  localStorage.setItem(DRAFT_KEY, JSON.stringify(payload));
  setStatus(`已暂存到本机 · ${new Date().toLocaleTimeString()}`);
}

function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function readProjectParam() {
  return new URLSearchParams(location.search).get("p") || "";
}

function writeProjectParam(projectId) {
  const url = new URL(location.href);
  if (projectId) url.searchParams.set("p", projectId);
  else url.searchParams.delete("p");
  if (state.editing) url.searchParams.set("edit", "1");
  else url.searchParams.delete("edit");
  history.replaceState(null, "", `${url.pathname}${url.search}${location.hash}`);
}

function selectProject(projectId, { resetHash = false } = {}) {
  syncProjectChapters();
  const project = state.content.projects.find((item) => item.id === projectId)
    || state.content.projects[0];
  state.projectId = project.id;
  state.chapters = project.chapters;
  state.activeId = "";
  writeProjectParam(project.id);
  if (resetHash) {
    const first = state.chapters[0]?.id || "";
    history.replaceState(null, "", `${location.pathname}${location.search}${first ? `#${first}` : ""}`);
  }
  render();
  const first = state.chapters[0]?.id;
  if (first) {
    jumpTo(first, false);
    setActive(first);
  }
}

async function loadContent() {
  const draft = loadDraft();
  if (draft?.content) {
    state.content = normalizeContent(draft.content);
  } else {
    const response = await fetch(`content.json?v=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error("无法读取 content.json");
    state.content = normalizeContent(await response.json());
  }

  const wanted = readProjectParam() || draft?.projectId || state.content.projects[0].id;
  const project = state.content.projects.find((item) => item.id === wanted) || state.content.projects[0];
  state.projectId = project.id;
  state.chapters = project.chapters;
  writeProjectParam(project.id);
}

function pageTitle(chapter) {
  const project = currentProject();
  const projectName = project?.name || "作品集";
  if (chapter?.title) return `${chapter.title} · ${projectName}`;
  return state.content.siteTitle || projectName;
}

const TAB_FLIP_COLORS = ["#9685f7", "#ffe71c", "#ff5598", "#fe2902", "#7c6ae8"];

function renderTabs() {
  tabs.replaceChildren();
  state.content.projects.forEach((project, index) => {
    const active = project.id === state.projectId;
    const dir = index % 2 === 0 ? 1 : -1;
    const flipColor = TAB_FLIP_COLORS[index % TAB_FLIP_COLORS.length];

    const item = document.createElement("div");
    item.className = "flip-box-item";
    item.style.setProperty("--dir", String(dir));
    item.style.setProperty("--flip-bg", flipColor);

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "flip-box-trigger tab";
    trigger.setAttribute("aria-current", active ? "page" : "false");
    trigger.addEventListener("click", () => {
      if (project.id === state.projectId) return;
      selectProject(project.id, { resetHash: true });
      saveDraft();
    });

    const cube = document.createElement("span");
    cube.className = "flip-box-cube";
    cube.setAttribute("aria-hidden", "true");

    const front = document.createElement("span");
    front.className = "flip-box-face flip-box-face--front";
    front.textContent = project.name;

    const flip = document.createElement("span");
    flip.className = "flip-box-face flip-box-face--flip";
    flip.textContent = project.name;

    cube.append(front, flip);
    trigger.append(cube);

    const label = document.createElement("span");
    label.className = "visually-hidden";
    label.textContent = project.name;
    trigger.append(label);

    item.append(trigger);
    tabs.append(item);
  });
}

function render() {
  document.title = pageTitle(state.chapters.find((item) => item.id === state.activeId));
  siteTitleInput.value = state.content.siteTitle || "";
  projectNameInput.value = currentProject()?.name || "";
  document.body.classList.toggle("is-editing", state.editing);
  document.body.classList.toggle("is-fullpage", isFullpage());
  editor.hidden = !state.editing;
  editToggle.textContent = state.editing ? "预览" : "编辑";
  editToggle.setAttribute("aria-pressed", String(state.editing));

  renderTabs();
  rail.replaceChildren();
  story.replaceChildren();
  chapterList.replaceChildren();
  rail.hidden = isFullpage() && !state.editing;

  if (!isFullpage() || state.editing) {
    const railDot = document.createElement("span");
    railDot.className = "rail-dot";
    railDot.setAttribute("aria-hidden", "true");
    rail.append(railDot);
  }

  state.chapters.forEach((chapter, index) => {
    chapter.media = null;

    if (!isFullpage() || state.editing) {
      const link = document.createElement("a");
      link.href = `#${chapter.id}`;
      link.textContent = chapter.title || chapter.num;
      link.title = chapter.title || chapter.num;
      link.addEventListener("click", (event) => {
        event.preventDefault();
        goTo(chapter.id);
      });
      rail.append(link);
    }

    if (isFullpage() && !state.editing) {
      story.append(renderAboutSlide(chapter));
      chapterList.append(buildChapterCard(chapter, index));
      return;
    }

    const section = document.createElement("section");
    section.className = "chapter";
    section.id = chapter.id;

    if (state.editing) {
      const head = document.createElement("div");
      head.className = "chapter-edit-head";
      head.innerHTML = `<span>${chapter.num}</span><strong>${chapter.title || "未命名章节"}</strong>`;
      section.append(head);
    }

    const figure = document.createElement("figure");
    figure.className = "board";

    if (chapter.video) {
      const video = document.createElement("video");
      video.className = "board-video";
      video.src = assetUrl(chapter.video);
      video.controls = true;
      video.playsInline = true;
      video.muted = true;
      video.loop = true;
      video.preload = "metadata";
      if (chapter.image) video.poster = assetUrl(chapter.image);
      video.setAttribute("aria-label", `${chapter.num} ${chapter.title}`);
      figure.append(video);
      chapter.media = video;
    } else if (chapter.image) {
      if (state.editing) {
        const img = document.createElement("img");
        img.src = assetUrl(chapter.image);
        img.alt = chapter.title || "";
        figure.append(img);
      } else {
        const opener = document.createElement("button");
        opener.type = "button";
        opener.className = "board-open";
        opener.setAttribute("aria-label", `放大${chapter.title}`);
        const img = document.createElement("img");
        img.src = assetUrl(chapter.image);
        img.alt = "";
        opener.append(img);
        opener.addEventListener("click", () => openZoom(img, `${chapter.num} ${chapter.title}`));
        figure.append(opener);
      }
    } else {
      const empty = document.createElement("div");
      empty.className = "board-empty";
      empty.textContent = state.editing ? "还没有图片或视频，请在右侧编辑面板添加" : "暂无内容";
      figure.append(empty);
    }

    if (chapter.caption || chapter.link) {
      const meta = document.createElement("div");
      meta.className = "board-meta";
      if (chapter.caption) {
        const caption = document.createElement("p");
        caption.className = "caption";
        caption.textContent = chapter.caption;
        meta.append(caption);
      }
      if (chapter.link) {
        const extra = document.createElement("p");
        extra.className = "extra";
        const anchor = document.createElement("a");
        anchor.href = chapter.link;
        anchor.target = "_blank";
        anchor.rel = "noreferrer";
        anchor.textContent = chapter.link;
        extra.append((chapter.linkLabel || "链接") + " ", anchor);
        meta.append(extra);
      }
      figure.append(meta);
    }

    section.append(figure);

    if (state.editing) {
      const tools = document.createElement("div");
      tools.className = "inline-tools";
      tools.innerHTML = `
        <button type="button" data-act="edit">在面板编辑</button>
        <button type="button" data-act="up">上移</button>
        <button type="button" data-act="down">下移</button>
        <button type="button" data-act="delete">删除</button>
      `;
      tools.addEventListener("click", (event) => {
        const button = event.target.closest("button");
        if (!button) return;
        const act = button.dataset.act;
        if (act === "edit") {
          document.querySelector(`[data-chapter-card="${chapter.id}"]`)?.scrollIntoView({ block: "nearest" });
        }
        if (act === "up") moveChapter(index, -1);
        if (act === "down") moveChapter(index, 1);
        if (act === "delete") removeChapter(index);
      });
      section.append(tools);
    }

    story.append(section);
    chapterList.append(buildChapterCard(chapter, index));
  });

  const start = state.chapters.some((item) => item.id === location.hash.slice(1))
    ? location.hash.slice(1)
    : state.chapters[0]?.id;
  if (typeof state.keepScrollY === "number") {
    const y = state.keepScrollY;
    state.keepScrollY = null;
    window.scrollTo(0, y);
    if (state.activeId) setActive(state.activeId);
    else if (start) setActive(start);
  } else if (start) {
    if (!document.getElementById(state.activeId)) state.activeId = "";
    setActive(start);
    if (!state.activeId || state.activeId === start) jumpTo(start, false);
  }
  requestAnimationFrame(() => {
    updateFromScroll();
    updateRailDot();
  });
}

function buildChapterCard(chapter, index) {
  const card = document.createElement("article");
  card.className = "chapter-card";
  card.dataset.chapterCard = chapter.id;

  card.innerHTML = `
    <div class="chapter-card-top">
      <strong>${chapter.num}</strong>
      <div class="chapter-card-actions">
        <button type="button" data-act="up">上移</button>
        <button type="button" data-act="down">下移</button>
        <button type="button" data-act="delete">删除</button>
      </div>
    </div>
    <label class="field"><span>标题</span><input data-field="title" type="text" /></label>
    <label class="field"><span>说明</span><input data-field="note" type="text" /></label>
    <label class="field"><span>配文</span><textarea data-field="caption" rows="2"></textarea></label>
    <label class="field"><span>链接文案</span><input data-field="linkLabel" type="text" /></label>
    <label class="field"><span>链接地址</span><input data-field="link" type="url" placeholder="https://" /></label>
    <div class="media-row">
      <label class="upload">
        <span>替换图片</span>
        <input data-upload="image" type="file" accept="image/*" />
      </label>
      <label class="upload">
        <span>替换视频</span>
        <input data-upload="video" type="file" accept="video/*" />
      </label>
      <button type="button" data-act="clear-video">去掉视频</button>
    </div>
    <p class="media-meta">${chapter.video ? `视频：${chapter.video}` : chapter.image ? `图片：${chapter.image}` : "尚未添加媒体"}</p>
  `;

  card.querySelector('[data-field="title"]').value = chapter.title || "";
  card.querySelector('[data-field="note"]').value = chapter.note || "";
  card.querySelector('[data-field="caption"]').value = chapter.caption || "";
  card.querySelector('[data-field="linkLabel"]').value = chapter.linkLabel || "";
  card.querySelector('[data-field="link"]').value = chapter.link || "";

  card.addEventListener("input", (event) => {
    const field = event.target.dataset.field;
    if (!field) return;
    chapter[field] = event.target.value;
    scheduleSoftRender();
  });

  card.addEventListener("change", async (event) => {
    const input = event.target;
    if (input.dataset.upload === "image" && input.files?.[0]) {
      await assignUpload(chapter, "image", input.files[0]);
      input.value = "";
      render();
    }
    if (input.dataset.upload === "video" && input.files?.[0]) {
      await assignUpload(chapter, "video", input.files[0]);
      input.value = "";
      render();
    }
  });

  card.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const act = button.dataset.act;
    if (act === "up") moveChapter(index, -1);
    if (act === "down") moveChapter(index, 1);
    if (act === "delete") removeChapter(index);
    if (act === "clear-video") {
      chapter.video = "";
      render();
      saveDraft();
    }
  });

  return card;
}

let softTimer = 0;
function scheduleSoftRender() {
  clearTimeout(softTimer);
  softTimer = setTimeout(() => {
    document.title = pageTitle(state.chapters.find((item) => item.id === state.activeId));
    for (const chapter of state.chapters) {
      const link = rail.querySelector(`a[href="#${chapter.id}"]`);
      if (link) {
        link.textContent = chapter.title || chapter.num;
        link.title = chapter.title || chapter.num;
      }
      const caption = document.querySelector(`#${CSS.escape(chapter.id)} .caption`);
      if (caption) caption.textContent = chapter.caption || "";
      const head = document.querySelector(`#${CSS.escape(chapter.id)} .chapter-edit-head strong`);
      if (head) head.textContent = chapter.title || "未命名章节";
    }
    saveDraft();
  }, 250);
}

async function assignUpload(chapter, kind, file) {
  if (file.size > MAX_UPLOAD_BYTES) {
    setStatus(`文件超过 ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)}MB，无法直接发布到 GitHub。请压缩后再上传。`, "error");
    return;
  }
  const ext = (file.name.split(".").pop() || (kind === "image" ? "png" : "mp4")).toLowerCase();
  const path = `boards/${state.projectId}-${chapter.id}-${kind}-${Date.now()}.${ext}`;
  const blobUrl = URL.createObjectURL(file);
  state.uploads.set(path, file);
  state.uploads.set(`preview:${path}`, blobUrl);
  chapter[kind] = path;
  setStatus(`已选择${kind === "image" ? "图片" : "视频"}：${file.name}`);
  saveDraft();
}

function assetUrl(path) {
  if (!path) return "";
  if (/^(blob:|data:|https?:)/i.test(path)) return path;
  const preview = state.uploads.get(`preview:${path}`);
  if (preview) return preview;
  return path;
}

function moveChapter(index, delta) {
  const next = index + delta;
  if (next < 0 || next >= state.chapters.length) return;
  const [item] = state.chapters.splice(index, 1);
  state.chapters.splice(next, 0, item);
  renumber();
  render();
  saveDraft();
}

function removeChapter(index) {
  const chapter = state.chapters[index];
  if (!chapter) return;
  if (!confirm(`删除章节「${chapter.title || chapter.num}」？`)) return;
  state.chapters.splice(index, 1);
  renumber();
  render();
  saveDraft();
}

function addChapter() {
  const index = state.chapters.length;
  const title = `新章节 ${index + 1}`;
  state.chapters.push({
    id: uniqueId(title, index),
    num: padNum(index),
    title,
    note: "",
    image: "",
    video: "",
    link: "",
    linkLabel: "",
    caption: ""
  });
  renumber();
  render();
  saveDraft();
  goTo(state.chapters[state.chapters.length - 1].id);
}

function setEditing(on) {
  const y = window.scrollY;
  state.editing = on;
  state.keepScrollY = y;
  writeProjectParam(state.projectId);

  editor.hidden = !on;
  document.body.classList.toggle("is-editing", on);
  editToggle.textContent = on ? "预览" : "编辑";
  editToggle.setAttribute("aria-pressed", String(on));
  if (on) {
    setStatus("已进入编辑模式：右侧（手机为底部）可改文字、图片、视频");
    editor.scrollTop = 0;
  }

  try {
    if (state.chapters.length || state.content?.projects?.length) render();
  } catch (error) {
    setStatus(`编辑面板已打开，但刷新内容失败：${error.message}`, "error");
  }
}

function updateRailDot() {
  const dot = rail.querySelector(".rail-dot");
  const currentLink = rail.querySelector(`a[aria-current="true"]`);
  if (!dot || !currentLink) {
    if (dot) dot.style.opacity = "0";
    return;
  }
  const horizontal = getComputedStyle(rail).flexDirection === "row";
  if (horizontal) {
    const x = currentLink.offsetLeft + currentLink.offsetWidth / 2 - 3;
    dot.style.transform = `translateX(${x}px)`;
  } else {
    const y = currentLink.offsetTop + currentLink.offsetHeight / 2 - 3;
    dot.style.transform = `translateY(${y}px)`;
  }
  dot.style.opacity = "1";
}

function setActive(id) {
  const chapter = state.chapters.find((item) => item.id === id);
  if (!chapter) return;
  state.activeId = id;
  document.title = pageTitle(chapter);
  for (const link of rail.querySelectorAll("a")) {
    const current = link.getAttribute("href") === `#${id}`;
    if (current) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
  const currentLink = rail.querySelector(`[href="#${id}"]`);
  if (currentLink && rail.scrollWidth > rail.clientWidth + 4) {
    currentLink.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  requestAnimationFrame(updateRailDot);
  for (const item of state.chapters) {
    if (!item.media) continue;
    if (item.id === id) item.media.play().catch(() => {});
    else item.media.pause();
  }
}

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
  state.pendingId = id;
  clearTimeout(state.pendingTimer);
  state.pendingTimer = setTimeout(() => { state.pendingId = null; }, 1200);
  jumpTo(id, true);
  history.replaceState(null, "", `#${id}`);
  setActive(id);
}

function updateFromScroll() {
  state.ticking = false;
  if (zoom.open) return;
  if (!state.chapters.length) return;
  const line = alignedTop() + 24;
  if (state.pendingId) {
    const node = document.getElementById(state.pendingId);
    if (node) {
      const pendingTop = node.getBoundingClientRect().top;
      if (Math.abs(pendingTop - alignedTop()) > 48) return;
    }
    state.pendingId = null;
  }
  let current = state.chapters[0].id;
  for (const chapter of state.chapters) {
    const node = document.getElementById(chapter.id);
    if (!node) continue;
    if (node.getBoundingClientRect().top <= line) current = chapter.id;
  }
  setActive(current);
  const max = document.documentElement.scrollHeight - window.innerHeight;
  meter.style.width = `${max > 0 ? (window.scrollY / max) * 100 : 0}%`;
  clearTimeout(state.hashTimer);
  state.hashTimer = setTimeout(() => {
    const nextHash = `#${state.activeId}`;
    if (location.hash !== nextHash) history.replaceState(null, "", nextHash);
  }, 180);
}

function openZoom(img, label) {
  zoomImg.src = img.src;
  zoomImg.alt = label;
  zoom.showModal();
}

function bytesToBase64(bytes) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

async function fileToBase64(file) {
  const buffer = await file.arrayBuffer();
  return bytesToBase64(new Uint8Array(buffer));
}

async function githubRequest(path, { method = "GET", token, body } = {}) {
  const response = await fetch(`https://api.github.com${path}`, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(body ? { "Content-Type": "application/json" } : {})
    },
    body: body ? JSON.stringify(body) : undefined
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  if (!response.ok) {
    throw new Error(data?.message || `GitHub API ${response.status}`);
  }
  return data;
}

async function putRepoFile(token, path, contentBase64, message, sha) {
  return githubRequest(`/repos/${GH_OWNER}/${GH_REPO}/contents/${path}`, {
    method: "PUT",
    token,
    body: {
      message,
      content: contentBase64,
      branch: GH_BRANCH,
      ...(sha ? { sha } : {})
    }
  });
}

async function getFileSha(token, path) {
  try {
    const data = await githubRequest(`/repos/${GH_OWNER}/${GH_REPO}/contents/${path}?ref=${GH_BRANCH}`, { token });
    return data.sha;
  } catch {
    return null;
  }
}

async function publishSite() {
  let token = localStorage.getItem(TOKEN_KEY) || "";
  if (!token) {
    token = prompt("请粘贴 GitHub Personal Access Token（需要 repo 权限）。只保存在本机浏览器。") || "";
    if (!token) {
      setStatus("已取消发布", "error");
      return;
    }
    localStorage.setItem(TOKEN_KEY, token);
  }

  try {
    setStatus("正在发布…");
    const content = serializeContent();
    const contentText = `${JSON.stringify(content, null, 2)}\n`;
    const contentSha = await getFileSha(token, "content.json");
    await putRepoFile(
      token,
      "content.json",
      btoa(unescape(encodeURIComponent(contentText))),
      "Update portfolio content",
      contentSha
    );

    for (const [path, file] of state.uploads.entries()) {
      if (path.startsWith("preview:")) continue;
      if (!(file instanceof Blob)) continue;
      setStatus(`正在上传 ${path}…`);
      const sha = await getFileSha(token, path);
      const base64 = await fileToBase64(file);
      await putRepoFile(token, path, base64, `Upload ${path}`, sha);
    }

    setStatus("发布成功。约 1 分钟后刷新公网页面即可看到更新。", "ok");
    saveDraft();
  } catch (error) {
    if (/Bad credentials|401/.test(String(error.message))) {
      localStorage.removeItem(TOKEN_KEY);
    }
    setStatus(`发布失败：${error.message}`, "error");
  }
}

zoomClose.addEventListener("click", () => zoom.close());
zoom.addEventListener("click", (event) => {
  if (event.target === zoom) zoom.close();
});

editToggle.addEventListener("click", () => setEditing(!state.editing));
editorClose.addEventListener("click", () => setEditing(false));
document.querySelector("#add-chapter").addEventListener("click", addChapter);
document.querySelector("#save-draft").addEventListener("click", saveDraft);
document.querySelector("#publish-site").addEventListener("click", publishSite);
siteTitleInput.addEventListener("input", () => {
  state.content.siteTitle = siteTitleInput.value;
  document.title = pageTitle(state.chapters.find((item) => item.id === state.activeId));
  saveDraft();
});
projectNameInput.addEventListener("input", () => {
  const project = currentProject();
  if (!project) return;
  project.name = projectNameInput.value;
  renderTabs();
  document.title = pageTitle(state.chapters.find((item) => item.id === state.activeId));
  saveDraft();
});

window.addEventListener("scroll", () => {
  if (state.ticking) return;
  state.ticking = true;
  requestAnimationFrame(updateFromScroll);
}, { passive: true });

window.addEventListener("resize", () => {
  requestAnimationFrame(updateRailDot);
});

window.addEventListener("keydown", (event) => {
  if (state.editing && event.target.matches("input, textarea")) return;
  if (event.key === "Escape" && zoom.open) return;
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const index = state.chapters.findIndex((item) => item.id === state.activeId);
  if (index < 0) return;
  if (event.key === "ArrowDown" || event.key === "j") {
    event.preventDefault();
    goTo(state.chapters[Math.min(state.chapters.length - 1, index + 1)].id);
  }
  if (event.key === "ArrowUp" || event.key === "k") {
    event.preventDefault();
    goTo(state.chapters[Math.max(0, index - 1)].id);
  }
});

loadContent()
  .then(() => {
    render();
  })
  .catch((error) => {
    story.innerHTML = `<p class="boot-error">加载失败：${error.message}</p>`;
  });
