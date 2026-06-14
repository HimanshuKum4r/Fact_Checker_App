/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Parses raw PDF files client-side using PDF.js.
 * Returns the plain string text compiled from all document pages.
 */
export async function extractTextFromPdf(file: File, onProgress?: (percent: number) => void): Promise<string> {
  return new Promise((resolve, reject) => {
    const fileReader = new FileReader();

    fileReader.onload = async (event) => {
      const typedarray = new Uint8Array(event.target?.result as ArrayBuffer);
      
      // Ensure pdfjsLib is loaded globally
      const pdfjsLib = (window as any).pdfjsLib;
      if (!pdfjsLib) {
        return reject(new Error("PDF parsing engine is still loading. Please try again in secondary seconds."));
      }

      try {
        const loadingTask = pdfjsLib.getDocument({ data: typedarray });
        const pdf = await loadingTask.promise;
        const totalPages = pdf.numPages;
        let compiledText = "";

        for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
          const page = await pdf.getPage(pageNum);
          const textContent = await page.getTextContent();
          const pageItems: any[] = textContent.items;

          // Join strings on the page
          const pageText = pageItems.map((item) => item.str).join(" ");
          compiledText += pageText + "\n\n";

          if (onProgress) {
            const pct = Math.round((pageNum / totalPages) * 100);
            onProgress(pct);
          }
        }

        resolve(compiledText.trim());
      } catch (error: any) {
        reject(new Error(`Corrupted or encrypted PDF encountered: ${error.message || error}`));
      }
    };

    fileReader.onerror = () => {
      reject(new Error("File reading operation encountered an unexpected physical storage error."));
    };

    fileReader.readAsArrayBuffer(file);
  });
}
