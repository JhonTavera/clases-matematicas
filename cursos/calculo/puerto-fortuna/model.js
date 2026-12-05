(function (root) {
  'use strict';
  const scenarios = [
    { id: 'wilson', name: 'El primer embarque', short: 'Primer embarque', level: 'Básico', tag: 'EL EQUILIBRIO PERFECTO', icon: 'box',
      intro: 'Estás al frente de Atlas Imports. Tus audífonos se venden todos los meses, pero cada importación y cada caja en almacén cuestan. Encuentra el pedido que más utilidad deja.',
      product: 'Audífonos inalámbricos', monthly: 1000, D: 12000, K: 600, H: 12, price: 27, cost: 20, maxQ: 12000, initialQ: 2500, lead: 0,
      story: 'Pedir poco multiplica los trámites. Pedir demasiado llena el almacén. Tu misión: encontrar el equilibrio.',
      rule: 'Demanda constante y reposición inmediata. Cada pedido llega cuando se agota el anterior.' },
    { id: 'discount', name: 'Una oferta con límites', short: 'Espacio y descuentos', level: 'Intermedio', tag: 'NO TODO DESCUENTO CONVIENE', icon: 'warehouse',
      intro: 'Tu negocio de cafeteras está creciendo. El proveedor ofrece descuentos por volumen, pero tu almacén tiene un límite. Decide qué oferta realmente le conviene a la empresa.',
      product: 'Cafeteras compactas', monthly: 1500, D: 18000, K: 450, H: 9, price: 32, cost: 25, maxQ: 1800, capacity: 1800, initialQ: 600, lead: 0,
      discounts: [{min:1,cost:25},{min:1500,cost:23.5},{min:2500,cost:22.5}],
      story: 'El precio más bajo no siempre es una opción. Tu almacén solo admite 1.800 unidades.',
      rule: 'Los descuentos aplican a TODAS las unidades del pedido. Capacidad máxima: 1.800 unidades. Reposición inmediata.' },
    { id: 'reorder', name: 'El tiempo también cuesta', short: 'Antes de llegar a cero', level: 'Avanzado', tag: 'ANTICÍPATE A LA ADUANA', icon: 'ship',
      intro: 'Importas accesorios de tecnología y el siguiente embarque tarda 12 días. Decide el tamaño del pedido y el inventario que activará la próxima compra. Tus clientes no esperan.',
      product: 'Accesorios de tecnología', monthly: 1200, D: 14400, K: 8000, H: 10, price: 32, cost: 24, maxQ: 14400, initialQ: 2400, lead: 12, penalty: 30,
      story: 'Vendes 40 unidades al día. Si el nuevo pedido llega tarde, pierdes ventas y pagas $30 por unidad no atendida.',
      rule: 'Plazo fijo: 12 días. Ventas perdidas sin pedidos pendientes de clientes. Un pedido en tránsito a la vez; reorden entre 0 % y 50 % del lote.' }
  ];
  function unitCost(s, q) {
    return s.discounts ? s.discounts.reduce((cost,t)=>q>=t.min?t.cost:cost,s.cost) : s.cost;
  }
  function evaluate(s, q, percent=0) {
    if (!Number.isFinite(q) || !Number.isInteger(q) || q<1 || q>s.maxQ) return {valid:false, error: s.capacity ? `El pedido debe tener entre 1 y ${s.capacity} unidades: ese es el límite del almacén.` : `Escribe un número entero entre 1 y ${s.maxQ} unidades.`};
    if (!Number.isFinite(percent) || percent<0 || percent>50) return {valid:false,error:'El punto de reorden debe estar entre 0 % y 50 % del pedido.'};
    const r=s.lead?q*percent/100:0, need=s.D/360*s.lead;
    const shortage=s.lead?Math.max(0,need-r):0, safety=s.lead?Math.max(0,r-need):0;
    const sold=s.D*q/(q+shortage), lost=s.D-sold, orders=sold/q;
    const average=shortage>0?q*q/(2*(q+shortage)):q/2+safety;
    const cost=unitCost(s,q), revenue=sold*s.price, purchase=sold*cost;
    const ordering=orders*s.K, holding=average*s.H, penalty=lost*(s.penalty||0);
    return {valid:true,q,percent,r,need,shortage,safety,sold,lost,orders,average,cost,revenue,purchase,ordering,holding,penalty,
      total:purchase+ordering+holding+penalty,profit:revenue-purchase-ordering-holding-penalty,
      cycleDays:(q+shortage)/(s.D/360), daysOut:shortage/(s.D/360)};
  }
  const cache=new Map();
  function optimal(s) {
    if(cache.has(s.id)) return cache.get(s.id);
    let best=null;
    for(let q=1;q<=s.maxQ;q++){
      const percent=s.lead?Math.min(50,(s.D/360*s.lead)/q*100):0;
      const result=evaluate(s,q,percent);
      if(!best||result.profit>best.profit) best=result;
    }
    cache.set(s.id,best); return best;
  }
  function grade(s,result) {
    const best=optimal(s), gap=Math.max(0,best.profit-result.profit);
    const score=Math.max(0,Math.min(100,Math.round(100*(best.ordering+best.holding)/(best.ordering+best.holding+gap))));
    const tier=result.profit<=0?'ruin':gap<=0.02*(best.ordering+best.holding)?'win':'survive';
    return {best,gap,score,tier};
  }
  const api={scenarios,unitCost,evaluate,optimal,grade};
  if(typeof module!=='undefined'&&module.exports) module.exports=api;
  else root.InventoryGame=api;
})(typeof globalThis!=='undefined'?globalThis:this);
