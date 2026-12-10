// config.js - Asmaa Portfolio & CMS Configuration
// تحذير أمني: لا تضع service_role key هنا أبداً

const APP_CONFIG = {
  // 1. بيانات اتصال Supabase
  SUPABASE_URL: "https://YOUR_PROJECT_ID.supabase.co",
  SUPABASE_ANON_KEY: "YOUR_SUPABASE_ANON_KEY",
  STORAGE_BUCKET: "asmaa-media",

  // 2. بيانات الهوية والتواصل
  CLIENT_NAME: "Asmaa",
  CLIENT_ROLE: "Photographer & Visual Creative",
  NOTIFICATION_EMAIL: "asmaaabdelrahmn@gmail.com",

  // 3. إعدادات الربط مع VOID SUPER ADMIN
  VOID_META: {
    clientSlug: "asmaa-visuals",
    systemName: "VOID SUPER ADMIN",
    footerCredit: "POWERED BY VOID"
  },

  // 4. خدمة إرسال إشعارات البريف للإيميل (اختياري - يعمل كـ Non-blocking)
  // يمكنك استخدام Web3Forms (مجاني بمفتاح عام آمن للواجهة) أو EmailJS
  EMAIL_SERVICE: {
    provider: "web3forms", // أو "none" لحفظ البريف في Supabase فقط حالياً
    accessKey: ""          // ضع مفتاح Web3Forms هنا لاحقاً إن رغبت
  }
};

// تهيئة عميل Supabase الموحد
const supabaseClient = window.supabase.createClient(
  APP_CONFIG.SUPABASE_URL,
  APP_CONFIG.SUPABASE_ANON_KEY
);