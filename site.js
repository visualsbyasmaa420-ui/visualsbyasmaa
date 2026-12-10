// site.js - Public Portfolio Logic for Asmaa

let allCategories = [];
let allWorks = [];

document.addEventListener("DOMContentLoaded", async () => {
  document.getElementById("current-year").textContent = new Date().getFullYear();
  if (APP_CONFIG?.VOID_META?.footerCredit) {
    document.getElementById("void-credit").textContent = APP_CONFIG.VOID_META.footerCredit;
  }

  initBriefForm();
  initLightbox();

  await Promise.all([
    loadSiteSettings(),
    loadCategoriesAndWorks()
  ]);
});

// 1. تحميل إعدادات الموقع من Supabase
async function loadSiteSettings() {
  try {
    const { data, error } = await supabaseClient
      .from("site_settings")
      .select("*")
      .eq("id", 1)
      .single();

    if (error) throw error;
    if (!data) return;

    if (data.hero_subtitle) {
      document.getElementById("hero-subtitle").textContent = data.hero_subtitle;
    }
    if (data.about_text && data.about_text.trim() !== "") {
      document.getElementById("about-text").textContent = data.about_text;
    }
    if (data.contact_email) {
      const emailLink = document.getElementById("contact-email-link");
      emailLink.textContent = data.contact_email;
      emailLink.href = `mailto:${data.contact_email}`;
    }

    const socialContainer = document.getElementById("social-links");
    socialContainer.innerHTML = "";
    if (data.instagram_url) {
      socialContainer.innerHTML += `<a href="${escapeHtml(data.instagram_url)}" target="_blank" rel="noopener">Instagram</a>`;
    }
    if (data.behance_url) {
      socialContainer.innerHTML += `<a href="${escapeHtml(data.behance_url)}" target="_blank" rel="noopener">Behance</a>`;
    }
  } catch (err) {
    console.warn("Using default site settings:", err.message);
  }
}

// 2. تحميل التصنيفات والأعمال (Photography & Videos)
async function loadCategoriesAndWorks() {
  try {
    const [catRes, worksRes] = await Promise.all([
      supabaseClient.from("categories").select("*").order("sort_order", { ascending: true }),
      supabaseClient.from("works").select("*").order("sort_order", { ascending: true }).order("created_at", { ascending: false })
    ]);

    if (catRes.error) throw catRes.error;
    if (worksRes.error) throw worksRes.error;

    allCategories = catRes.data || [];
    allWorks = worksRes.data || [];

    renderFilterButtons("photography", "photo-filters");
    renderFilterButtons("videos", "video-filters");

    renderWorks("photography", "all");
    renderWorks("videos", "all");
  } catch (err) {
    console.error("Error loading portfolio:", err.message);
    document.getElementById("photo-grid").innerHTML = `<p class="empty-state">Unable to load photography right now.</p>`;
    document.getElementById("video-grid").innerHTML = `<p class="empty-state">Unable to load videos right now.</p>`;
  }
}

function renderFilterButtons(sectionType, containerId) {
  const container = document.getElementById(containerId);
  const sectionCats = allCategories.filter(c => c.section_type === sectionType);

  sectionCats.forEach(cat => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "filter-btn";
    btn.dataset.category = cat.id;
    btn.textContent = cat.name;
    container.appendChild(btn);
  });

  container.addEventListener("click", (e) => {
    if (!e.target.classList.contains("filter-btn")) return;
    container.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
    e.target.classList.add("active");
    renderWorks(sectionType, e.target.dataset.category);
  });
}

function renderWorks(sectionType, categoryId) {
  const gridId = sectionType === "photography" ? "photo-grid" : "video-grid";
  const grid = document.getElementById(gridId);

  let items = allWorks.filter(w => w.section_type === sectionType);
  if (categoryId !== "all") {
    items = items.filter(w => w.category_id === categoryId);
  }

  if (items.length === 0) {
    grid.innerHTML = `<p class="empty-state">No ${sectionType} items published in this category yet.</p>`;
    return;
  }

  grid.innerHTML = "";
  items.forEach(item => {
    const catObj = allCategories.find(c => c.id === item.category_id);
    const catName = catObj ? catObj.name : (sectionType === "photography" ? "Photography" : "Video");

    const card = document.createElement("article");
    if (sectionType === "photography") {
      card.className = "photo-card";
      card.innerHTML = `
        <img src="${escapeHtml(item.media_url)}" alt="${escapeHtml(item.title)}" loading="lazy" />
        <div class="card-caption">
          <h3>${escapeHtml(item.title)}</h3>
          <span class="card-badge">${escapeHtml(catName)}</span>
        </div>
      `;
    } else {
      card.className = "video-card";
      const thumb = item.thumbnail_url || "";
      const thumbMarkup = thumb
        ? `<img src="${escapeHtml(thumb)}" alt="${escapeHtml(item.title)}" loading="lazy" />`
        : `<video src="${escapeHtml(item.media_url)}" muted preload="metadata"></video>`;

      card.innerHTML = `
        <div class="video-thumb-wrap">
          ${thumbMarkup}
          <div class="play-badge"><span>▶</span></div>
        </div>
        <div class="card-caption">
          <h3>${escapeHtml(item.title)}</h3>
          <span class="card-badge">${escapeHtml(catName)}</span>
        </div>
      `;
    }

    card.addEventListener("click", () => openLightbox(item, catName));
    grid.appendChild(card);
  });
}

