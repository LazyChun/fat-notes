/**
 * settings 模块国际化文案
 */
export default {
  "settings.catalog.basic": "Basic",
  "settings.catalog.basic.serverPort": "Startup Port",
  "settings.catalog.basic.language": "Language",
  "settings.catalog.basic.colors": "Colors",
  "settings.basic.colors.title": "Recommended Colors",
  "settings.basic.colors.desc":
    "Configure recommended colors separately for each frame and overlay color. Each item allows up to {max} colors. The swatches below are the current defaults and take effect after saving.",
  "settings.basic.colors.panel.bg": "Frame - Background",
  "settings.basic.colors.panel.title": "Frame - Title",
  "settings.basic.colors.panel.border": "Frame - Border",
  "settings.basic.colors.tooltip.bg": "Overlay - Background",
  "settings.basic.colors.tooltip.activeFont": "Overlay - Key Font",
  "settings.basic.colors.tooltip.font": "Overlay - Font",
  "settings.basic.colors.tooltip.border": "Overlay - Border",
  "settings.basic.colors.count": "{count} / {max}",
  "settings.basic.colors.add": "Add color",
  "settings.basic.colors.reset": "Restore defaults",
  "settings.basic.colors.duplicate": "This color already exists",
  "settings.basic.colors.limit": "Each item allows at most {max} colors",
  "settings.basic.colors.remove": "Remove color",
  "settings.basic.colors.invalid": "Invalid color",
  "settings.catalog.basic.componentStyle": "Component Style",
  "settings.catalog.basic.bigScreen": "Big Screen",
  "settings.catalog.basic.fileExport": "File Export",
  "settings.basic.bigScreen.preview": "Enable big screen preview",
  "settings.basic.bigScreen.preview.desc":
    "When enabled, a big screen icon appears at the top right. Click it to fill the screen with the current dashboard in preview mode.",
  "settings.basic.bigScreen.preview.button": "Big screen preview",
  "settings.basic.bigScreen.preview.empty": "Open a dashboard file first",
  "settings.basic.bigScreen.carousel": "Enable big screen carousel",
  "settings.basic.bigScreen.carousel.desc":
    "When enabled, a carousel icon appears at the top right. Click it, pick a carousel, and the dashboards play in order on the full screen.",
  "settings.basic.bigScreen.carousel.button": "Big screen carousel",
  "settings.basic.bigScreen.carousel.list": "Carousels",
  "settings.basic.bigScreen.carousel.create": "New carousel",
  "settings.basic.bigScreen.carousel.edit": "Edit carousel",
  "settings.basic.bigScreen.carousel.empty": "No carousels yet. Create one from the button above.",
  "settings.basic.bigScreen.carousel.menu.empty":
    "No carousels yet. Create one in Basic settings.",
  "settings.basic.bigScreen.carousel.name": "Name",
  "settings.basic.bigScreen.carousel.name.required": "Enter a carousel name",
  "settings.basic.bigScreen.carousel.name.placeholder": "For example: Lobby",
  "settings.basic.bigScreen.carousel.interval": "Interval",
  "settings.basic.bigScreen.carousel.interval.unit": "sec",
  "settings.basic.bigScreen.carousel.interval.required": "Enter an interval",
  "settings.basic.bigScreen.carousel.files": "Files",
  "settings.basic.bigScreen.carousel.files.hint":
    "Check the dashboards to play. The list below is the play order, and you can drag to reorder it.",
  "settings.basic.bigScreen.carousel.files.required":
    "Select at least one dashboard file",
  "settings.basic.bigScreen.carousel.files.empty": "No files selected",
  "settings.basic.bigScreen.carousel.files.missing": "File deleted",
  "settings.basic.bigScreen.carousel.summary":
    "{count} files · every {seconds}s",
  "settings.basic.bigScreen.carousel.delete.confirm": "Delete this carousel?",
  "settings.basic.bigScreen.carousel.play.empty":
    "This carousel has no dashboard files to play",
  "settings.basic.bigScreen.exitHint": "Press Esc to exit",
  "settings.basic.bigScreen.empty": "No dashboard to show",
  "settings.basic.fileExport.title": "File Export",
  "settings.basic.fileExport.desc":
    "After you check an option, an export icon appears at the top right. With one option checked, clicking the icon exports the open dashboard directly. With both checked, clicking the icon lets you choose an image or a PDF.",
  "settings.basic.fileExport.pdf": "PDF",
  "settings.basic.fileExport.pdf.desc":
    "Export the open dashboard as a PDF.",
  "settings.basic.fileExport.image": "Image",
  "settings.basic.fileExport.image.desc":
    "Export the open dashboard as a PNG image.",
  "settings.basic.fileExport.button": "Export file",
  "settings.basic.fileExport.empty": "Open a dashboard file first",
  "settings.basic.fileExport.emptyPage": "No page to export",
  "settings.basic.fileExport.exporting": "Exporting…",
  "settings.basic.fileExport.failed": "Export failed",
  "settings.basic.fileExport.choose.title": "Export file",
  "settings.basic.fileExport.choose.hint": "Choose an image or a PDF.",
  "settings.basic.fileExport.choose.ok": "Export",
  "settings.basic.componentStyle.title": "Default Card Style",
  "settings.basic.componentStyle.desc":
    "Configure the default frame and overlay of new cards. Changes apply to cards created after saving; existing cards are not affected. Cards such as text and form controls keep their own transparent background or special padding. Overlay defaults apply to cards with overlays, such as line, pie, radar, heat and candlestick charts.",
  "settings.basic.componentStyle.reset": "Restore defaults",
  "settings.basic.language.title": "Interface Language",
  "settings.basic.language.desc":
    "Takes effect immediately, applying to the UI and system texts",
  "settings.basic.serverPort.title": "Backend Service Port",
  "settings.basic.serverPort.auto": "Auto assign port",
  "settings.basic.serverPort.autoDesc":
    "Uses the default port {port}; automatically switches to an available port when it is occupied",
  "settings.basic.serverPort.port": "Custom port",
  "settings.basic.serverPort.portRequired": "Please enter a port number",
  "settings.basic.serverPort.current": "Current port: {port}",
  "settings.basic.serverPort.switchedHint":
    "Port {desired} is in use. The app started with port {actual} instead (config unchanged)",
  "settings.basic.serverPort.restartHint":
    "Port changed to {port}. It takes effect after restarting the app",
  "settings.basic.uiPort.title": "UI Server Port",
  "settings.basic.uiPort.auto": "Auto assign port",
  "settings.basic.uiPort.autoDesc":
    "Uses the default port {port}; automatically switches to an available port when it is occupied",
  "settings.basic.uiPort.switchedHint":
    "Port {desired} is in use. The app started with port {actual} instead (config unchanged)",
  "settings.basic.uiPort.restartHint":
    "Port changed to {port}. It takes effect after restarting the app",
  "settings.catalog.systemData": "System Data",
  "settings.catalog.systemData.vars": "Variables",
  "settings.catalog.systemData.tags": "Tags",
  "settings.catalog.systemData.members": "Members",
  "settings.catalog.systemData.i18nTexts": "I18n Texts",
  "settings.catalog.components": "Components",
  "settings.catalog.components.validateRules": "Validate Rules",
  "settings.catalog.components.icons": "Icons",
  "settings.catalog.components.addBar": "Add Bar",
};
