// src/lib/pdfExport.ts
//
// Экспорт готовых A4-страниц (.pdf-page 794×1123 px) в PDF:
// html2canvas снимает каждую страницу, jsPDF складывает их в A4 без
// дополнительных полей — поля и колонтитулы уже внутри страниц.

export const REPORT_VERSION = '1.0';
export const PLANNER_VERSION = '2.0';

export async function savePagesAsPdf(
  pages: HTMLElement[],
  filename: string
): Promise<void> {
  if (pages.length === 0) throw new Error('pdf_pages_missing');
  const [html2canvasMod, jspdfMod] = await Promise.all([
    import('html2canvas'),
    import('jspdf'),
  ]);
  const html2canvas = html2canvasMod.default;
  const { jsPDF } = jspdfMod;
  const pdf = new jsPDF({
    unit: 'mm',
    format: 'a4',
    orientation: 'portrait',
    compress: true,
  });
  for (let i = 0; i < pages.length; i += 1) {
    const canvas = await html2canvas(pages[i], {
      scale: 2,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      width: 794,
      height: 1123,
      windowWidth: 1280,
      windowHeight: 1123,
      scrollX: 0,
      scrollY: 0,
    });
    const image = canvas.toDataURL('image/jpeg', 0.95);
    if (i > 0) pdf.addPage();
    pdf.addImage(image, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  }
  pdf.save(filename);
}
