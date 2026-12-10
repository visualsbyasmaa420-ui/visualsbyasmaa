// site.js - Public Portfolio Logic for visualsbyasmaa

let allCategories = [];
let allWorks = [];
const vimeoThumbCache = new Map();

document.addEventListener("DOMContentLoaded", async () => {
  applySiteBranding();

  const yearEl = document.getElementById("current-year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  const voidCreditEl = document.getElementById("void-credit");
  if (voidCreditEl && APP_CONFIG?.VOID_META?.footerCredit) {
    voidCreditEl.textContent = APP_CONFIG.VOID_META.footerCredit;
  }

  initBriefForm();
  initLightbox();

  await Promise.all([
    loadSiteSettings(),
    loadCategoriesAndWorks()
  ]);
});

function applySiteBranding() {
  const siteName = APP_CONFIG?.CLIENT_NAME || "visualsbyasmaa";
  if (document.title) {
    document.title = document.title.replace(/Asmaa/gi, siteName);
  }
  const brandLogo = document.querySelector(".brand-logo, .site-logo, header a[href='#top'], header a[href='index.html']");
  if (brandLogo && brandLogo.textContent.trim().toLowerCase() === "asmaa") {
    brandLogo.textContent = siteName;
  }
}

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

    const subtitleEl = document.getElementById("hero-subtitle");
    if (subtitleEl && data.hero_subtitle) {
      subtitleEl.textContent = data.hero_subtitle;
    }

    const aboutEl = document.getElementById("about-text");
    if (aboutEl && data.about_text && data.about_text.trim() !== "") {
      aboutEl.textContent = data.about_text;
    }

    const emailLink = document.getElementById("contact-email-link");
    if (emailLink && data.contact_email) {
      emailLink.textContent = data.contact_email;
      emailLink.href = `mailto:${data.contact_email}`;
    }

    const socialContainer = document.getElementById("social-links");
    if (socialContainer) {
      socialContainer.innerHTML = "";
      if (data.instagram_url) {
        socialContainer.innerHTML += `<a href="${escapeHtml(data.instagram_url)}" target="_blank" rel="noopener">Instagram</a>`;
      }
      if (data.behance_url) {
        socialContainer.innerHTML += `<a href="${escapeHtml(data.behance_url)}" target="_blank" rel="noopener">Behance</a>`;
      }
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
    const photoGrid = document.getElementById("photo-grid");
    const videoGrid = document.getElementById("video-grid");
    if (photoGrid) photoGrid.innerHTML = `<p class="empty-state">Unable to load photography right now.</p>`;
    if (videoGrid) videoGrid.innerHTML = `<p class="empty-state">Unable to load videos right now.</p>`;
  }
}

function renderFilterButtons(sectionType, containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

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
    const btn = e.target.closest(".filter-btn");
    if (!btn) return;
    container.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    renderWorks(sectionType, btn.dataset.category);
  });
}

function renderWorks(sectionType, categoryId) {
  const gridId = sectionType === "photography" ? "photo-grid" : "video-grid";
  const grid = document.getElementById(gridId);
  if (!grid) return;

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
      const ytThumb = getYoutubeThumbnail(item.media_url);
      const vimeoId = extractVimeoId(item.media_url);
      const cachedVimeoThumb = vimeoId ? vimeoThumbCache.get(vimeoId) : null;
      const thumb = item.thumbnail_url || ytThumb || cachedVimeoThumb || "";
      const isDirectVideo = /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(item.media_url || "");

      let thumbMarkup = "";
      if (thumb) {
        thumbMarkup = `<img class="video-poster-img" src="${escapeHtml(thumb)}" alt="${escapeHtml(item.title)}" loading="lazy" />`;
      } else if (isDirectVideo) {
        thumbMarkup = `<video class="video-poster-frame" src="${escapeHtml(item.media_url)}#t=0.5" muted playsinline preload="metadata"></video>`;
      } else {
        thumbMarkup = `<div class="video-poster-fallback"></div>`;
      }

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

      // التقاط فريم حقيقي للفيديو المباشر لو مفيش صورة ثامب نيل
      if (!thumb && isDirectVideo) {
        const vidEl = card.querySelector("video.video-poster-frame");
        if (vidEl) {
          vidEl.addEventListener("loadeddata", () => {
            try {
              vidEl.currentTime = Math.min(1, (vidEl.duration || 2) * 0.25);
            } catch (_) {}
          }, { once: true });
        }
      }

      // سحب ثامب نيل Vimeo تلقائياً وتحديث الكارت
      if (!item.thumbnail_url && !ytThumb && vimeoId && !cachedVimeoThumb) {
        fetchVimeoThumbnail(vimeoId).then(vThumb => {
          if (!vThumb) return;
          vimeoThumbCache.set(vimeoId, vThumb);
          const wrap = card.querySelector(".video-thumb-wrap");
          if (wrap && !wrap.querySelector("img")) {
            wrap.insertAdjacentHTML(
              "afterbegin",
              `<img class="video-poster-img" src="${escapeHtml(vThumb)}" alt="${escapeHtml(item.title)}" loading="lazy" />`
            );
            wrap.querySelector(".video-poster-fallback")?.remove();
          }
        });
      }
    }

    card.addEventListener("click", () => openLightbox(item, catName));
    grid.appendChild(card);
  });
}

// 3. Lightbox لعرض الصور والفيديوهات
function initLightbox() {
  const lightbox = document.getElementById("media-lightbox");
  const closeBtn = document.getElementById("lightbox-close");
  if (!lightbox || !closeBtn) return;

  const closeModal = () => {
    lightbox.classList.remove("open");
    lightbox.setAttribute("aria-hidden", "true");
    const mediaContainer = document.getElementById("lightbox-media-container");
    if (mediaContainer) mediaContainer.innerHTML = "";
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
  if (!lightbox || !mediaContainer) return;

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

function extractYoutubeId(url) {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return match ? match[1] : null;
}

function getYoutubeThumbnail(url) {
  const id = extractYoutubeId(url);
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : null;
}

function extractVimeoId(url) {
  if (!url) return null;
  const match = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return match ? match[1] : null;
}

async function fetchVimeoThumbnail(vimeoId) {
  try {
    const res = await fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(`https://vimeo.com/${vimeoId}`)}`);
    if (!res.ok) return null;
    const data = await res.json();
    return data.thumbnail_url || null;
  } catch (_) {
    return null;
  }
}

function getVideoEmbedUrl(url) {
  if (!url) return null;
  const ytId = extractYoutubeId(url);
  if (ytId) return `https://www.youtube.com/embed/${ytId}?autoplay=1`;

  const vimeoId = extractVimeoId(url);
  if (vimeoId) return `https://player.vimeo.com/video/${vimeoId}?autoplay=1`;

  return null;
}

// 4. نموذج البريف (حفظ في Supabase + إرسال إيميل Non-blocking)
function initBriefForm() {
  const form = document.getElementById("brief-form");
  if (!form) return;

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
      const { error } = await supabaseClient.from("briefs").insert([payload]);
      if (error) throw error;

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
      from_name: "visualsbyasmaa CMS",
      replyto: payload.client_email,
      ...payload
    })
  }).catch(err => console.warn("Email notification delayed/skipped:", err));
}

function escapeHtml(str) {
  if (!str) return "";
  const div = document.createElement("div");
  div.textContent = String(str);
  return div.innerHTML;
}
