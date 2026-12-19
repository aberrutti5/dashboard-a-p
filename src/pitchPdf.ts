import { jsPDF } from "jspdf";

export function pitchPdf(name: string, script: string) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const teal = "#006D64", ink = "#172E3B";
  let y = 0;
  function page() {
    if (y) doc.addPage();
    doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(teal);
    doc.text("ONDA ESTUDIO", 46, 43);
    doc.text("GUION DE VENTA", 549, 43, { align: "right" });
    doc.setFontSize(19).setTextColor(ink);
    const title = doc.splitTextToSize(name, 503);
    doc.text(title, 46, 73);
    y = 86 + 22 * (title.length - 1);
    doc.setDrawColor("#90C8BF").line(46, y, 549, y);
    y += 27;
    doc.setFontSize(10).setTextColor(teal);
    doc.text(String(doc.getNumberOfPages()).padStart(2, "0"), 549, 810, {align:"right"});
  }
  page();
  for (const raw of script.replace(/[\[\]]/g, "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const heading = /^#+ /.test(line), cue = line.startsWith("*("), bullet = line.startsWith("- ");
    const label = line.replace(/^(#+ |> |\- )/, "").replace(/\*/g, "");
    const size = heading ? 15 : cue ? 11 : 12;
    const step = size * 1.34;
    function style() {
      doc.setFont("helvetica", heading ? "bold" : cue ? "italic" : "normal")
         .setFontSize(size).setTextColor(heading || cue ? teal : ink);
    }
    style();
    const rows: string[] = doc.splitTextToSize(label, bullet ? 485 : 503);
    if ((y > 300 && (line.startsWith("Ustedes, según") || label.startsWith("5. Explicar"))) ||
        (y > 160 && y + step * rows.length + (heading ? 40 : 0) > 792)) page();
    style();
    if (bullet) doc.text("•", 48, y);
    for (const row of rows) {
      if (y > 790) { page(); style(); }
      doc.text(row, bullet ? 64 : 46, y);
      y += step;
    }
    y += bullet ? 5 : heading ? 7 : 11;
  }
  return doc;
}
