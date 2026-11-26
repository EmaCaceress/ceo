import React, { useEffect, useMemo, useState } from "react";
import "./Suscribers.scss";
import toast from "react-hot-toast";
import { refreshSuscribers } from "../../server/server";
import { ResetIcon } from "../capturer/Live";

// =====================================================================
// TIPOS
// =====================================================================

type EstadoAbonado = "UP" | "DOWN";

export interface Abonado {
  idCliente: string;
  estado: EstadoAbonado;
  nodoCmts: string;
  nodo: string;
  modelo: string;
  tipoCliente: string;
  fechaCaida: string | null;
  cliente: string;
  calle: string;
  nro: string;
  piso: string;
  depto: string;
  direccionCompleta: string;
  idEdificio: string;
  pwrDs: number | null;
  pwrUs: number | null;
  pwrUsRxCmts: number | null;
  snrDs: number | null;
  snrUs: number | null;
  dsFecPre: number | null;
  dsFecPost: number | null;
  usFecPre: number | null;
  usFecPost: number | null;
  mtr: number | null;
  firma: string | null;
  cmPnmSeveridad: string | null;
}

type FiltroDiagnostico = "conteoDs" | "conteoUs" | "niveles" | "snrBaja" | "firmaAmarilla" | "firmaRoja";

interface AbonadoFilters {
  altura: string;
  idCliente: string;
  calle: string;
  all: boolean;
  up: boolean;
  down: boolean;
  diagnosticos: FiltroDiagnostico[];
}

const EMPTY_FILTERS: AbonadoFilters = {
  altura: "",
  idCliente: "",
  calle: "",
  all: true,
  up: false,
  down: false,
  diagnosticos: [],
};

// =====================================================================
// COLUMNAS — fuente única para el modal de detalle y la tabla de
// exportación a PDF, así no hay que mantener dos listas de campos.
// =====================================================================

const ESTADO_LABEL: Record<EstadoAbonado, string> = {
  UP: "Arriba",
  DOWN: "Caído",
};

const FILTROS_ESTADO = [
  { clave: "all", label: "Todos" },
  { clave: "up", label: ESTADO_LABEL.UP },
  { clave: "down", label: ESTADO_LABEL.DOWN },
] as const;

const formatValue = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "-";
  return String(value);
};

const formatScientific = (value: number | null | undefined) => {
  if (value == null || !Number.isFinite(value)) return "-";
  if (value === 0) return "0";

  return value.toExponential(1).replace(/\.0(?=e)/, "");
};

const formatPercentage = (value: number | null | undefined) => {
  if (value == null || !Number.isFinite(value)) return "-";

  const percent = value * 100;
  const formatted = percent.toFixed(1).replace(/\.0$/, "");
  if (percent !== 0 && Number(formatted) === 0) {
    // Quita los ceros entre la coma y la primera cifra significativa.
    const [mantisa] = formatScientific(percent).split("e");
    const compacto = (Number(mantisa) / 10).toFixed(2).replace(/0$/, "");
    return `${compacto.replace(".", ",")}%`;
  }

  return `${formatted}%`;
};

const tieneConteo = (valor: number | null) => Number.isFinite(valor) && valor !== 0;

const tieneSnrBaja = (valor: number | null) => valor != null && Number.isFinite(valor) && valor <= 30;

const severidadFirma = (abonado: Abonado) => abonado.cmPnmSeveridad?.trim().toUpperCase();

const distanciaAlLimite = (valor: number | null, minimo: number, maximo: number) => {
  if (valor == null || !Number.isFinite(valor)) return Infinity;
  return Math.min(valor - minimo, maximo - valor);
};

const distanciaLimitePotencia = (abonado: Abonado) => Math.min(
  distanciaAlLimite(abonado.pwrDs, -10, 10),
  distanciaAlLimite(abonado.pwrUs, 38, 51),
);

