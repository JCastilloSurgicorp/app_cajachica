import React, { useMemo, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { resolverUrlAdjunto } from '../utils/archivoUtil';
import CargandoAdjunto from './CargandoAdjunto';

const Imagen = ({ url, alt, className, claseContenedor, compacto }) => {
  const [estado, setEstado] = useState('cargando');

  return (
    <div className={`relative ${claseContenedor} ${!compacto && estado !== 'listo' ? 'min-h-[40vh]' : ''}`}>
      {estado === 'cargando' && <CargandoAdjunto compacto={compacto} />}
      {estado === 'error' ? (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gray-50 text-gray-400 text-center"
          title="No se pudo cargar el adjunto"
        >
          <ImageOff size={compacto ? 18 : 32} />
          {!compacto && (
            <p className="text-xs font-bold px-4">
              No se pudo cargar el adjunto. Actualice la página y vuelva a intentarlo.
            </p>
          )}
        </div>
      ) : (
        <img
          src={url}
          alt={alt}
          onLoad={() => setEstado('listo')}
          onError={() => setEstado('error')}
          className={`${className} transition-opacity duration-200 ${estado === 'listo' ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </div>
  );
};

/**
 * Imagen de un adjunto con círculo de carga dentro de su propio espacio.
 * `compacto` es para miniaturas: muestra solo el círculo o el ícono de error, sin texto.
 */
const ImagenAdjunto = ({
  archivo,
  alt = 'Comprobante',
  className = 'w-full h-full object-cover',
  claseContenedor = 'w-full h-full',
  compacto = false,
}) => {
  // Un File genera una URL nueva en cada llamada; sin memo la imagen se recargaría en cada render.
  const url = useMemo(() => resolverUrlAdjunto(archivo), [archivo]);
  if (!url) return null;

  // La key reinicia el estado de carga cuando cambia el archivo.
  return (
    <Imagen
      key={url}
      url={url}
      alt={alt}
      className={className}
      claseContenedor={claseContenedor}
      compacto={compacto}
    />
  );
};

export default ImagenAdjunto;
