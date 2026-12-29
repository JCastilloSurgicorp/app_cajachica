import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { FileSpreadsheet, X, AlertCircle } from 'lucide-react';
import { fetchAuth, extraerMensajeError } from '../utils/fetchAuth';

const API_URL = import.meta.env.DEV ? '' : (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

const ESTADOS = [
  { clave: 'falta_aprobar', etiqueta: 'Falta aprobar', activo: 'bg-amber-50 border-amber-400 text-amber-800' },
  { clave: 'aprobado', etiqueta: 'Aprobados', activo: 'bg-emerald-50 border-emerald-400 text-emerald-800' },
  { clave: 'revisado', etiqueta: 'Revisados', activo: 'bg-sky-50 border-sky-400 text-sky-800' },
];

const formatearFechaInput = (fecha) =>
  `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;

/**
 * Modal para descargar en Excel el reporte detallado de gastos por tipo de caja,
 * según rango de fechas y estado. Por defecto solo incluye las áreas asignadas al usuario.
 */
const ModalReporteRequerimientos = ({ puedeElegirTodas, alCerrar, alDescargar }) => {
  const [desde, setDesde] = useState(() => {
    const hoy = new Date();
    return formatearFechaInput(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  });
  const [hasta, setHasta] = useState(() => formatearFechaInput(new Date()));
  const [estados, setEstados] = useState(() => ESTADOS.map((e) => e.clave));
  const [todasLasAreas, setTodasLasAreas] = useState(false);
  const [descargando, setDescargando] = useState(false);
  const [error, setError] = useState('');

  const rangoInvalido = Boolean(desde && hasta && desde > hasta);
  const puedeDescargar = Boolean(desde && hasta) && !rangoInvalido && estados.length > 0 && !descargando;

  const alternarEstado = (clave) => {
    setError('');
    setEstados((previos) => (previos.includes(clave) ? previos.filter((e) => e !== clave) : [...previos, clave]));
  };

  const cerrar = () => {
    if (!descargando) alCerrar();
  };

  const descargar = async () => {
    setDescargando(true);
    setError('');
    try {
      const params = new URLSearchParams({ desde, hasta, estados: estados.join(',') });
      if (todasLasAreas) params.set('todas_las_areas', 'true');
      const respuesta = await fetchAuth(`${API_URL}/Requerimiento_CajaChica/exportar_excel/?${params.toString()}`);
      if (!respuesta.ok) throw new Error(await extraerMensajeError(respuesta));

      const urlBlob = URL.createObjectURL(await respuesta.blob());
      const enlace = document.createElement('a');
      enlace.href = urlBlob;
      enlace.download = `Reporte de Requerimientos de Caja Chica - ${desde} al ${hasta}.xlsx`;
      document.body.appendChild(enlace);
      enlace.click();
      document.body.removeChild(enlace);
      URL.revokeObjectURL(urlBlob);
      alDescargar();
    } catch (err) {
      setError(err.message || 'No se pudo descargar el reporte.');
      setDescargando(false);
    }
  };

  const claseFecha =
    'w-full bg-brand-light/50 border border-gray-200 focus:border-brand-primary rounded-xl p-2.5 text-xs font-bold text-brand-dark outline-none';
  const claseTitulo = 'text-[10px] font-bold uppercase tracking-wider text-gray-400 block';

  return createPortal(
    <div
      className="fixed inset-0 !m-0 z-50 flex items-center justify-center bg-brand-dark/70 backdrop-blur-sm p-4 animate-fade-in font-outfit"
      onClick={cerrar}
    >
      <div
        className="bg-white rounded-3xl w-full max-w-md shadow-2xl border border-gray-100 p-6 space-y-4 animate-scale-up"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-reporte-requerimientos"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id="titulo-reporte-requerimientos" className="text-base font-black text-brand-dark">
              Reporte de Requerimientos
            </h3>
            <p className="text-xs text-gray-400 mt-0.5">
              Detalle de gastos por tipo de caja, {todasLasAreas ? 'de todas las áreas' : 'de sus áreas asignadas'}.
            </p>
          </div>
          <button
            type="button"
            onClick={cerrar}
            disabled={descargando}
            className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors disabled:opacity-50"
            title="Cerrar ventana"
          >
            <X size={18} />
          </button>
        </div>

        <div className="space-y-1.5">
          <span className={claseTitulo}>Fecha de solicitud</span>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-[11px] font-bold text-gray-500">
              <span>Desde</span>
              <input type="date" value={desde} onChange={(e) => { setDesde(e.target.value); setError(''); }} className={claseFecha} />
            </label>
            <label className="space-y-1 text-[11px] font-bold text-gray-500">
              <span>Hasta</span>
              <input type="date" value={hasta} onChange={(e) => { setHasta(e.target.value); setError(''); }} className={claseFecha} />
            </label>
          </div>
          {rangoInvalido && (
            <p className="text-[11px] font-bold text-red-600">La fecha de inicio no puede ser posterior a la de fin.</p>
          )}
        </div>

        <div className="space-y-1.5">
          <span className={claseTitulo}>Estado</span>
          <div className="grid grid-cols-3 gap-2">
            {ESTADOS.map(({ clave, etiqueta, activo }) => {
              const marcado = estados.includes(clave);
              return (
                <label
                  key={clave}
                  className={`flex items-center justify-center gap-1.5 px-2 py-2.5 rounded-xl border text-[11px] font-black cursor-pointer transition-all ${
                    marcado ? activo : 'bg-white border-gray-200 text-gray-400 hover:border-gray-300'
                  }`}
                >
                  <input type="checkbox" checked={marcado} onChange={() => alternarEstado(clave)} className="accent-brand-primary shrink-0" />
                  <span>{etiqueta}</span>
                </label>
              );
            })}
          </div>
          {estados.length === 0 && <p className="text-[11px] font-bold text-red-600">Elija al menos un estado.</p>}
        </div>

        {puedeElegirTodas && (
          <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-200 bg-brand-light/50 cursor-pointer">
            <span>
              <span className="text-xs font-black text-brand-dark block">Todas las áreas</span>
              <span className="text-[11px] text-gray-400">
                {todasLasAreas ? 'Incluye los gastos de todas las áreas.' : 'Solo sus áreas asignadas.'}
              </span>
            </span>
            <span className="relative inline-flex shrink-0">
              <input
                type="checkbox"
                role="switch"
                checked={todasLasAreas}
                onChange={(e) => { setTodasLasAreas(e.target.checked); setError(''); }}
                className="sr-only peer"
              />
              <span className="w-11 h-6 bg-gray-200 rounded-full peer-checked:bg-brand-primary peer-focus-visible:ring-2 peer-focus-visible:ring-brand-primary/40 transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5" />
            </span>
          </label>
        )}

        {error && (
          <div className="flex items-start gap-2 p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700" role="alert">
            <AlertCircle size={15} className="shrink-0 mt-px" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            onClick={cerrar}
            disabled={descargando}
            className="py-2.5 px-4 rounded-xl border border-gray-200 text-xs font-bold text-gray-600 hover:bg-gray-50 transition-all disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={descargar}
            disabled={!puedeDescargar}
            className="flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md shadow-emerald-600/20 transition-all disabled:opacity-50"
          >
            <FileSpreadsheet size={15} className={descargando ? 'animate-spin' : ''} />
            <span>{descargando ? 'Descargando...' : 'Descargar Excel'}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};

export default ModalReporteRequerimientos;