const FILTROS_DIAGNOSTICO: {
  clave: FiltroDiagnostico;
  label: string;
  color: "ds" | "us" | "warning" | "danger";
  coincide: (abonado: Abonado) => boolean;
}[] = [
  {
    clave: "conteoDs",
    label: "Conteo DS",
    color: "ds",
    coincide: (a) => tieneConteo(a.dsFecPre) || tieneConteo(a.dsFecPost),
  },
  {
    clave: "conteoUs",
    label: "Conteo US",
    color: "us",
    coincide: (a) => tieneConteo(a.usFecPre) || tieneConteo(a.usFecPost),
  },
  {
    clave: "niveles",
    label: "Niveles fuera de rango",
    color: "danger",
    coincide: (a) => distanciaLimitePotencia(a) < 0,
  },
  {
    clave: "snrBaja",
    label: "SNR baja (US / DS)",
    color: "warning",
    coincide: (a) => tieneSnrBaja(a.snrUs) || tieneSnrBaja(a.snrDs),
  },
  {
    clave: "firmaAmarilla",
    label: "Firmas amarillas",
    color: "warning",
    coincide: (a) => severidadFirma(a) === "AMARILLO",
  },
  {
    clave: "firmaRoja",
    label: "Firmas rojas",
    color: "danger",
    coincide: (a) => severidadFirma(a) === "ROJO",
  },
];

interface AbonadoColumn {
  key: string;
  label: string;
  group?: "CM Power" | "CM SNR";
  accessor: (abonado: Abonado) => string;
}

const ABONADO_COLUMNS: AbonadoColumn[] = [
  { key: "estado", label: "Estado", accessor: (a) => ESTADO_LABEL[a.estado] },
  { key: "nodoCmts", label: "Nodo Cmts", accessor: (a) => formatValue(a.nodoCmts) },
  { key: "nodo", label: "Nodo", accessor: (a) => formatValue(a.nodo) },
  { key: "modelo", label: "Modelo", accessor: (a) => formatValue(a.modelo) },
  { key: "tipoCliente", label: "Tipo cliente", accessor: (a) => formatValue(a.tipoCliente) },
  { key: "fechaCaida", label: "Fecha Caída", accessor: (a) => formatValue(a.fechaCaida) },
  { key: "cliente", label: "Cliente", accessor: (a) => formatValue(a.cliente) },
  { key: "calle", label: "Calle", accessor: (a) => formatValue(a.calle) },
  { key: "nro", label: "Nro", accessor: (a) => formatValue(a.nro) },
  { key: "piso", label: "Piso", accessor: (a) => formatValue(a.piso) },
  { key: "depto", label: "Depto", accessor: (a) => formatValue(a.depto) },
  { key: "direccionCompleta", label: "Dirección Ext. Completa", accessor: (a) => formatValue(a.direccionCompleta) },
  { key: "pwrDs", label: "Pwr Ds", group: "CM Power", accessor: (a) => formatValue(a.pwrDs) },
  { key: "pwrUs", label: "Pwr Us", group: "CM Power", accessor: (a) => formatValue(a.pwrUs) },
  { key: "pwrUsRxCmts", label: "Pwr Us RxCmts", group: "CM Power", accessor: (a) => formatValue(a.pwrUsRxCmts) },
  { key: "snrDs", label: "SNR Ds", group: "CM SNR", accessor: (a) => formatValue(a.snrDs) },
  { key: "snrUs", label: "SNR Us", group: "CM SNR", accessor: (a) => formatValue(a.snrUs) },
  { key: "dsFecPre", label: "Ds FecPre", accessor: (a) => formatScientific(a.dsFecPre) },
  { key: "dsFecPost", label: "Ds FecPost", accessor: (a) => formatScientific(a.dsFecPost) },
  { key: "usFecPre", label: "Us FecPre", accessor: (a) => formatPercentage(a.usFecPre) },
  { key: "usFecPost", label: "Us FecPost", accessor: (a) => formatPercentage(a.usFecPost) },
  { key: "mtr", label: "MTR", accessor: (a) => formatValue(a.mtr) },
  { key: "cmPnmSeveridad", label: "cmPnm.severidad", accessor: (a) => formatValue(a.cmPnmSeveridad) },
  { key: "idEdificio", label: "ID Edificio", accessor: (a) => formatValue(a.idEdificio) },
];

const normalizarCalle = (calle: string) => calle.trim().replace(/\s+/g, " ");

