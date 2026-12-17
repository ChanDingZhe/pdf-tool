document.addEventListener('DOMContentLoaded', () => {
  try {
    Saf.init();
    PdfModule.init();
  } catch (err) {
    console.error('Init failed:', err);
  }
});