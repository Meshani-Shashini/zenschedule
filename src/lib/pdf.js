export const exportPdf = (documentTitle = "ZenSchedule") => {
  document.title = documentTitle;
  window.print();
};
