const MAX_FACTURAS_EN_AVISO = 10;

/**
 * Texto de aviso si la selección incluye registros sin revisar que aún no se enviaron; '' si se puede exportar.
 * Lo usan Facturas Mayores y Combustibles, donde exportar a Excel marca los registros como enviados.
 */
export const avisoSinRevisar = (registros, seleccionados) => {
  const sinRevisar = registros.filter((r) => seleccionados.has(r.id) && !r.revisado && !r.enviado);
  if (sinRevisar.length === 0) return '';
  const numeros = sinRevisar.slice(0, MAX_FACTURAS_EN_AVISO).map((r) => r.nro_factura || `ID ${r.id}`).join(', ');
  const restantes = sinRevisar.length - MAX_FACTURAS_EN_AVISO;
  return `Hay ${sinRevisar.length} factura(s) sin revisar: ${numeros}${restantes > 0 ? ` y ${restantes} más` : ''}. Revíselas primero o quítelas de la selección.`;
};
