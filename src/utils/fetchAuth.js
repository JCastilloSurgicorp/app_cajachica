import { BASENAME } from './basePath';
import { useUserStore } from '../store/userStore';

const API_URL = import.meta.env.DEV ? '' : (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

// Renovación del token en curso: las peticiones simultáneas esperan la misma en lugar de cerrar la sesión
let renovacionEnCurso = null;

/**
 * Muestra un overlay que avisa al usuario que se redirigirá al login.
 */
const mostrarAvisoExpiracion = () => {
  if (document.getElementById('cc-token-overlay')) return;

  const overlay = document.createElement('div');
  overlay.id = 'cc-token-overlay';
  overlay.style.cssText = `
    position: fixed; inset: 0; z-index: 99999;
    background: rgba(15, 23, 42, 0.85);
    backdrop-filter: blur(8px);
    display: flex; align-items: center; justify-content: center;
    font-family: 'Outfit', sans-serif;
  `;
  overlay.innerHTML = `
    <div style="
      background: white; border-radius: 24px; padding: 40px 48px;
      text-align: center; max-width: 380px; box-shadow: 0 32px 64px rgba(0,0,0,0.3);
    ">
      <div style="
        width: 56px; height: 56px; border-radius: 50%;
        background: #FEF2F2; margin: 0 auto 16px;
        display: flex; align-items: center; justify-content: center;
        font-size: 24px;
      ">⏱️</div>
      <h3 style="color: #1e293b; font-size: 18px; font-weight: 800; margin: 0 0 8px;">
        Sesión expirada
      </h3>
      <p style="color: #64748b; font-size: 14px; margin: 0 0 20px; line-height: 1.5;">
        Tu sesión ha expirado. Por seguridad, serás redirigido al inicio de sesión en unos segundos.
      </p>
      <div style="height: 4px; background: #f1f5f9; border-radius: 99px; overflow: hidden;">
        <div id="cc-progress" style="height: 100%; width: 100%; background: #0ea5e9; border-radius: 99px; transition: width 3s linear;"></div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);
  requestAnimationFrame(() => {
    const barra = document.getElementById('cc-progress');
    if (barra) barra.style.width = '0%';
  });
};

/**
 * Intenta renovar el access token usando el refresh token.
 */
const renovarToken = async () => {
  const { refreshToken, setToken } = useUserStore.getState();
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${API_URL}/api/token/refresh/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh: refreshToken }),
    });

    if (!res.ok) return null;

    const datos = await res.json();
    const nuevoToken = datos.access;
    setToken(nuevoToken);
    return nuevoToken;
  } catch (error) {
    console.error('[fetchAuth] Error crítico al renovar token:', error);
    return null;
  }
};

const manejarSesionExpirada = () => {
  const { logout } = useUserStore.getState();
  logout();
  mostrarAvisoExpiracion();
  setTimeout(() => {
    window.location.href = `${BASENAME}/login`;
  }, 3000);
};

/** Tamaño total de los archivos de un FormData, en MB con un decimal ('' si no lleva archivos). */
const tamanoArchivosMb = (cuerpo) => {
  if (!(cuerpo instanceof FormData)) return '';
  let bytes = 0;
  for (const valor of cuerpo.values()) {
    if (valor instanceof Blob) bytes += valor.size;
  }
  return bytes ? (bytes / (1024 * 1024)).toFixed(1) : '';
};

const mensajeErrorServidor = (estado, cuerpo) => {
  if (estado === 413) {
    const mb = tamanoArchivosMb(cuerpo);
    return `El archivo${mb ? ` (${mb} MB)` : ''} supera el tamaño máximo que acepta el servidor. Adjunte uno más liviano o avise a Sistemas.`;
  }
  if ([502, 503, 504].includes(estado) || estado >= 520) {
    return 'El servidor no está disponible en este momento. Espere un minuto y vuelva a intentarlo.';
  }
  return `El servidor no pudo procesar la solicitud (error ${estado}). Vuelva a intentarlo o avise a Sistemas.`;
};

/**
 * Los errores que no genera Django (nginx, Cloudflare) llegan como página HTML.
 * Se convierten a JSON con `detail`, para que todas las pantallas muestren un mensaje legible.
 */
export const normalizarRespuestaError = async (respuesta, cuerpo) => {
  if (respuesta.ok || !(respuesta.headers.get('Content-Type') || '').includes('text/html')) return respuesta;

  // La API a veces envuelve su propio mensaje en HTML: ese lo interpreta extraerMensajeError
  const texto = await respuesta.clone().text().catch(() => '');
  if (/mensaje_personalizado|error_tecnico/.test(texto)) return respuesta;

  return new Response(JSON.stringify({ detail: mensajeErrorServidor(respuesta.status, cuerpo) }), {
    status: respuesta.status,
    headers: { 'Content-Type': 'application/json' },
  });
};

/**
 * Realiza un fetch autenticado con el token JWT.
 * Normaliza la URL para evitar dobles slashes.
 */
export const fetchAuth = async (url, opciones = {}) => {
  const { token } = useUserStore.getState();
  
  // Normalizar URL: quitar slashes duplicados (excepto después de http://)
  const urlFinal = url.replace(/([^:]\/)\/+/g, "$1");

  const construirCabeceras = (tkn) => {
    const headers = {
      'Accept': 'application/json',
      ...opciones.headers,
    };
    if (tkn) {
      headers['Authorization'] = `Bearer ${tkn}`;
    }
    return headers;
  };

  try {
    const respuesta = await fetch(urlFinal, {
      ...opciones,
      headers: construirCabeceras(token),
    });

    if (respuesta.status !== 401) return normalizarRespuestaError(respuesta, opciones.body);

    renovacionEnCurso ??= renovarToken().finally(() => { renovacionEnCurso = null; });
    const nuevoToken = await renovacionEnCurso;

    if (!nuevoToken) {
      manejarSesionExpirada();
      return respuesta;
    }

    // Reintentar con el nuevo token
    const reintento = await fetch(urlFinal, {
      ...opciones,
      headers: construirCabeceras(nuevoToken),
    });
    return normalizarRespuestaError(reintento, opciones.body);
  } catch (error) {
    console.error(`[fetchAuth] Error de red en ${urlFinal}:`, error);
    throw error;
  }
};

/**
 * Extrae y formatea limpiamente el mensaje de error devuelto por la API,
 * soportando objetos JSON, excepciones de DRF y respuestas con HTML escapado.
 */
export const extraerMensajeError = async (respuesta) => {
  try {
    const textoPlano = await respuesta.text();

    // 1. Intentar parsear JSON directo
    try {
      const datosJson = JSON.parse(textoPlano);
      if (datosJson.mensaje_personalizado) {
        const tecnico = datosJson.error_tecnico ? `\nDetalle: ${datosJson.error_tecnico}` : '';
        return `${datosJson.mensaje_personalizado}${tecnico}`;
      }
      if (datosJson.detail && datosJson.error_tecnico) {
        return `${datosJson.detail}\nDetalle técnico: ${datosJson.error_tecnico}`;
      }
      if (datosJson.detail) return datosJson.detail;
      if (datosJson.error) return datosJson.error;
      if (typeof datosJson === 'object') {
        const primerError = Object.entries(datosJson)
          .map(([campo, msg]) => `${campo}: ${Array.isArray(msg) ? msg.join(', ') : msg}`)
          .join(' | ');
        if (primerError) return primerError;
      }
      return JSON.stringify(datosJson);
    } catch {
      // 2. Si viene envuelto en HTML o entidades codificadas
      const matchJson = textoPlano.match(/\{[\s\S]*\}/);
      if (matchJson) {
        const jsonLimpio = matchJson[0]
          .replace(/&quot;/g, '"')
          .replace(/&#x27;/g, "'")
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>');
        try {
          const parseado = JSON.parse(jsonLimpio);
          if (parseado.mensaje_personalizado) {
            const tec = parseado.error_tecnico ? `\nDetalle: ${parseado.error_tecnico}` : '';
            return `${parseado.mensaje_personalizado}${tec}`;
          }
          return parseado.error_tecnico || parseado.mensaje_personalizado || jsonLimpio;
        } catch {
          return jsonLimpio;
        }
      }
      return textoPlano.length > 200 ? textoPlano.slice(0, 200) + '...' : textoPlano;
    }
  } catch {
    return `Error de servidor (${respuesta.status})`;
  }
};

