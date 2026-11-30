/**
 * Internationalization (i18n) infrastructure (P13-C — GDD §13 UI, §16.1
 * accessibility). A lightweight, UI-agnostic translation table consumed by
 * the web app (apps/web) via a `locale` field on `GameUiState` + a `useT()` hook.
 *
 * Design: a flat key → string dictionary per locale, with English as the
 * fallback. Keys are dotted namespaced strings (`'tab.dashboard'`,
 * `'panel.money'`, `'action.harvest'`). Adding a locale = append a column to
 * `TRANSLATIONS` + add it to `SUPPORTED_LOCALES`; missing keys fall back to
 * English so a partial translation never crashes the UI.
 *
 * This is a starter set — it covers the top-level UI surface (app title, tabs,
 * dashboard panels, common speed controls, core actions) the ui.md §13/§14
 * describes. W69 expanded it with deeper UI chrome: the axe + audio feature
 * strings, common button labels, settings sections, tree-status / money /
 * severity labels — all populated across the three locales (en/zh-CN/es) so
 * nothing in the expanded chrome relies on the English fallback. Dynamic
 * notification messages (with parameters) + every business type name remain
 * incremental; the `t()` fallback ensures nothing breaks while those are
 * incomplete.
 */

/** Supported locales (BCP-47 style tags). */
export type Locale = 'en' | 'zh-CN' | 'es';

/** The default / fallback locale. Missing keys resolve to this. */
export const DEFAULT_LOCALE: Locale = 'en';

/** All supported locales, in display order. */
export const SUPPORTED_LOCALES: readonly Locale[] = ['en', 'zh-CN', 'es'];

/** Human-readable display names for the locale picker (in the target language). */
export const LOCALE_DISPLAY_NAMES: Readonly<Record<Locale, string>> = {
  en: 'English',
  'zh-CN': '简体中文',
  es: 'Español',
};

/** Translation keys — the UI chrome surface (W69 expanded the deeper strings). */
export type TranslationKey =
  | 'app.title'
  | 'tab.dashboard'
  | 'tab.biology'
  | 'tab.environment'
  | 'tab.harvest'
  | 'tab.purchase'
  | 'tab.transactions'
  | 'tab.notifications'
  | 'panel.money'
  | 'panel.tree'
  | 'panel.expenses'
  | 'panel.resources'
  | 'panel.weather'
  | 'panel.speed'
  | 'panel.inventory'
  | 'panel.tools'
  | 'panel.audio'
  | 'speed.pause'
  | 'speed.play'
  | 'speed.fastForward'
  | 'speed.slow'
  | 'speed.normal'
  | 'speed.fast'
  | 'action.harvest'
  | 'action.purchase'
  | 'action.applyWater'
  | 'action.applyFertilizer'
  | 'action.restructureOwnership'
  | 'action.importCommodity'
  | 'action.exportCommodity'
  | 'action.buyTool'
  | 'action.cutDownTree'
  | 'tool.axe'
  | 'tree.alive'
  | 'tree.dead'
  | 'tree.health'
  | 'tree.stress'
  | 'tree.age'
  | 'tree.species'
  | 'money.balance'
  | 'money.income'
  | 'money.expense'
  | 'money.timber'
  | 'severity.info'
  | 'severity.warning'
  | 'severity.critical'
  | 'audio.ambient'
  | 'audio.sfx'
  | 'audio.volume'
  | 'audio.mute'
  | 'settings.language'
  | 'settings.gameplay'
  | 'settings.audio'
  | 'common.settings'
  | 'common.credits'
  | 'common.ok'
  | 'common.cancel'
  | 'common.close'
  | 'common.save'
  | 'common.confirm'
  | 'common.loading'
  | 'common.back';

