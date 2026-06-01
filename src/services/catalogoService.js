const catalogo = require('../data/catalogo.json');

function getCategorias() {
  return catalogo.categorias;
}

function getProductoPorId(id) {
  for (const cat of catalogo.categorias) {
    const producto = cat.productos.find(p => p.id === id);
    if (producto) return { ...producto, categoria: cat.nombre };
  }
  return null;
}

function getProductosDisponibles() {
  return catalogo.categorias.flatMap(cat =>
    cat.productos.filter(p => p.disponible).map(p => ({ ...p, categoria: cat.nombre }))
  );
}

function getPromocionesActivas() {
  return catalogo.promociones.filter(p => p.activa);
}

function formatPrecio(precio, moneda = 'MXN') {
  return `$${precio.toLocaleString('es-MX')} ${moneda}`;
}

function formatMenuCategorias() {
  return catalogo.categorias.map((cat, i) =>
    `${i + 1}. ${cat.emoji} ${cat.nombre}`
  ).join('\n');
}

function formatProductoDetalle(producto) {
  const promo = getPromocionesActivas().find(p => p.aplica_en.includes(producto.id));
  let texto = `*${producto.nombre}*\n`;
  texto += `${producto.descripcion}\n\n`;
  texto += `💰 Precio: ${formatPrecio(producto.precio, producto.moneda)}`;
  if (promo) texto += `\n🎉 _Promoción: ${promo.descripcion}_`;
  if (!producto.disponible) texto += `\n⚠️ _Temporalmente no disponible_`;
  return texto;
}

function formatListaProductos(categoria) {
  return categoria.productos.map((p, i) => {
    const estado = p.disponible ? '' : ' _(no disponible)_';
    return `${i + 1}. ${p.nombre} — ${formatPrecio(p.precio, p.moneda)}${estado}`;
  }).join('\n');
}

module.exports = {
  getCategorias,
  getProductoPorId,
  getProductosDisponibles,
  getPromocionesActivas,
  formatPrecio,
  formatMenuCategorias,
  formatProductoDetalle,
  formatListaProductos,
};
