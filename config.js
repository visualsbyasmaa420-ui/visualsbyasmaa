// config.js - Asmaa Portfolio & CMS Configuration
// تحذير أمني: لا تضع service_role key هنا أبداً

const APP_CONFIG = {
  // 1. بيانات اتصال Supabase
  SUPABASE_URL: "https://corjopfwfqpckstpbehe.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_B1EYafbHtS-kPMNaYlYn-A_ADNCGYsb",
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
  EMAIL_SERVICE: {
    provider: "web3forms",
    accessKey: ""
  }
};

// تهيئة عميل Supabase الموحد
const supabaseClient = window.supabase.createClient(
  APP_CONFIG.SUPABASE_URL,
  APP_CONFIG.SUPABASE_ANON_KEY
);
