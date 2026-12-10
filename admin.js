// admin.js - Asmaa Client CMS under VOID SUPER ADMIN

let cmsCategories = [];
let cmsWorks = [];
let cmsBriefs = [];
let activeWorkFilter = "all";

document.addEventListener("DOMContentLoaded", async () => {
  initAuthEvents();
  initNavigationEvents();
  initWorksEvents();
  initCategoriesEvents();
  initSettingsEvents();

  const { data: { session } } = await supabaseClient.auth.getSession();
  if (session?.user) {
    showDashboard(session.user);
  } else {
    showLogin();
  }

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    if (session?.user) {
      showDashboard(session.user);
    } else {
      showLogin();
    }
  });
});

function showToast(message) {
  const toast = document.getElementById("global-toast");
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 3200);
}

function showLogin() {
  document.getElementById("login-view").style.display = "flex";
  document.getElementById("dashboard-view").style.display = "none";
}

async function showDashboard(user) {
  document.getElementById("login-view").style.display = "none";
  document.getElementById("dashboard-view").style.display = "flex";
  document.getElementById("admin-user-email").textContent = user.email;

  await Promise.all([
    loadCmsCategories(),
    loadCmsWorks(),
    loadCmsBriefs(),
    loadCmsSettings()
  ]);
}

// ==========================================
// 1. AUTHENTICATION
// ==========================================
function initAuthEvents() {
  const loginForm = document.getElementById("login-form");
  const errorBox = document.getElementById("login-error");
  const loginBtn = document.getElementById("login-btn");

  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorBox.textContent = "";

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;

    if (!email || !password) {
      errorBox.textContent = "Please enter both email and password.";
      return;
    }

    loginBtn.disabled = true;
    loginBtn.textContent = "Signing in...";

    try {
      const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
    } catch (err) {
      errorBox.textContent = err.message || "Authentication failed.";
    } finally {
      loginBtn.disabled = false;
      loginBtn.textContent = "Sign In";
    }
  });

  document.getElementById("logout-btn").addEventListener("click", async () => {
    await supabaseClient.auth.signOut();
  });
}

// ==========================================
// 2. NAVIGATION TABS
// ==========================================
function initNavigationEvents() {
  document.querySelectorAll(".sidebar-nav .nav-item").forEach(btn => {
    btn.addEventListener("click", () => {
      const targetTab = btn.dataset.tab;
      document.querySelectorAll(".sidebar-nav .nav-item").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");

      document.querySelectorAll(".cms-tab").forEach(tab => tab.classList.remove("active"));
      document.getElementById(`tab-${targetTab}`).classList.add("active");
    });
  });
}

// ==========================================
// 3. CATEGORIES
// ==========================================
function initCategoriesEvents() {
  const sectionSelect = document.getElementById("work-section");
  sectionSelect.addEventListener("change", () => {
    populateWorkCategoryDropdown(sectionSelect.value);
    toggleThumbnailField(sectionSelect.value);
  });

  document.getElementById("category-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const section_type = document.getElementById("cat-section").value;
    const name = document.getElementById("cat-name").value.trim();
    const sort_order = parseInt(document.getElementById("cat-sort").value || "0", 10);

    if (!name) return showToast("Category name is required.");

    const { error } = await supabaseClient.from("categories").insert([{ section_type, name, sort_order }]);
    if (error) return showToast("Error adding category: " + error.message);

    document.getElementById("cat-name").value = "";
    showToast("Category created.");
    await loadCmsCategories();
  });
}

async function loadCmsCategories() {
  const { data, error } = await supabaseClient
    .from("categories")
    .select("*")
    .order("section_type", { ascending: true })
    .order("sort_order", { ascending: true });

  if (error) return showToast("Failed to load categories: " + error.message);
  cmsCategories = data || [];
  renderCmsCategories();
  populateWorkCategoryDropdown(document.getElementById("work-section").value);
}

