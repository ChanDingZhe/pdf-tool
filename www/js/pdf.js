/* Images -> PDF (offline) */
const PdfModule = (() => {
  let selectedImages = [];
  let fileInput, imgListEl, genPdfBtn, pdfNameEl;
  let isBound = false;
  let lastResult = { path: null, uri: null };

  function readFileAsDataURL(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.readAsDataURL(file);
    });
  }

  function loadImageObj(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Image load failed'));
      img.src = src;
    });
  }

  function renderImageList() {
    if (!imgListEl) return;
    imgListEl.innerHTML = '';
    selectedImages.forEach((img, index) => {
      const div = document.createElement('div');
      div.className = 'img-item';
      div.innerHTML = `
        <img src="${img.dataUrl}" />
        <div class="img-info">Page ${index + 1} · ${img.name}</div>
        <div class="img-actions">
          ${index > 0 ? '<button data-action="up" type="button">↑</button>' : ''}
          ${index < selectedImages.length - 1 ? '<button data-action="down" type="button">↓</button>' : ''}
          <button class="del" data-action="remove" type="button">✕</button>
        </div>
      `;
      div.querySelector('[data-action="up"]')?.addEventListener('click', () => moveImg(index, -1));
      div.querySelector('[data-action="down"]')?.addEventListener('click', () => moveImg(index, 1));
      div.querySelector('[data-action="remove"]')?.addEventListener('click', () => removeImg(index));
      imgListEl.appendChild(div);
    });
    if (genPdfBtn) {
      genPdfBtn.disabled = selectedImages.length === 0;
      genPdfBtn.textContent = `Generate PDF (${selectedImages.length})`;
    }
  }

  function moveImg(index, dir) {
    const target = index + dir;
    if (target < 0 || target >= selectedImages.length) return;
    [selectedImages[index], selectedImages[target]] = [selectedImages[target], selectedImages[index]];
    renderImageList();
  }
  function removeImg(index) { selectedImages.splice(index, 1); renderImageList(); }
  function clearImages() { selectedImages = []; renderImageList(); }

  async function generatePDF() {
    if (selectedImages.length === 0) return;
    genPdfBtn.disabled = true;
    genPdfBtn.textContent = 'Generating...';
    try {
      if (!window.jspdf || !window.jspdf.jsPDF) throw new Error('jsPDF not loaded');
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4' });
      const pageW = 210, pageH = 297, margin = 10;
      const maxW = pageW - margin * 2, maxH = pageH - margin * 2;

      for (let i = 0; i < selectedImages.length; i++) {
        if (i > 0) doc.addPage();
        const imgObj = await loadImageObj(selectedImages[i].dataUrl);
        const ratio = Math.min(maxW / imgObj.width, maxH / imgObj.height);
        const drawW = imgObj.width * ratio, drawH = imgObj.height * ratio;
        doc.addImage(selectedImages[i].dataUrl, 'JPEG', (pageW - drawW) / 2, (pageH - drawH) / 2, drawW, drawH);
      }

      let fileName = pdfNameEl ? pdfNameEl.value.trim() : '';
      if (!fileName) {
        const now = new Date();
        fileName = `PDF_${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}_${String(now.getHours()).padStart(2,'0')}${String(now.getMinutes()).padStart(2,'0')}`;
      }
      if (!fileName.toLowerCase().endsWith('.pdf')) fileName += '.pdf';

      const base64Data = doc.output('datauristring').split(',')[1];
      const res = await Saf.saveFile(fileName, 'application/pdf', base64Data);

      if (!res.ok) {
        doc.save(fileName);
        lastResult = { path: fileName, uri: null };
      } else {
        lastResult = { path: res.displayPath, uri: Saf.getLastSaved().uri };
      }

      // 显示操作弹窗
      showActionModal(lastResult.path);
      clearImages();
    } catch (err) {
      console.error(err);
      alert('Generate PDF failed: ' + err.message);
    } finally {
      genPdfBtn.disabled = false;
      renderImageList();
    }
  }

  function showActionModal(filePath) {
    const modal = document.getElementById('actionModal');
    const el = document.getElementById('actionFilePath');
    if (el) el.textContent = 'Saved to:\n' + filePath;
    if (modal) modal.classList.add('show');
  }

  function closeActionModal() {
    const modal = document.getElementById('actionModal');
    if (modal) modal.classList.remove('show');
  }

  function openPdf() {
    closeActionModal();
    if (!lastResult.path) { alert('No file to open'); return; }
    if (window.NativeSAF && window.NativeSAF.openPdf) {
      window.NativeSAF.openPdf(lastResult.path, lastResult.uri);
    } else {
      alert('Open not available in this environment');
    }
  }

  function sharePdf() {
    closeActionModal();
    if (!lastResult.path) { alert('No file to share'); return; }
    if (window.NativeSAF && window.NativeSAF.sharePdf) {
      window.NativeSAF.sharePdf(lastResult.path, lastResult.uri);
    } else {
      alert('Share not available in this environment');
    }
  }

  function openFolder() {
    closeActionModal();
    if (!lastResult.path) { alert('No folder info'); return; }
    if (window.NativeSAF && window.NativeSAF.openFolder) {
      window.NativeSAF.openFolder(lastResult.path, lastResult.uri);
    } else {
      alert('Open folder not available in this environment');
    }
  }

  function init() {
    if (isBound) return;
    isBound = true;
    fileInput = document.getElementById('fileInput');
    imgListEl = document.getElementById('imgList');
    genPdfBtn = document.getElementById('genPdfBtn');
    pdfNameEl = document.getElementById('pdfName');
    if (!fileInput || !imgListEl) return;

    fileInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files);
      for (const file of files) {
        const dataUrl = await readFileAsDataURL(file);
        selectedImages.push({ name: file.name, dataUrl });
      }
      fileInput.value = '';
      renderImageList();
    });

    document.querySelector('[data-action="pick-pdf-images"]')?.addEventListener('click', () => fileInput.click());
    document.querySelector('[data-action="generate-pdf"]')?.addEventListener('click', generatePDF);
    document.querySelector('[data-action="clear-pdf-images"]')?.addEventListener('click', clearImages);
    document.querySelector('[data-action="close-action-modal"]')?.addEventListener('click', closeActionModal);
    document.querySelector('[data-action="open-pdf"]')?.addEventListener('click', openPdf);
    document.querySelector('[data-action="share-pdf"]')?.addEventListener('click', sharePdf);
    document.querySelector('[data-action="open-folder"]')?.addEventListener('click', openFolder);

    renderImageList();
  }

  return { init };
})();