/** The translation dictionary: locale → key → string. */
export const TRANSLATIONS: Readonly<Record<Locale, Partial<Record<TranslationKey, string>>>> = {
  en: {
    'app.title': 'Capitalist Tree',
    'tab.dashboard': 'Dashboard',
    'tab.biology': 'Biology',
    'tab.environment': 'Environment',
    'tab.harvest': 'Harvest',
    'tab.purchase': 'Purchase',
    'tab.transactions': 'Transactions',
    'tab.notifications': 'Notifications',
    'panel.money': 'Money',
    'panel.tree': 'Tree',
    'panel.expenses': 'Expenses',
    'panel.resources': 'Resources',
    'panel.weather': 'Weather',
    'panel.speed': 'Speed',
    'speed.pause': 'Pause',
    'speed.play': 'Play',
    'speed.fastForward': 'Fast Forward',
    'action.harvest': 'Harvest Leaves',
    'action.purchase': 'Purchase',
    'action.applyWater': 'Apply Water',
    'action.applyFertilizer': 'Apply Fertilizer',
    'action.restructureOwnership': 'Restructure Ownership',
    'action.importCommodity': 'Import',
    'action.exportCommodity': 'Export',
    'common.settings': 'Settings',
    'common.credits': 'Credits',
    // W69 deeper strings — axe, audio, common chrome, tree/money/severity.
    'panel.inventory': 'Inventory',
    'panel.tools': 'Tools',
    'panel.audio': 'Audio',
    'speed.slow': 'Slow',
    'speed.normal': 'Normal',
    'speed.fast': 'Fast',
    'action.buyTool': 'Buy Tool',
    'action.cutDownTree': 'Cut Down Tree',
    'tool.axe': 'Axe',
    'tree.alive': 'Alive',
    'tree.dead': 'Dead',
    'tree.health': 'Health',
    'tree.stress': 'Stress',
    'tree.age': 'Age',
    'tree.species': 'Species',
    'money.balance': 'Balance',
    'money.income': 'Income',
    'money.expense': 'Expense',
    'money.timber': 'Timber',
    'severity.info': 'Info',
    'severity.warning': 'Warning',
    'severity.critical': 'Critical',
    'audio.ambient': 'Ambient',
    'audio.sfx': 'Sound Effects',
    'audio.volume': 'Volume',
    'audio.mute': 'Mute',
    'settings.language': 'Language',
    'settings.gameplay': 'Gameplay',
    'settings.audio': 'Audio',
    'common.ok': 'OK',
    'common.cancel': 'Cancel',
    'common.close': 'Close',
    'common.save': 'Save',
    'common.confirm': 'Confirm',
    'common.loading': 'Loading...',
    'common.back': 'Back',
  },
  'zh-CN': {
    'app.title': '资本之树',
    'tab.dashboard': '仪表盘',
    'tab.biology': '生物',
    'tab.environment': '环境',
    'tab.harvest': '采收',
    'tab.purchase': '购买',
    'tab.transactions': '交易',
    'tab.notifications': '通知',
    'panel.money': '资金',
    'panel.tree': '树木',
    'panel.expenses': '支出',
    'panel.resources': '资源',
    'panel.weather': '天气',
    'panel.speed': '速度',
    'speed.pause': '暂停',
    'speed.play': '播放',
    'speed.fastForward': '快进',
    'action.harvest': '采收树叶',
    'action.purchase': '购买',
    'action.applyWater': '浇水',
    'action.applyFertilizer': '施肥',
    'action.restructureOwnership': '重组所有权',
    'action.importCommodity': '进口',
    'action.exportCommodity': '出口',
    'common.settings': '设置',
    'common.credits': '致谢',
    // W69 deeper strings — axe, audio, common chrome, tree/money/severity.
    'panel.inventory': '库存',
    'panel.tools': '工具',
    'panel.audio': '音频',
    'speed.slow': '慢速',
    'speed.normal': '正常',
    'speed.fast': '快速',
    'action.buyTool': '购买工具',
    'action.cutDownTree': '砍伐树木',
    'tool.axe': '斧头',
    'tree.alive': '存活',
    'tree.dead': '枯死',
    'tree.health': '健康',
    'tree.stress': '压力',
    'tree.age': '树龄',
    'tree.species': '树种',
    'money.balance': '余额',
    'money.income': '收入',
    'money.expense': '支出',
    'money.timber': '木材',
    'severity.info': '信息',
    'severity.warning': '警告',
    'severity.critical': '危急',
    'audio.ambient': '环境音',
    'audio.sfx': '音效',
    'audio.volume': '音量',
    'audio.mute': '静音',
    'settings.language': '语言',
    'settings.gameplay': '游戏',
    'settings.audio': '音频',
    'common.ok': '确定',
    'common.cancel': '取消',
    'common.close': '关闭',
    'common.save': '保存',
    'common.confirm': '确认',
    'common.loading': '加载中...',
    'common.back': '返回',
  },
  es: {
    'app.title': 'Árbol Capitalista',
    'tab.dashboard': 'Panel',
    'tab.biology': 'Biología',
    'tab.environment': 'Entorno',
    'tab.harvest': 'Cosechar',
    'tab.purchase': 'Comprar',
    'tab.transactions': 'Transacciones',
    'tab.notifications': 'Notificaciones',
    'panel.money': 'Dinero',
    'panel.tree': 'Árbol',
    'panel.expenses': 'Gastos',
    'panel.resources': 'Recursos',
    'panel.weather': 'Clima',
    'panel.speed': 'Velocidad',
    'speed.pause': 'Pausa',
    'speed.play': 'Reproducir',
    'speed.fastForward': 'Avance Rápido',
    'action.harvest': 'Cosechar Hojas',
    'action.purchase': 'Comprar',
    'action.applyWater': 'Aplicar Agua',
    'action.applyFertilizer': 'Aplicar Fertilizante',
    'action.restructureOwnership': 'Reestructurar Propiedad',
    'action.importCommodity': 'Importar',
    'action.exportCommodity': 'Exportar',
    'common.settings': 'Ajustes',
    'common.credits': 'Créditos',
    // W69 deeper strings — axe, audio, common chrome, tree/money/severity.
    'panel.inventory': 'Inventario',
    'panel.tools': 'Herramientas',
    'panel.audio': 'Audio',
    'speed.slow': 'Lento',
    'speed.normal': 'Normal',
    'speed.fast': 'Rápido',
    'action.buyTool': 'Comprar Herramienta',
    'action.cutDownTree': 'Talar Árbol',
    'tool.axe': 'Hacha',
    'tree.alive': 'Vivo',
    'tree.dead': 'Muerto',
    'tree.health': 'Salud',
    'tree.stress': 'Estrés',
    'tree.age': 'Edad',
    'tree.species': 'Especie',
    'money.balance': 'Saldo',
    'money.income': 'Ingresos',
    'money.expense': 'Gasto',
    'money.timber': 'Madera',
    'severity.info': 'Info',
    'severity.warning': 'Advertencia',
    'severity.critical': 'Crítico',
    'audio.ambient': 'Ambiente',
    'audio.sfx': 'Efectos de Sonido',
    'audio.volume': 'Volumen',
    'audio.mute': 'Silenciar',
    'settings.language': 'Idioma',
    'settings.gameplay': 'Jugabilidad',
    'settings.audio': 'Audio',
    'common.ok': 'Aceptar',
    'common.cancel': 'Cancelar',
    'common.close': 'Cerrar',
    'common.save': 'Guardar',
    'common.confirm': 'Confirmar',
    'common.loading': 'Cargando...',
    'common.back': 'Volver',
  },
};

/**
 * Resolve a translation key for the given locale, falling back to English
 * (then to the key itself if English is also missing — defensive, so a typo
 * never crashes the UI). Pure + total.
 *
 * @param key the translation key (e.g. `'tab.dashboard'`).
 * @param locale the target locale (defaults to `DEFAULT_LOCALE`).
 * @returns the translated string.
 */
export function t(key: TranslationKey, locale: Locale = DEFAULT_LOCALE): string {
  const localeTable = TRANSLATIONS[locale];
  const enTable = TRANSLATIONS[DEFAULT_LOCALE];
  return localeTable[key] ?? enTable[key] ?? key;
}
