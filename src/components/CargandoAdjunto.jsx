import React from 'react';

/** Círculo de carga que cubre solo el espacio del adjunto (el contenedor debe ser `relative`). */
const CargandoAdjunto = ({ compacto = false }) => (
  <div
    role="status"
    aria-label="Cargando adjunto"
    className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-gray-50 pointer-events-none"
  >
    <div
      className={`${compacto ? 'w-5 h-5 border-2' : 'w-9 h-9 border-4'} border-brand-primary border-t-transparent rounded-full animate-spin`}
    />
    {!compacto && <p className="text-xs font-bold text-gray-500">Cargando adjunto...</p>}
  </div>
);

export default CargandoAdjunto;