function populateWorkCategoryDropdown(sectionType, selectedId = "") {
  const select = document.getElementById("work-category");
  const filtered = cmsCategories.filter(c => c.section_type === sectionType);
  select.innerHTML = `<option value="">-- Uncategorized --</option>`;
  filtered.forEach(c => {
    const opt = document.createElement("option");
    opt.value = c.id;
    opt.textContent = c.name;
    if (c.id === selectedId) opt.selected = true;
    select.appendChild(opt);
  });
}

function renderCmsCategories() {
  const container = document.getElementById("categories-list");
  if (cmsCategories.length === 0) {
    container.innerHTML = `<p class="help-text">No categories found.</p>`;
    return;
  }

  container.innerHTML = "";
  cmsCategories.forEach(cat => {
    const row = document.createElement("div");
    row.className = "list-item";
    row.innerHTML = `
      <div class="list-item-info">
        <h4>${escapeHtml(cat.name)}</h4>
        <div class="list-item-meta">
          <span class="tag-pill">${escapeHtml(cat.section_type)}</span>
          <span>Order: ${cat.sort_order}</span>
        </div>
      </div>
      <div class="list-item-actions">
        <button type="button" class="btn btn-danger btn-sm" data-del-cat="${cat.id}">Delete</button>
      </div>
    `;
    row.querySelector(`[data-del-cat="${cat.id}"]`).addEventListener("click", async () => {
      const { error } = await supabaseClient.from("categories").delete().eq("id", cat.id);
      if (error) return showToast("Delete error: " + error.message);
      showToast("Category deleted.");
      await loadCmsCategories();
    });
    container.appendChild(row);
  });
}

// ==========================================
// 4. WORKS (PHOTOGRAPHY & VIDEOS) + STORAGE UPLOAD + FALLBACK
// ==========================================
function toggleThumbnailField(sectionType) {
  const thumbGroup = document.getElementById("thumbnail-group");
  thumbGroup.style.display = sectionType === "videos" ? "block" : "none";
}

function initWorksEvents() {
  toggleThumbnailField(document.getElementById("work-section").value);

  document.querySelectorAll("[data-filter-section]").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-filter-section]").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      activeWorkFilter = btn.dataset.filterSection;
      renderCmsWorks();
    });
  });

  // Upload main media file to Supabase Storage
  document.getElementById("upload-media-btn").addEventListener("click", async () => {
    const fileInput = document.getElementById("work-file");
    const statusEl = document.getElementById("upload-status");
    const file = fileInput.files?.[0];
    if (!file) return showToast("Choose an image or video file first.");

    statusEl.textContent = "Uploading file...";
    try {
      const publicUrl = await uploadFileToBucket(file, "works");
      document.getElementById("work-media-url").value = publicUrl;
      statusEl.textContent = "Uploaded successfully! URL populated.";
      showToast("Media uploaded to Storage.");
    } catch (err) {
      statusEl.textContent = "Upload failed. You can paste a direct URL manually below.";
      showToast("Upload fallback: paste URL manually.");
    }
  });

  // Upload video thumbnail file to Supabase Storage
  document.getElementById("upload-thumb-btn").addEventListener("click", async () => {
    const fileInput = document.getElementById("work-thumb-file");
    const file = fileInput.files?.[0];
    if (!file) return showToast("Choose a thumbnail image first.");

    try {
      const publicUrl = await uploadFileToBucket(file, "thumbnails");
      document.getElementById("work-thumb-url").value = publicUrl;
      showToast("Thumbnail uploaded.");
    } catch (err) {
      showToast("Thumbnail upload failed; paste URL manually.");
    }
  });

  // Save or Update Work
  document.getElementById("work-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("work-id").value;
    const payload = {
      section_type: document.getElementById("work-section").value,
      category_id: document.getElementById("work-category").value || null,
      title: document.getElementById("work-title").value.trim(),
      description: document.getElementById("work-description").value.trim(),
      media_url: document.getElementById("work-media-url").value.trim(),
      thumbnail_url: document.getElementById("work-thumb-url").value.trim() || null,
      sort_order: parseInt(document.getElementById("work-sort").value || "0", 10),
      is_featured: document.getElementById("work-featured").checked
    };

    if (!payload.title || !payload.media_url) {
      return showToast("Title and Media URL (or uploaded file) are required.");
    }

    let result;
    if (id) {
      result = await supabaseClient.from("works").update(payload).eq("id", id);
    } else {
      result = await supabaseClient.from("works").insert([payload]);
    }

    if (result.error) return showToast("Save error: " + result.error.message);

    showToast(id ? "Work updated." : "Work published.");
    resetWorkForm();
    await loadCmsWorks();
  });

  document.getElementById("cancel-work-edit-btn").addEventListener("click", resetWorkForm);
}

