import { jsPDF } from "jspdf";
import { autoTable } from "jspdf-autotable";
import type { Abonado } from "./Suscribers";

interface ColumnaPlanilla {
  key: string;
  label: string;
  group?: string;
  accessor: (abonado: Abonado) => string;
}

type ColorRgb = [number, number, number];

const COLORES_SEVERIDAD: Record<string, ColorRgb> = {
  VERDE: [187, 247, 208],
  AMARILLO: [254, 243, 199],
  ROJO: [254, 226, 226],
};

const COLORES_ESTADO: Record<Abonado["estado"], ColorRgb> = {
  UP: [30, 115, 63],
  DOWN: [184, 39, 56],
};

const VERDE_PAJA: ColorRgb = [117, 116, 60];
const ROJO_PASTEL: ColorRgb = [178, 82, 98];

function colorConteoDs(valor: number | null) {
  if (valor == null || !Number.isFinite(valor)) return 0;
  if (valor >= 1e-5) return ROJO_PASTEL;
  if (valor >= 1e-6) return VERDE_PAJA;
  return 0;
}

function colorConteoUs(valor: number | null) {
  if (valor == null || !Number.isFinite(valor)) return 0;
  if (valor > 0.05) return ROJO_PASTEL;
  if (valor > 0.01) return VERDE_PAJA;
  return 0;
}

export function descargarPlanillaAbonados(
  nodo: string,
  columnas: ColumnaPlanilla[],
  abonados: Abonado[],
) {
  const grupos: { content: string; colSpan: number }[] = [];

  for (const { group = "" } of columnas) {
    const anterior = grupos[grupos.length - 1];
    if (anterior?.content === group) {
      anterior.colSpan += 1;
    } else {
      grupos.push({ content: group, colSpan: 1 });
    }
  }

  const titulo = `Abonados del nodo ${nodo}`;
  const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a3", compress: true });
  const ancho = pdf.internal.pageSize.getWidth();
  const alto = pdf.internal.pageSize.getHeight();
  const margen = 24;

  pdf.setProperties({ title: titulo });
  autoTable(pdf, {
    head: [grupos, columnas.map(({ label }) => label)],
    body: abonados.map((abonado) => columnas.map(({ accessor }) => accessor(abonado))),
    margin: { top: 44, bottom: 30, left: margen, right: margen },
    showHead: "everyPage",
    rowPageBreak: "avoid",
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 3, overflow: "linebreak" },
    headStyles: { fillColor: [243, 244, 246], textColor: [17, 24, 39] },
    didParseCell: ({ cell, section, column, row }) => {
      if (section !== "body") return;

      const { key } = columnas[column.index];
      const abonado = abonados[row.index];

      switch (key) {
        case "estado": {
          const color = COLORES_ESTADO[abonado.estado];
          if (color) cell.styles.textColor = color;
          break;
        }
        case "dsFecPre":
        case "dsFecPost":
          if (abonado[key] === 0) cell.text = [""];
          cell.styles.textColor = colorConteoDs(abonado[key]);
          break;
        case "usFecPre":
        case "usFecPost":
          if (abonado[key] === 0) cell.text = [""];
          cell.styles.textColor = colorConteoUs(abonado[key]);
          break;
        case "cmPnmSeveridad": {
          const color = COLORES_SEVERIDAD[cell.text[0]?.trim().toUpperCase()];
          if (color) cell.styles.fillColor = color;
          break;
        }
      }
    },
    willDrawPage: () => {
      pdf.setFont("helvetica", "bold").setFontSize(14).setTextColor(17, 24, 39);
      pdf.text(titulo, margen, 30);
    },
  });

  const paginas = pdf.getNumberOfPages();
  for (let pagina = 1; pagina <= paginas; pagina += 1) {
    pdf.setPage(pagina).setFont("helvetica", "normal").setFontSize(9).setTextColor(75, 85, 99);
    pdf.text(`${abonados.length} abonados · Página ${pagina} de ${paginas}`, ancho - margen, alto - 14, { align: "right" });
  }

  pdf.save(`abonados_${nodo}.pdf`);
}
