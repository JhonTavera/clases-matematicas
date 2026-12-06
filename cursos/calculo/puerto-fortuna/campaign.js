(function(root){
  'use strict';
  const economy=typeof module!=='undefined'&&module.exports?require('./model.js'):root.InventoryGame;
  const assessmentRecord=typeof module!=='undefined'&&module.exports?require('./assessment.js'):root.PortAssessment;
  const START=15000,GOAL=45000;
  const contracts=[
    {title:'Tu primer embarque',subtitle:'Conoce a tu equipo',target:62000,scenario:economy.scenarios[0],news:['compras','almacen','ventas']},
    {title:'Una oferta en el puerto',subtitle:'Hay novedades en las oficinas',target:123000,scenario:economy.scenarios[1],news:['compras','almacen','ventas']},
    {title:'El barco no llega mañana',subtitle:'El momento de pedir importa',target:59000,scenario:economy.scenarios[2],news:['compras','almacen','ventas']}
  ];
  function fresh(name=''){return {version:2,name,level:0,bank:START,baseBank:START,upgrade:0,baseUpgrade:0,seen:[],phase:'map',last:null,completed:false};}
  function settle(state,q,percent=0){
    const contract=contracts[state.level];
    const result=economy.evaluate(contract.scenario,q,percent);
    if(!result.valid)return result;
    const assessment=economy.grade(contract.scenario,result);
    const hintCost=assessmentRecord.hintCost(state.history,state.level);
    const delta=result.profit-contract.target,netDelta=delta-hintCost,bank=Math.max(0,state.baseBank+netDelta);
    const exact=assessment.gap<.01;
    const stars=bank===0?0:assessment.tier==='win'?3:delta>=0?2:1;
    return {valid:true,result,best:assessment.best,gap:assessment.gap,score:assessment.score,delta,netDelta,hintCost,bank,stars,exact,
      upgrade:Math.min(3,state.baseUpgrade+(stars===3?1:0)),target:contract.target};
  }
  function next(state){
    if(!state.last||state.bank<=0||state.last.delta<0||state.level>=2)return null;
    return {...state,level:state.level+1,baseBank:state.bank,baseUpgrade:state.upgrade,seen:[],phase:'map',last:null};
  }
  function retry(state){return {...state,bank:Math.max(0,state.baseBank-assessmentRecord.hintCost(state.history,state.level)),upgrade:state.baseUpgrade,last:null,phase:'map'};}
  const api={START,GOAL,contracts,fresh,settle,next,retry};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.PortCampaign=api;
})(typeof globalThis!=='undefined'?globalThis:this);