// 3. Lightbox لعرض الصور والفيديوهات (MP4 أو روابط YouTube/Vimeo)
function initLightbox() {
  const lightbox = document.getElementById("media-lightbox");
  const closeBtn = document.getElementById("lightbox-close");

  const closeModal = () => {
    lightbox.classList.remove("open");
    lightbox.setAttribute("aria-hidden", "true");
    document.getElementById("lightbox-media-container").innerHTML = "";
  };

  closeBtn.addEventListener("click", closeModal);
  lightbox.addEventListener("click", (e) => {
    if (e.target === lightbox) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && lightbox.classList.contains("open")) closeModal();
  });
}

function openLightbox(item, catName) {
  const lightbox = document.getElementById("media-lightbox");
  const mediaContainer = document.getElementById("lightbox-media-container");

  document.getElementById("lightbox-category").textContent = catName;
  document.getElementById("lightbox-title").textContent = item.title;
  document.getElementById("lightbox-desc").textContent = item.description || "";

  if (item.section_type === "photography") {
    mediaContainer.innerHTML = `<img src="${escapeHtml(item.media_url)}" alt="${escapeHtml(item.title)}" />`;
  } else {
    const embedUrl = getVideoEmbedUrl(item.media_url);
    if (embedUrl) {
      mediaContainer.innerHTML = `<iframe src="${escapeHtml(embedUrl)}" frameborder="0" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
    } else {
      mediaContainer.innerHTML = `<video src="${escapeHtml(item.media_url)}" controls autoplay playsinline></video>`;
    }
  }

  lightbox.classList.add("open");
  lightbox.setAttribute("aria-hidden", "false");
}

function getVideoEmbedUrl(url) {
  if (!url) return null;
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}?autoplay=1`;
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}?autoplay=1`;
  return null;
}

// 4. نموذج البريف (حفظ في Supabase + إرسال إيميل Non-blocking)
function initBriefForm() {
  const form = document.getElementById("brief-form");
  const btn = document.getElementById("brief-submit-btn");
  const feedback = document.getElementById("brief-feedback");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    feedback.className = "form-feedback";
    feedback.textContent = "";

    const payload = {
      client_name: document.getElementById("client_name").value.trim(),
      client_email: document.getElementById("client_email").value.trim(),
      project_type: document.getElementById("project_type").value,
      budget_or_date: document.getElementById("budget_or_date").value.trim(),
      message: document.getElementById("message").value.trim()
    };

    if (!payload.client_name || !payload.client_email || !payload.message) {
      feedback.className = "form-feedback error";
      feedback.textContent = "Please fill in your name, email, and project brief.";
      return;
    }

    btn.disabled = true;
    btn.textContent = "Sending Brief...";

    try {
      // الخطوة أ: الحفظ الأساسي في Supabase
      const { error } = await supabaseClient.from("briefs").insert([payload]);
      if (error) throw error;

      // الخطوة ب: إرسال إشعار الإيميل في الخلفية دون تعطيل نجاح العملية
      sendEmailNotificationNonBlocking(payload);

      feedback.className = "form-feedback success";
      feedback.textContent = "Thank you! Your project brief has been received. Asmaa will review it and reply shortly.";
      form.reset();
    } catch (err) {
      console.error("Brief submission error:", err);
      feedback.className = "form-feedback error";
      feedback.textContent = "Something went wrong while sending your brief. Please try again or email directly.";
    } finally {
      btn.disabled = false;
      btn.textContent = "Send Project Brief";
    }
  });
}

function sendEmailNotificationNonBlocking(payload) {
  const emailCfg = APP_CONFIG?.EMAIL_SERVICE;
  if (!emailCfg || emailCfg.provider !== "web3forms" || !emailCfg.accessKey) return;

  fetch("https://api.web3forms.com/submit", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      access_key: emailCfg.accessKey,
      subject: `New Project Brief from ${payload.client_name} (${payload.project_type})`,
      from_name: "Asmaa Portfolio CMS",
      replyto: payload.client_email,
      ...payload
    })
  }).catch(err => console.warn("Email notification delayed/skipped:", err));
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">")
    .replace(/"/g, """)
    .replace(/'/g, "'");
}