const ordenarAbonados = (abonados: Abonado[]): Abonado[] => {
    return [...abonados].sort((a, b) => {
      const porCalle = normalizarCalle(a.calle).localeCompare(normalizarCalle(b.calle), "es", {
        sensitivity: "base",
        numeric: true,
      });
      if (porCalle !== 0) return porCalle;
  
      const nroA = Number(a.nro);
      const nroB = Number(b.nro);
      const esValidoA = a.nro !== "" && !Number.isNaN(nroA);
      const esValidoB = b.nro !== "" && !Number.isNaN(nroB);
  
      if (esValidoA && esValidoB) return nroA - nroB;
      if (esValidoA) return -1;
      if (esValidoB) return 1;
      return 0;
    });
  };

const Suscribers: React.FC = () => {
  // Nodo que se escribe en el primer input (el que dispara el fetch).
  const [nodoInput, setNodoInput] = useState("");
  const upNodo = (e: string) => {
    setNodoInput(e);
    localStorage.setItem("nodo", e);
}

  // Nodo que efectivamente se consultó por última vez (para filename,
  // validaciones, etc). Se separa de `nodoInput` para que si el usuario
  // sigue tipeando ahí no se rompa lo que ya se buscó.
  const [nodoConsultado, setNodoConsultado] = useState("");

  // Filtros secundarios (altura / calle / idCliente), solo tienen sentido
  // una vez que ya hay abonados cargados para un nodo.
  const [filters, setFilters] = useState<AbonadoFilters>(EMPTY_FILTERS);

  // Todos los abonados que devolvió el fetch para `nodoConsultado`.
  // null = todavía no se buscó ningún nodo.
  const [abonadosNodo, setAbonadosNodo] = useState<Abonado[] | null>(null);

  // Subconjunto de `abonadosNodo` luego de aplicar los filtros secundarios.
  const resultados = useMemo((): Abonado[] | null => {
    if (!abonadosNodo) return null;
    const filtroCalle = normalizarCalle(filters.calle).toLocaleLowerCase("es");
    const filtrosDiagnostico = FILTROS_DIAGNOSTICO.filter(({ clave }) => filters.diagnosticos.includes(clave));
  
    return abonadosNodo.filter((abonado) => {
      const matchesAltura =
        !filters.altura ||
        abonado.nro.includes(filters.altura.trim());
  
      const matchesIdCliente =
        !filters.idCliente ||
        abonado.idCliente.includes(filters.idCliente.trim());
  
      const matchesCalle =
        !filtroCalle ||
        normalizarCalle(abonado.calle).toLocaleLowerCase("es").includes(filtroCalle);
  
      const matchesStatus =
        filters.all ||
        (filters.up && String(abonado.estado).trim().toUpperCase() === "UP") ||
        (filters.down && String(abonado.estado).trim().toUpperCase() === "DOWN");
  
      return (
        matchesAltura &&
        matchesIdCliente &&
        matchesCalle &&
        matchesStatus &&
        filtrosDiagnostico.every(({ coincide }) => coincide(abonado))
      );
    });
  }, [abonadosNodo, filters]);

  const gruposPorCalle = useMemo(() => {
    const grupos = new Map<string, { calle: string; abonados: Abonado[] }>();

    for (const abonado of resultados ?? []) {
      const calle = normalizarCalle(abonado.calle);
      const clave = calle === "-" ? "" : calle.toLocaleLowerCase("es");
      const grupo = grupos.get(clave);

      if (grupo) {
        grupo.abonados.push(abonado);
      } else {
        grupos.set(clave, { calle: clave ? calle : "Sin calle informada", abonados: [abonado] });
      }
    }

    return Array.from(grupos.entries());
  }, [resultados]);

  const [isFetchingNodo, setIsFetchingNodo] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [abonadoSeleccionado, setAbonadoSeleccionado] = useState<Abonado | null>(null);

  // -------------------------------------------------------------------
  // 1) Buscar el nodo -> trae TODOS los abonados de ese nodo.
  //    Importante: recibe el evento y llama preventDefault, si no el
  //    <form> hace su submit nativo y recarga la página entera.
  // -------------------------------------------------------------------

  useEffect(() => {
    setNodoInput(localStorage.getItem("nodo") || "");
  }, []);


  const getSuscribers = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();

    const nodo = nodoInput.trim();

    if (!nodo) {
      toast.error("Ingresá un nodo para poder buscar");
      return;
    }

    try {
      setIsFetchingNodo(true);

      const response = await refreshSuscribers({ nodo });
      if (!response) return;
      const data = ordenarAbonados(response);

      setAbonadosNodo(data);
      setNodoConsultado(nodo);

      // Al traer un nodo nuevo se resetean los filtros secundarios; los
      // resultados se recalculan solos (ver `resultados` más abajo, con
      // useMemo) y de entrada muestran todos los abonados del nodo.
      setFilters(EMPTY_FILTERS);

      if (!data.length) {
        toast("No se encontraron abonados para ese nodo", { icon: "ℹ️" });
      }
    } catch {
      toast.error("Error obteniendo abonados");
      setAbonadosNodo(null);
    } finally {
      setIsFetchingNodo(false);
    }
  };


  const handleFilterChange =
    (field: "altura" | "idCliente" | "calle") =>
    (event: React.ChangeEvent<HTMLInputElement>): void => {
      setFilters((prev) => ({ ...prev, [field]: event.target.value }));
    };

  const handleStatusFilter = (status: "all" | "up" | "down") => {
    setFilters((prev) => ({
      ...prev,
      all: status === "all",
      up: status === "up",
      down: status === "down",
    }));
  };

  const toggleDiagnostico = (diagnostico: FiltroDiagnostico) => {
    setFilters((prev) => ({
      ...prev,
      diagnosticos: prev.diagnosticos.includes(diagnostico)
        ? prev.diagnosticos.filter((activo) => activo !== diagnostico)
        : [...prev.diagnosticos, diagnostico],
    }));
  };
  const handleDownload = async (): Promise<void> => {
    if (!abonadosNodo || !abonadosNodo.length) {
      toast.error("No hay abonados para exportar en ese nodo");
      return;
    }

    try {
      setIsDownloading(true);

      const { descargarPlanillaAbonados } = await import("./descargarPlanillaAbonados");
      descargarPlanillaAbonados(
        nodoConsultado.toUpperCase(),
        ABONADO_COLUMNS,
        abonadosNodo,
      );
    } catch {
      toast.error("Error generando la planilla");
    } finally {
      setIsDownloading(false);
    }
  };

  // Ya se hizo al menos una búsqueda de nodo (haya devuelto datos o no).
  const hayNodoConsultado = abonadosNodo !== null;

  return (
    <main className="suscribers">
      <section className="suscribers__container">
        <header className="suscribers__header">
          <div className="suscribers__heading">
            <h1 className="suscribers__title">Abonados</h1>

            <p className="suscribers__description">
              Consulta y descarga la lista de abonados de un nodo.
            </p>
          </div>

          <form className="suscribers__field" onSubmit={getSuscribers}>
            <input
              className="suscribers__field-input"
              type="text"
              value={nodoInput}
              onChange={(event) => upNodo(event.target.value.toUpperCase().replace(/\s/g, ""))}
              placeholder="Ej: RE18L"
              autoComplete="off"
            />
            <button className="monitoring__search-button" type="submit" disabled={isFetchingNodo}>
                <ResetIcon className="suscribers__img"/>
            </button>
          </form>
        </header>

        {isFetchingNodo && (
          <div className="suscribers__loading">
            <span className="suscribers__loader" />
            <p className="suscribers__loading-text">Buscando abonados del nodo...</p>
          </div>
        )}

        {/* El form de filtros, el botón de descarga y el listado solo
            tienen sentido una vez que ya se consultó un nodo. */}
        {!isFetchingNodo && hayNodoConsultado && (
          <>
            <div className="suscribers__download">
              <button
                type="button"
                className="suscribers__download-button"
                onClick={handleDownload}
                disabled={isDownloading}
              >
                {isDownloading ? "Generando..." : "Descargar planilla (PDF)"}
              </button>
            </div>

            <section className="suscribers__search" aria-labelledby="suscribers-filters-title">
              <h2 id="suscribers-filters-title" className="suscribers__filters-title">
                Filtros de abonados
              </h2>

              <label className="suscribers__field--filter">
                <span className="suscribers__field-label">Altura</span>
                <input
                  className="suscribers__field-input"
                  type="text"
                  value={filters.altura}
                  onChange={handleFilterChange("altura")}
                  placeholder="Ej: 1234"
                  autoComplete="off"
                />
              </label>

              <label className="suscribers__field--filter">
                <span className="suscribers__field-label">ID cliente</span>
                <input
                  className="suscribers__field-input"
                  type="text"
                  value={filters.idCliente}
                  onChange={handleFilterChange("idCliente")}
                  placeholder="Ej: 100234"
                  autoComplete="off"
                />
              </label>

              <label className="suscribers__field--filter">
                <span className="suscribers__field-label">Calle</span>
                <input
                  className="suscribers__field-input"
                  type="text"
                  value={filters.calle}
                  onChange={handleFilterChange("calle")}
                  placeholder="Ej: San Martín"
                  autoComplete="off"
                />
              </label>

              <div className="suscribers__filter-buttons">
                <div className="suscribers__status" role="group" aria-label="Filtros de estado">
                  {FILTROS_ESTADO.map(({ clave, label }) => (
                    <button
                      key={clave}
                      type="button"
                      className={`suscribers__filter-button suscribers__filter-button--${clave}`}
                      aria-pressed={filters[clave]}
                      onClick={() => handleStatusFilter(clave)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="suscribers__diagnostic-filters" role="group" aria-label="Filtros de diagnóstico">
                  {FILTROS_DIAGNOSTICO.map(({ clave, label, color }) => (
                    <button
                      key={clave}
                      type="button"
                      className={`suscribers__filter-button suscribers__filter-button--${color}`}
                      aria-pressed={filters.diagnosticos.includes(clave)}
                      onClick={() => toggleDiagnostico(clave)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            <label className="suscribers__description"> Se encontraron {resultados?.length} abonados</label>

            {gruposPorCalle.map(([clave, { calle, abonados }]) => (
              <section key={clave} className="suscribers__street">
                <h2 className="suscribers__street-title">{calle}</h2>
                <ul className="suscribers__results">
                  {abonados.map((abonado, index) => (
                    <li key={`${abonado.idCliente || "sin-id"}-${index}`}>
                      <AbonadoCard abonado={abonado} onSelect={setAbonadoSeleccionado} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}

            {resultados && resultados.length === 0 && (
              <div className="suscribers__empty">
                <span className="suscribers__empty-icon">⌁</span>
                <h2 className="suscribers__empty-title">Sin resultados</h2>
                <p className="suscribers__empty-text">
                  No encontramos abonados con esos filtros. Probá ajustarlos.
                </p>
              </div>
            )}
          </>
        )}

        {!isFetchingNodo && !hayNodoConsultado && (
          <div className="suscribers__empty">
            <span className="suscribers__empty-icon">
              <ResetIcon className="suscribers__img"/>
            </span>
            <h2 className="suscribers__empty-title">Buscá un abonado</h2>
            <p className="suscribers__empty-text">Ingresá un nodo para empezar a buscar.</p>
          </div>
        )}
      </section>

      {abonadoSeleccionado && (
        <AbonadoModal abonado={abonadoSeleccionado} onClose={() => setAbonadoSeleccionado(null)} />
      )}
    </main>
  );
};

const formatearConteo = (
  pre: number | null,
  post: number | null,
  formatear: typeof formatScientific,
) => {
  const partes = [];
  if (tieneConteo(pre)) partes.push(`Pre ${formatear(pre)}`);
  if (tieneConteo(post)) partes.push(`Post ${formatear(post)}`);
  return partes.join(" · ");
};

const datoDireccion = (valor: string) => {
  const texto = String(valor ?? "").trim();
  return texto === "-" ? "" : texto;
};

interface AbonadoCardProps {
  abonado: Abonado;
  onSelect: (abonado: Abonado) => void;
}

const AbonadoCard: React.FC<AbonadoCardProps> = ({ abonado, onSelect }) => {
  const altura = datoDireccion(abonado.nro);
  const piso = datoDireccion(abonado.piso);
  const depto = datoDireccion(abonado.depto);
  const conteoDs = formatearConteo(abonado.dsFecPre, abonado.dsFecPost, formatScientific);
  const conteoUs = formatearConteo(abonado.usFecPre, abonado.usFecPost, formatPercentage);
  const severidad = severidadFirma(abonado);
  const diagnosticos: { texto: string; tipo: "ds" | "us" | "warning" | "danger" }[] = [];

  if (conteoDs) diagnosticos.push({ texto: `Conteo DS · ${conteoDs}`, tipo: "ds" });
  if (conteoUs) diagnosticos.push({ texto: `Conteo US · ${conteoUs}`, tipo: "us" });

  if (severidad === "AMARILLO") {
    diagnosticos.push({ texto: "Firma amarilla", tipo: "warning" });
  } else if (severidad === "ROJO") {
    diagnosticos.push({ texto: "Firma roja", tipo: "danger" });
  }

  const snr = [
    { canal: "DS", valor: abonado.snrDs },
    { canal: "US", valor: abonado.snrUs },
  ];

  for (const { canal, valor } of snr) {
    if (tieneSnrBaja(valor)) {
      diagnosticos.push({ texto: `SNR ${canal} ${valor} dB`, tipo: "warning" });
    }
  }

  const distancia = distanciaLimitePotencia(abonado);

  if (distancia < 0) {
    diagnosticos.push({ texto: "Niveles fuera de rango", tipo: "danger" });
  } else if (distancia <= 2) {
    diagnosticos.push({ texto: "Niveles al límite", tipo: "warning" });
  }

  return (
    <button type="button" className="suscribers__result-card" onClick={() => onSelect(abonado)}>
      <span className={`suscribers__result-status suscribers__result-status--${abonado.estado.toLowerCase()}`} />

      <span className="suscribers__result-info">
        <span className="suscribers__result-direccion">
          <strong>{altura || "Sin altura"}</strong>
          {piso && <span>Piso {piso}</span>}
          {depto && <span>Depto {depto}</span>}
        </span>

        {diagnosticos.length > 0 && (
          <span className="suscribers__result-diagnostics">
            {diagnosticos.map(({ texto, tipo }) => (
              <span key={texto} className={`suscribers__result-pill suscribers__result-pill--${tipo}`}>
                {texto}
              </span>
            ))}
          </span>
        )}
      </span>

      <span className="suscribers__result-estado">{ESTADO_LABEL[abonado.estado]}</span>
    </button>
  );
};

// =====================================================================
// MODAL DE DETALLE
// =====================================================================

interface AbonadoModalProps {
  abonado: Abonado;
  onClose: () => void;
}

const CopyNumberButton = ({ value, label }: { value: string; label: string }) => {
  const number = formatValue(value).trim();
  if (!number || number === "-") return null;

  const copyNumber = async () => {
    try {
      await navigator.clipboard.writeText(number);
      toast.success(`${label} copiado`);
    } catch {
      toast.error(`No se pudo copiar el ${label.toLowerCase()}`);
    }
  };

  return (
    <button
      type="button"
      className="suscribers__modal-copy"
      aria-label={`Copiar ${label.toLowerCase()}`}
      title={`Copiar ${label.toLowerCase()}`}
      onClick={copyNumber}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <rect x="8" y="8" width="12" height="12" rx="2" />
        <path d="M16 5V4H6a2 2 0 0 0-2 2v10h1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
};

const AbonadoModal: React.FC<AbonadoModalProps> = ({ abonado, onClose }) => {
  const handleOverlayClick = (event: React.MouseEvent<HTMLDivElement>): void => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  return (
    <div className="suscribers__modal-overlay" onClick={handleOverlayClick}>
      <div className="suscribers__modal" role="dialog" aria-modal="true">
        <header className="suscribers__modal-header">
          <div>
            <div className="suscribers__modal-copy-row">
              <h2 className="suscribers__modal-title">{abonado.cliente}</h2>
              <CopyNumberButton value={abonado.idCliente} label="Número de cliente" />
            </div>
            <p className="suscribers__modal-subtitle">{abonado.direccionCompleta}</p>
          </div>

          <button type="button" className="suscribers__modal-close" onClick={onClose} aria-label="Cerrar">
            ✕
          </button>
        </header>

        <span className={`suscribers__modal-badge suscribers__modal-badge--${abonado.estado.toLowerCase()}`}>
          {ESTADO_LABEL[abonado.estado]}
        </span>

        <div className="suscribers__modal-grid">
          {ABONADO_COLUMNS.filter(
            (column) => !["estado", "calle", "direccionCompleta"].includes(column.key)
          ).map((column) => (
            <div key={column.key} className="suscribers__modal-item">
              <span className="suscribers__modal-item-label">{column.label}</span>
              <div className="suscribers__modal-copy-row">
                <strong className="suscribers__modal-item-value">{column.accessor(abonado)}</strong>
                {column.key === "idEdificio" && (
                  <CopyNumberButton value={abonado.idEdificio} label="Número de edificio" />
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Suscribers;