async function uploadFileToBucket(file, folder) {
  const bucket = APP_CONFIG.STORAGE_BUCKET || "asmaa-media";
  const ext = file.name.split(".").pop() || "bin";
  const cleanName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const path = `${folder}/${cleanName}`;

  const { error } = await supabaseClient.storage
    .from(bucket)
    .upload(path, file, { cacheControl: "3600", upsert: false });

  if (error) throw error;

  const { data } = supabaseClient.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

function resetWorkForm() {
  document.getElementById("work-id").value = "";
  document.getElementById("work-form").reset();
  document.getElementById("upload-status").textContent = "";
  document.getElementById("work-form-title").textContent = "Add New Work";
  document.getElementById("save-work-btn").textContent = "Save Work";
  document.getElementById("cancel-work-edit-btn").style.display = "none";
  populateWorkCategoryDropdown(document.getElementById("work-section").value);
  toggleThumbnailField(document.getElementById("work-section").value);
}

async function loadCmsWorks() {
  const { data, error } = await supabaseClient
    .from("works")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });

  if (error) return showToast("Failed to load works: " + error.message);
  cmsWorks = data || [];
  renderCmsWorks();
}

function renderCmsWorks() {
  const container = document.getElementById("works-list");
  const filtered = activeWorkFilter === "all"
    ? cmsWorks
    : cmsWorks.filter(w => w.section_type === activeWorkFilter);

  document.getElementById("works-count").textContent = filtered.length;

  if (filtered.length === 0) {
    container.innerHTML = `<p class="help-text">No works in this view yet.</p>`;
    return;
  }

  container.innerHTML = "";
  filtered.forEach(item => {
    const cat = cmsCategories.find(c => c.id === item.category_id);
    const row = document.createElement("div");
    row.className = "list-item";
    row.innerHTML = `
      <div class="list-item-info">
        <h4>${escapeHtml(item.title)}</h4>
        <div class="list-item-meta">
          <span class="tag-pill">${escapeHtml(item.section_type)}</span>
          ${cat ? `<span>${escapeHtml(cat.name)}</span> • ` : ""}
          <span>Order: ${item.sort_order}</span>
        </div>
      </div>
      <div class="list-item-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-edit-work="${item.id}">Edit</button>
        <button type="button" class="btn btn-danger btn-sm" data-del-work="${item.id}">Delete</button>
      </div>
    `;

    row.querySelector(`[data-edit-work="${item.id}"]`).addEventListener("click", () => {
      document.getElementById("work-id").value = item.id;
      document.getElementById("work-section").value = item.section_type;
      populateWorkCategoryDropdown(item.section_type, item.category_id || "");
      toggleThumbnailField(item.section_type);
      document.getElementById("work-title").value = item.title;
      document.getElementById("work-description").value = item.description || "";
      document.getElementById("work-media-url").value = item.media_url;
      document.getElementById("work-thumb-url").value = item.thumbnail_url || "";
      document.getElementById("work-sort").value = item.sort_order ?? 0;
      document.getElementById("work-featured").checked = Boolean(item.is_featured);
      document.getElementById("work-form-title").textContent = "Edit Work";
      document.getElementById("save-work-btn").textContent = "Update Work";
      document.getElementById("cancel-work-edit-btn").style.display = "inline-block";
    });

    row.querySelector(`[data-del-work="${item.id}"]`).addEventListener("click", async () => {
      const { error } = await supabaseClient.from("works").delete().eq("id", item.id);
      if (error) return showToast("Delete error: " + error.message);
      showToast("Work deleted.");
      await loadCmsWorks();
    });

    container.appendChild(row);
  });
}

