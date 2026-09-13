/*
 * @Author: lazychun
 * @Date: 2026-09-13 23:06:09
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-13 23:06:09
 */
const WEB_FONT_OPTIONS = [
  {
    label: "common.font.yahei",
    value: "Microsoft YaHei",
  },
  {
    label: "common.font.arial",
    value: "Arial",
  },
  {
    label: "common.font.verdana",
    value: "Verdana",
  },
  {
    label: "common.font.tahoma",
    value: "Tahoma",
  },
  {
    label: "common.font.trebuchetms",
    value: "Trebuchet MS",
  },
  {
    label: "common.font.timesnewroman",
    value: "Times New Roman",
  },
  {
    label: "common.font.georgia",
    value: "Georgia",
  },
  {
    label: "common.font.garamond",
    value: "Garamond",
  },
  {
    label: "common.font.couriernew",
    value: "Courier New",
  },
  {
    label: "common.font.brushscriptmt",
    value: "Brush Script MT",
  },
];

const getFontOptions = (i18nText: (text: string) => string) => {
  return WEB_FONT_OPTIONS.map((item) => {
    return { value: item.value, label: i18nText(item.label) };
  });
};

export default { getFontOptions };
