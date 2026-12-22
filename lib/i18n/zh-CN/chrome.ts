/**
 * lib/i18n/zh-CN/chrome.ts · 中文（简体） traducción del chrome común.
 *
 * IMPORTANTE: estas traducciones DEBEN ser revisadas por un nativo de
 * mandarín antes de prod. Las que escribí son razonables para Yiwu/
 * Cantón/Shenzhen/Shanghai pero un nativo puede ajustar tono y
 * convenciones (especialmente labels uppercase en ES → no existen en CN).
 *
 * Las keys deben coincidir 1:1 con `lib/i18n/es-VE/chrome.ts`. Si
 * agregas una key acá sin estar en ES, TypeScript se quejará al usarse.
 */

import type { ChromeDict } from "../es-VE/chrome";

export const chrome: ChromeDict = {
  // ── Acciones genéricas ───────────────────────────────────
  "chrome.action.cancel": "取消",
  "chrome.action.close": "关闭",
  "chrome.action.save": "保存",
  "chrome.action.create": "创建",
  "chrome.action.edit": "编辑",
  "chrome.action.delete": "删除",
  "chrome.action.confirm": "确认",
  "chrome.action.back": "返回",
  "chrome.action.next": "下一步",
  "chrome.action.processing": "处理中…",
  "chrome.action.saving": "保存中…",
  "chrome.action.saved": "已保存",
  "chrome.action.loading": "加载中…",
  "chrome.action.search": "搜索",
  "chrome.action.filter": "筛选",
  "chrome.action.clear": "清除",
  "chrome.action.export": "导出",
  "chrome.action.import": "导入",
  "chrome.action.upload": "上传",
  "chrome.action.download": "下载",
  "chrome.action.retry": "重试",

  // ── Drawer estándar ──────────────────────────────────────
  "chrome.drawer.cancel": "取消",
  "chrome.drawer.close": "关闭",
  "chrome.drawer.aria_close": "关闭面板",
  "chrome.drawer.submitting": "创建中…",

  // ── Estados de form ──────────────────────────────────────
  "chrome.form.required": "此字段为必填项。",
  "chrome.form.invalid": "无效值。",
  "chrome.form.too_long": "文本过长。",
  "chrome.form.errors_present": "存在错误字段。",

  // ── Sidebar · grupos ─────────────────────────────────────
  "chrome.sidebar.group.operation": "运营",
  "chrome.sidebar.group.commercial": "商务",
  "chrome.sidebar.group.finance": "财务",
  "chrome.sidebar.operation.embarquesGrp": "货运",
  "chrome.sidebar.operation.almacenes": "仓库",
  "chrome.sidebar.operation.despachogrp": "运输与派送",
  "chrome.sidebar.operation.seguimientoGrp": "检查与索赔",
  "chrome.sidebar.operation.agendaGrp": "日程",
  "chrome.sidebar.finance.billing": "开票与收款",
  "chrome.sidebar.finance.cash": "费用与资金",
  "chrome.sidebar.finance.accounting": "会计与税务",
  "chrome.sidebar.finance.analysis": "分析",
  "chrome.sidebar.finance.payroll": "人事",
  "chrome.sidebar.group.marketing": "营销",
  "chrome.sidebar.group.system": "系统",
  "chrome.sidebar.open_menu": "打开菜单",
  "chrome.sidebar.collapse": "收起侧边栏",
  "chrome.sidebar.expand": "展开侧边栏",
  // 嵌套子分组（组内 cluster · Norte 模式）
  "chrome.sidebar.cluster_almacenes": "仓库",
  "chrome.sidebar.cluster_despacho": "派送",
  "chrome.sidebar.resize": "拖动以调整菜单宽度",

  // ── Sidebar · items ──────────────────────────────────────
  // 运营 (OPERACIÓN)
  "chrome.sidebar.dashboard": "仪表盘",
  "chrome.sidebar.shipments": "货运",
  "chrome.sidebar.tracking": "追踪",
  "chrome.sidebar.calendar": "日历",
  "chrome.sidebar.warehouse_cn": "中国仓库",
  "chrome.sidebar.qr_queue": "二维码队列",
  "chrome.sidebar.labels_cn": "中国标签",
  "chrome.sidebar.warehouse_ve": "委内瑞拉仓库",
  "chrome.sidebar.customs_seniat": "海关 SENIAT",
  "chrome.sidebar.tms": "TMS · 运输",
  "chrome.sidebar.dispatch": "派送",
  "chrome.sidebar.dispatch_rules": "派送规则",
  "chrome.sidebar.dispatch_dashboard": "派送仪表盘",
  "chrome.sidebar.routes_cities": "路线与城市",
  "chrome.sidebar.consolidation": "拼柜",
  // 商务 (COMERCIAL)
  "chrome.sidebar.quotes": "估价",
  "chrome.sidebar.clients": "客户",
  // La sigla CRM no se traduce: el equipo de Yiwu la usa tal cual.
  "chrome.sidebar.crm": "CRM",
  "chrome.sidebar.inbox": "收件箱",
  "chrome.sidebar.suppliers_cn": "服务预报单",
  "chrome.sidebar.rates": "费率",
  // 财务 (FINANZAS)
  "chrome.sidebar.invoices": "开票",
  "chrome.sidebar.documents": "文档",
  "chrome.sidebar.reports": "报表",
  "chrome.sidebar.costing": "成本与利润",
  "chrome.sidebar.expenses": "费用",
  // 营销 (MARKETING)
  "chrome.sidebar.noticias_web": "网站新闻",
  // 系统 (SISTEMA)
  "chrome.sidebar.mailing": "邮件",
  "chrome.sidebar.seo_generator": "SEO 生成器",
  "chrome.sidebar.no_olvidar": "勿忘",
  "chrome.sidebar.users": "用户",
  "chrome.sidebar.operarios_pwa": "操作员 PWA",
  "chrome.sidebar.bugs": "问题追踪",
  "chrome.sidebar.my_reports": "我的报告",
  "chrome.sidebar.administration": "管理",
  // Footer
  "chrome.sidebar.collapse_short": "收起",
  // Fallback module labels
  "chrome.module.settings": "设置",
  "chrome.module.studio": "DTD Studio",
  "chrome.module.general": "通用",

  // ── Topbar ───────────────────────────────────────────────
  "chrome.topbar.module": "模块",
  "chrome.topbar.search_placeholder": "搜索货运、客户、唛头 (Shipping Mark)…",
  "chrome.topbar.search_aria": "在 Studio 中搜索（快捷键 {key}+K）",
  "chrome.topbar.notifications": "通知",
  "chrome.notifications.title": "通知",
  "chrome.notifications.empty": "暂无通知",
  "chrome.notifications.mark_all_read": "全部标为已读",
  "chrome.notifications.unread_aria": "{count} 条未读",
  "chrome.topbar.user_menu": "用户菜单",
  "chrome.topbar.menu_profile": "我的资料",
  "chrome.topbar.menu_updates": "最新更新",
  "chrome.topbar.menu_password": "修改密码",
  "chrome.topbar.menu_shortcuts": "键盘快捷键",
  "chrome.topbar.menu_preferences": "偏好设置",
  "chrome.topbar.menu_report_bug": "报告问题",
  "chrome.topbar.menu_logout": "退出登录",
  "chrome.topbar.logging_out": "正在退出…",
  "chrome.topbar.search_modal_placeholder": "全局搜索（即将推出）",
  "chrome.topbar.search_modal_title": "全局搜索将在 Sprint 6.4 中推出。",
  "chrome.topbar.search_modal_hint":
    "在此之前，请使用侧边栏查找货运、客户、唛头 (Shipping Mark) 等。",

  // ── Buscador global ⌘K (SDD-0135) ────────────────────────
  "chrome.search.dialog_aria": "Studio 全局搜索",
  "chrome.search.placeholder": "搜索客户、货运、估价、发票、付款…",
  "chrome.search.searching": "搜索中…",
  "chrome.search.scope_all": "全部",
  "chrome.search.facet.clients": "客户",
  "chrome.search.facet.shipments": "货运",
  "chrome.search.facet.quotes": "估价",
  "chrome.search.facet.invoices": "发票",
  "chrome.search.facet.payments": "付款",
  "chrome.search.recents": "最近搜索",
  "chrome.search.actions": "操作",
  "chrome.search.empty_hint":
    "输入以搜索整个 Studio：姓名、唛头 (Shipping Mark)、证件号/RIF、编号或金额。",
  "chrome.search.no_results": "无匹配结果。",
  "chrome.search.locked_title": "受限",
  "chrome.search.locked_note": "发票、付款和催收由财务部门管理。",
  "chrome.search.kbd_navigate": "移动",
  "chrome.search.kbd_select": "打开",
  "chrome.search.kbd_toggle": "搜索",

  // ── Toasts genéricos ─────────────────────────────────────
  "chrome.toast.success": "完成",
  "chrome.toast.error": "出现错误",
  "chrome.toast.dismiss": "关闭",
  "chrome.toast.region_aria": "Studio 通知",
  "chrome.toast.dismiss_aria": "关闭通知",
  "chrome.toast.acting": "处理中…",
  "chrome.toast.action_failed": "无法完成操作，请重试。",

  // ── Badges de status comunes ─────────────────────────────
  "chrome.badge.pending": "待处理",
  "chrome.badge.active": "活跃",
  "chrome.badge.inactive": "未激活",
  "chrome.badge.archived": "已归档",

  // ── Empty states ─────────────────────────────────────────
  "chrome.empty.no_results": "无结果",
  "chrome.empty.no_results_hint": "请调整筛选条件或添加新记录。",
};