// ==========================================
// 5. BRIEFS INBOX
// ==========================================
async function loadCmsBriefs() {
  const { data, error } = await supabaseClient
    .from("briefs")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) return showToast("Failed to load briefs: " + error.message);
  cmsBriefs = data || [];
  renderCmsBriefs();
}

function renderCmsBriefs() {
  const container = document.getElementById("briefs-list");
  const unreadCount = cmsBriefs.filter(b => !b.is_read).length;
  document.getElementById("unread-briefs-badge").textContent = unreadCount;

  if (cmsBriefs.length === 0) {
    container.innerHTML = `<p class="help-text">No project briefs received yet.</p>`;
    return;
  }

  container.innerHTML = "";
  cmsBriefs.forEach(brief => {
    const card = document.createElement("div");
    card.className = `brief-card ${brief.is_read ? "" : "unread"}`;
    const dateStr = new Date(brief.created_at).toLocaleDateString("en-GB");

    card.innerHTML = `
      <div class="brief-top">
        <div>
          <strong>${escapeHtml(brief.client_name)}</strong> <${escapeHtml(brief.client_email)}>
          <span class="tag-pill" style="margin-left:0.5rem;">${escapeHtml(brief.project_type)}</span>
        </div>
        <span class="list-item-meta">${dateStr}</span>
      </div>
      ${brief.budget_or_date ? `<div class="list-item-meta">Timeline / Budget: ${escapeHtml(brief.budget_or_date)}</div>` : ""}
      <p class="brief-msg">${escapeHtml(brief.message)}</p>
      <div class="list-item-actions">
        <button type="button" class="btn btn-secondary btn-sm" data-toggle-read="${brief.id}">
          ${brief.is_read ? "Mark Unread" : "Mark Read"}
        </button>
        <button type="button" class="btn btn-danger btn-sm" data-del-brief="${brief.id}">Delete</button>
      </div>
    `;

    card.querySelector(`[data-toggle-read="${brief.id}"]`).addEventListener("click", async () => {
      const { error } = await supabaseClient
        .from("briefs")
        .update({ is_read: !brief.is_read })
        .eq("id", brief.id);
      if (!error) await loadCmsBriefs();
    });

    card.querySelector(`[data-del-brief="${brief.id}"]`).addEventListener("click", async () => {
      const { error } = await supabaseClient.from("briefs").delete().eq("id", brief.id);
      if (!error) {
        showToast("Brief removed.");
        await loadCmsBriefs();
      }
    });

    container.appendChild(card);
  });
}

// ==========================================
// 6. SITE SETTINGS
// ==========================================
async function loadCmsSettings() {
  const { data } = await supabaseClient.from("site_settings").select("*").eq("id", 1).single();
  if (!data) return;

  document.getElementById("set-hero-subtitle").value = data.hero_subtitle || "";
  document.getElementById("set-about-text").value = data.about_text || "";
  document.getElementById("set-contact-email").value = data.contact_email || "asmaaabdelrahmn@gmail.com";
  document.getElementById("set-instagram").value = data.instagram_url || "";
  document.getElementById("set-behance").value = data.behance_url || "";
}

function initSettingsEvents() {
  document.getElementById("settings-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const payload = {
      hero_subtitle: document.getElementById("set-hero-subtitle").value.trim(),
      about_text: document.getElementById("set-about-text").value.trim(),
      contact_email: document.getElementById("set-contact-email").value.trim(),
      instagram_url: document.getElementById("set-instagram").value.trim(),
      behance_url: document.getElementById("set-behance").value.trim(),
      updated_at: new Date().toISOString()
    };

    const { error } = await supabaseClient.from("site_settings").update(payload).eq("id", 1);
    if (error) return showToast("Settings update error: " + error.message);
    showToast("Site settings saved.");
  });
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
