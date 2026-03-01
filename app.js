const SUPPORTED_LANGS = ["uk","ru","en","ka"];

const $ = (s)=>document.querySelector(s);
const $$ = (s)=>[...document.querySelectorAll(s)];

function escapeHtml(str){
  return String(str ?? "")
    .replaceAll("&","&amp;")
    .replaceAll("<","&lt;")
    .replaceAll(">","&gt;")
    .replaceAll('"',"&quot;")
    .replaceAll("'","&#039;");
}
function getQueryLang(){
  const p = new URLSearchParams(location.search);
  const l = (p.get("lang") || "").toLowerCase();
  if (!l) return null;
  if (l === "ua") return "uk";
  return SUPPORTED_LANGS.includes(l) ? l : null;
}
function pick(obj, lang, fb){
  if (!obj) return "";
  return obj[lang] ?? obj[fb] ?? "";
}
function buildTelegramUrl(username, text){
  const base = `https://t.me/${username}`;
  const u = new URL(base);
  if (text && text.trim()) u.searchParams.set("text", text);
  return u.toString();
}

/* Smooth scroll */
document.addEventListener("click",(e)=>{
  const a = e.target.closest("[data-scroll]");
  if (!a) return;
  const href = a.getAttribute("href");
  if (!href || !href.startsWith("#")) return;
  const t = document.querySelector(href);
  if (!t) return;
  e.preventDefault();
  t.scrollIntoView({behavior:"smooth", block:"start"});
});

/* Modal */
const modal = {
  el:null, title:null, body:null,
  open(title, bullets=[]){
    this.title.textContent = title || "";
    this.body.innerHTML = bullets?.length
      ? `<ul>${bullets.map(b=>`<li>${escapeHtml(b)}</li>`).join("")}</ul>`
      : "";
    this.el.classList.add("is-open");
    this.el.setAttribute("aria-hidden","false");
    document.body.style.overflow = "hidden";
  },
  close(){
    this.el.classList.remove("is-open");
    this.el.setAttribute("aria-hidden","true");
    document.body.style.overflow = "";
  }
};

function setupModal(){
  modal.el = $("#modal");
  modal.title = $("#modalTitle");
  modal.body = $("#modalBody");

  document.addEventListener("click",(e)=>{
    if (e.target.closest("[data-modal-close]")) modal.close();
  });
  document.addEventListener("keydown",(e)=>{
    if (e.key === "Escape") modal.close();
  });
}

async function loadContent(){
  const res = await fetch("./content.json", { cache:"no-store" });
  if (!res.ok) throw new Error("Cannot load content.json");
  return res.json();
}

function setLangButtons(lang){
  $$(".lang__btn").forEach(b=>b.classList.toggle("is-active", b.dataset.lang === lang));
}

function renderHighlight(data, lang, fb){
  const hl = data.highlight;
  const elTitle = $("#hlTitle");
  const elText = $("#hlText");
  const elChips = $("#hlChips");
  if (!hl || !elTitle || !elText || !elChips) return;

  elTitle.textContent = pick(hl.title, lang, fb);
  elText.textContent = pick(hl.text, lang, fb);

  const chips = hl.chips?.[lang] ?? hl.chips?.[fb] ?? [];
  elChips.innerHTML = chips.map(t=>`<span class="chip">${escapeHtml(t)}</span>`).join("");
}

function renderImportantNote(data, lang, fb){
  const note = data.importantServiceNote;
  const t = $("#noteTitle");
  const p = $("#noteText");
  const box = $("#servicesNote");
  if (!box || !t || !p || !note) return;

  t.textContent = pick(note.title, lang, fb);
  p.textContent = pick(note.text, lang, fb);
}

