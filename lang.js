const translations = {
  uz: {
    dashboard: "Asosiy Panel",
    projects: "Loyihalarimiz",
    materials: "Ombor & Materiallar",
    workers: "Tabel & Ishchilar",
    payroll: "Ish haqi & HR",
    budget: "Budjet & Moliya",
    stages: "Qurilish Bosqichlari",
    machinery: "Texnika & Fleet",
    suppliers: "Ta'minotchilar",
    marketplace: "Marketplace & Xaridlar",
    tasks: "Vazifalar & Nazorat",
    photos: "Foto-kundalik",
    documents: "Hujjatlar Ombori",
    aiAssistant: "AI-Konsultant",
    security: "Xavfsizlik & Loglar",
    createProject: "Loyiha yaratish",
    activeProject: "Faol obyekt",
    profile: "Mening Profilim"
  },
  ru: {
    dashboard: "Главная Панель",
    projects: "Наши Проекты",
    materials: "Склад и Материалы",
    workers: "Табель и Рабочие",
    payroll: "Зарплата и HR",
    budget: "Бюджет и Финансы",
    stages: "Этапы Строительства",
    machinery: "Техника и Автопарк",
    suppliers: "Поставщики",
    marketplace: "Маркетплейс & Закупки",
    tasks: "Задачи и Контроль",
    photos: "Фото-дневник",
    documents: "Хранилище Документов",
    aiAssistant: "AI-Консультант",
    security: "Безопасность и Логи",
    createProject: "Создать проект",
    activeProject: "Активный объект",
    profile: "Мой Профиль"
  },
  en: {
    dashboard: "Dashboard",
    projects: "Our Projects",
    materials: "Warehouse & Materials",
    workers: "Timesheet & Workers",
    payroll: "Payroll & HR",
    budget: "Budget & Finance",
    stages: "Construction Stages",
    machinery: "Machinery & Fleet",
    suppliers: "Suppliers",
    marketplace: "Marketplace & Purchases",
    tasks: "Tasks & Control",
    photos: "Photo Journal",
    documents: "Document Storage",
    aiAssistant: "AI Assistant",
    security: "Security & Logs",
    createProject: "Create Project",
    activeProject: "Active Project",
    profile: "My Profile"
  }
};

function changeLanguage(lang) {
  localStorage.setItem('buildflow_lang', lang);
  applyTranslations();
  if (typeof appState !== 'undefined' && appState) {
    appState.reRenderAll();
  }
}

function applyTranslations() {
  const lang = localStorage.getItem('buildflow_lang') || 'uz';
  const dict = translations[lang];
  
  if (!dict) return;
  
  // A simple mapping of keys to data-i18n attributes can be used if we augment HTML.
  // We'll select matching elements by data-i18n attribute and update text.
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (dict[key]) {
      // If element contains an icon, we need to preserve it.
      // Easiest is to replace only text node, but for simplicity, we assume we wrap text in span.
      if (el.tagName === 'SPAN' || el.tagName === 'LABEL' || el.tagName === 'DIV') {
        el.textContent = dict[key];
      }
    }
  });
}

// Call on load
document.addEventListener('DOMContentLoaded', applyTranslations);
