import React, { useEffect, useState } from 'react';
import CargandoAdjunto from './CargandoAdjunto';

// Algunos navegadores móviles no avisan cuando termina de cargar un PDF incrustado.
const ESPERA_MAXIMA_MS = 30000;

/** PDF incrustado con círculo de carga. Usar con key={url} para reiniciar la carga al cambiar de archivo. */
const PdfAdjunto = ({ url }) => {
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    const espera = setTimeout(() => setCargando(false), ESPERA_MAXIMA_MS);
    return () => clearTimeout(espera);
  }, []);

  return (
    <div className="relative flex-1 min-h-0 w-full rounded-xl overflow-hidden">
      {cargando && <CargandoAdjunto />}
      <iframe
        src={`${url}#toolbar=1`}
        title="Visor de Comprobante PDF"
        onLoad={() => setCargando(false)}
        className="w-full h-full rounded-xl bg-white border border-gray-200 shadow-xs"
      />
    </div>
  );
};

export default PdfAdjunto;