function renderAll(data, lang){
  const fb = data.defaultLang || "uk";
  document.documentElement.lang = lang;
  setLangButtons(lang);

  // Brand
  $("#brandName").textContent = pick(data.brand.name, lang, fb);
  $("#brandNameFooter").textContent = pick(data.brand.name, lang, fb);

  // Nav
  $("#navJobs").textContent = pick(data.ui.navJobs, lang, fb);
  $("#navServices").textContent = pick(data.ui.navServices, lang, fb);
  $("#navAbout").textContent = pick(data.ui.navAbout, lang, fb);

  $("#footerLinkJobs").textContent = pick(data.ui.navJobs, lang, fb);
  $("#footerLinkServices").textContent = pick(data.ui.navServices, lang, fb);
  $("#footerLinkAbout").textContent = pick(data.ui.navAbout, lang, fb);

  // Hero
  $("#heroTitle").textContent = pick(data.hero.title, lang, fb);
  $("#heroSubtitle").textContent = pick(data.hero.subtitle, lang, fb);
  $("#heroBtnJobs").textContent = pick(data.ui.ctaJobs, lang, fb);
  $("#heroBtnServices").textContent = pick(data.ui.ctaServices, lang, fb);

  const chips = data.hero.chips?.[lang] ?? data.hero.chips?.[fb] ?? [];
  $("#heroChips").innerHTML = chips.map(t=>`<span class="chip">${escapeHtml(t)}</span>`).join("");

  $("#heroImage").src = data.hero.image || "";

  // Highlight under hero
  renderHighlight(data, lang, fb);

  // Jobs
  $("#jobsTitle").textContent = pick(data.ui.jobsTitle, lang, fb);
  $("#jobsSubtitle").textContent = pick(data.ui.jobsSubtitle, lang, fb);

  const jobsGrid = $("#jobsGrid");
  jobsGrid.innerHTML = "";

  (data.jobs || []).forEach((job)=>{
    const title = pick(job.title, lang, fb);
    const location = pick(job.location, lang, fb);
    const desc = pick(job.short, lang, fb);
    const badges = job.badges?.[lang] ?? job.badges?.[fb] ?? [];
    const details = job.details?.[lang] ?? job.details?.[fb] ?? [];

    let salary = "";
    if (job.salary?.amount){
      const raw = String(job.salary.amount);            // "1800–2000" або "2600"
      const numbers = raw.match(/\d+/g) || [];
      const target = numbers.length ? Number(numbers[numbers.length - 1]) : 0; // беремо максимум
      const finalText = raw.replace("-", "–");          // щоб було красиво "–"

      salary = `
        <span class="salary__num" data-target="${target}" data-final="${escapeHtml(finalText)}">0</span>
        <small>${escapeHtml(job.salary.unit || "")}</small>
      `;
    }

    const icon = job.icon || "💼";
    const iconHtml = icon.includes("/")
      ? `<div class="card__icon"><img src="${escapeHtml(icon)}" alt=""></div>`
      : `<div class="card__icon"><span>${escapeHtml(icon)}</span></div>`;

    const card = document.createElement("article");
    card.className = "card reveal reveal--zoom";
    card.style.setProperty("--d", `${Math.min(jobsGrid.children.length, 10) * 80}ms`);
    card.innerHTML = `
      <div class="card__body">
        <div class="card__top">
          ${iconHtml}
          <div>
            <h3 class="card__title">${escapeHtml(title)}</h3>
            <div class="card__meta">${escapeHtml(location)}</div>
          </div>
        </div>

        ${salary ? `<div class="salary">${salary}</div>` : ""}

        <div class="badges">
          ${badges.map(b=>`<span class="badge">${escapeHtml(b)}</span>`).join("")}
        </div>

        <p class="card__desc">${escapeHtml(desc)}</p>
      </div>

      <div class="card__footer">
        <button class="btn btn--primary small jsJobTg" type="button">${escapeHtml(pick(data.ui.btnApply, lang, fb))}</button>
      </div>
    `;

    card.querySelector(".jsJobTg").addEventListener("click", ()=>{
      const tpl = pick(data.messages.job, lang, fb);
      const msg = tpl.replace("{title}", title);
      window.open(buildTelegramUrl(data.telegramUsername, msg), "_blank", "noopener,noreferrer");
    });

    
    jobsGrid.appendChild(card);
  });

  // Services
  $("#servicesTitle").textContent = pick(data.ui.servicesTitle, lang, fb);
  $("#servicesSubtitle").textContent = pick(data.ui.servicesSubtitle, lang, fb);

  const srvGrid = $("#servicesGrid");
  srvGrid.innerHTML = "";

  (data.services || []).forEach((srv)=>{
    const title = pick(srv.title, lang, fb);
    const desc = pick(srv.short, lang, fb);
    const badges = srv.badges?.[lang] ?? srv.badges?.[fb] ?? [];
    const details = srv.details?.[lang] ?? srv.details?.[fb] ?? [];

    const icon = srv.icon || "🧩";
    const iconHtml = icon.includes("/")
      ? `<div class="card__icon"><img src="${escapeHtml(icon)}" alt=""></div>`
      : `<div class="card__icon"><span>${escapeHtml(icon)}</span></div>`;

    const primaryLabel = srv.ctaKey === "contact"
      ? pick(data.ui.btnContact, lang, fb)
      : pick(data.ui.btnService, lang, fb);

    const card = document.createElement("article");
    card.className = "card reveal reveal--zoom";
    card.style.setProperty("--d", `${Math.min(srvGrid.children.length, 10) * 80}ms`);
    card.innerHTML = `
      <div class="card__body">
        <div class="card__top">
          ${iconHtml}
          <div>
            <h3 class="card__title">${escapeHtml(title)}</h3>
            <div class="card__meta">${escapeHtml(pick(data.ui.servicesMeta, lang, fb))}</div>
          </div>
        </div>

        <div class="badges">
          ${badges.map(b=>`<span class="badge">${escapeHtml(b)}</span>`).join("")}
        </div>

        <p class="card__desc">${escapeHtml(desc)}</p>
      </div>

      <div class="card__footer">
        <button class="btn btn--primary small jsSrvTg" type="button">${escapeHtml(primaryLabel)}</button>
     
      </div>
    `;

    card.querySelector(".jsSrvTg").addEventListener("click", ()=>{
      const tpl = pick(data.messages.service, lang, fb);
      const msg = tpl.replace("{title}", title);
      window.open(buildTelegramUrl(data.telegramUsername, msg), "_blank", "noopener,noreferrer");
    });

   
    srvGrid.appendChild(card);
  });

  // Important note under services
  renderImportantNote(data, lang, fb);

  // About
  $("#aboutTitle").textContent = pick(data.ui.aboutTitle, lang, fb);
  $("#aboutText").textContent = pick(data.ui.aboutText, lang, fb);

  const blocks = $("#blocksGrid");
  blocks.innerHTML = "";

  (data.blocks || []).forEach((b)=>{
    const title = pick(b.title, lang, fb);
    const text = pick(b.text, lang, fb);
    const icon = b.icon || "✨";

    const iconHtml = icon.includes("/")
      ? `<span class="block__icon"><img src="${escapeHtml(icon)}" alt=""></span>`
      : `<span class="block__icon"><span>${escapeHtml(icon)}</span></span>`;

    const el = document.createElement("div");
    el.className = "block reveal reveal--left";
    el.style.setProperty("--d", `${Math.min(blocks.children.length, 10) * 80}ms`);
    el.innerHTML = `
      <div class="block__row">
        ${iconHtml}
        <div>
          <h3 class="block__h">${escapeHtml(title)}</h3>
          <p class="block__p">${escapeHtml(text)}</p>
        </div>
      </div>
    `;
    blocks.appendChild(el);
  });

  // Footer
  $("#footerNote").textContent = pick(data.ui.footerNote, lang, fb);
  $("#footerCopy").textContent = pick(data.ui.footerCopy, lang, fb);

  const phone = data.contacts?.phone || "";
  const email = data.contacts?.email || "";
  const tg = data.telegramUsername ? `https://t.me/${data.telegramUsername}` : "#";

  $("#footerPhone").textContent = phone || "";
  $("#footerPhone").href = phone ? `tel:${phone.replace(/\s|\(|\)|-/g,"")}` : "#";

  $("#footerEmail").textContent = email || "";
  $("#footerEmail").href = email ? `mailto:${email}` : "#";

  $("#footerTelegram").href = tg;

  $("#modalCloseBtn").textContent = pick(data.ui.modalClose, lang, fb);
  setupReveal();
  setupCountUp();
}

