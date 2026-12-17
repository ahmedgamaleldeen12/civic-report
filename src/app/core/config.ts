// حط بيانات مشروع Supabase هنا (Project Settings > API):
//   url: الـ Project URL
//   anonKey: الـ anon / publishable key (آمن إنه يبقى في التطبيق، الحماية من الـ RLS)
// لو فاضيين، التطبيق بيشتغل في "وضع التجربة" والبيانات بتتحفظ على الجهاز بس.

export const supabaseConfig = {
  url: '',
  anonKey: '',
  // رابط نسخة الويب، عشان لينك تأكيد الإيميل يرجع عليها (اختياري)
  siteUrl: '',
};

export const isBackendConfigured = Boolean(supabaseConfig.url && supabaseConfig.anonKey);