function pickInitialLang(data){
  const fb = data.defaultLang || "uk";
  const q = getQueryLang();
  const saved = localStorage.getItem("lang");
  const browser = (navigator.language || fb).slice(0,2).toLowerCase();
  const map = { uk:"uk", ru:"ru", en:"en", ka:"ka" };

  return (
    (q && SUPPORTED_LANGS.includes(q) ? q : null) ||
    (saved && SUPPORTED_LANGS.includes(saved) ? saved : null) ||
    (map[browser] && SUPPORTED_LANGS.includes(map[browser]) ? map[browser] : null) ||
    fb
  );
}
function setupReveal(){
  const els = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window) || !els.length){
    els.forEach(el => el.classList.add("is-visible"));
    return;
  }

  const io = new IntersectionObserver((entries)=>{
    entries.forEach((entry)=>{
      if (entry.isIntersecting){
        entry.target.classList.add("is-visible");
        io.unobserve(entry.target); // один раз
      }
    });
  }, { threshold: 0.12 });

  els.forEach(el => io.observe(el));
}

function addRevealToDynamicCards(){
  // jobs / services / blocks додаються через JS — навішаємо їм reveal + затримку
  ["#jobsGrid .card", "#servicesGrid .card", "#blocksGrid .block"].forEach((selector)=>{
    const list = document.querySelectorAll(selector);
    list.forEach((el, i)=>{
      el.classList.add("reveal");
      el.style.setProperty("--d", `${Math.min(i, 8) * 80}ms`);
    });
  });
}
function setupCountUp(){
  const nums = document.querySelectorAll(".salary__num[data-target]");
  if (!nums.length) return;

  const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (prefersReduced){
    nums.forEach(el=>{
      el.textContent = el.dataset.final || el.textContent;
      el.removeAttribute("data-target");
    });
    return;
  }

  const easeOutCubic = (t)=>1-Math.pow(1-t,3);

  const animateOne = (el)=>{
    const target = Number(el.dataset.target || 0);
    const finalText = el.dataset.final || String(target);
    const duration = 900;
    const start = performance.now();

    const tick = (now)=>{
      const p = Math.min(1, (now - start) / duration);
      const v = Math.floor(target * easeOutCubic(p));
      el.textContent = v.toLocaleString("uk-UA");

      if (p < 1) requestAnimationFrame(tick);
      else{
        el.textContent = finalText; // фінальний текст "1800–2000"
        el.removeAttribute("data-target");
      }
    };
    requestAnimationFrame(tick);
  };

  if (!("IntersectionObserver" in window)){
    nums.forEach(animateOne);
    return;
  }

  const io = new IntersectionObserver((entries)=>{
    entries.forEach(entry=>{
      if (entry.isIntersecting){
        animateOne(entry.target);
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.35 });

  nums.forEach(el=>io.observe(el));
}
(async function init(){
  setupModal();

  let data;
  try{
    data = await loadContent();
  }catch(err){
    console.error(err);
    alert("content.json не завантажився. Запусти сайт через Live Server або python http.server.");
    return;
  }

  let lang = pickInitialLang(data);

  $$(".lang__btn").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      const l = btn.dataset.lang;
      if (!SUPPORTED_LANGS.includes(l)) return;
      lang = l;
      localStorage.setItem("lang", l);
      renderAll(data, lang);
    });
  });

  renderAll(data, lang);
})();