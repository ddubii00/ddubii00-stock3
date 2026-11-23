'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');

const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const start=html.indexOf('function bindStaticChartControls(key)');
const end=html.indexOf('function renderSummary()',start);
assert.ok(start>0&&end>start);
const bindSource=html.slice(start,end);

for(const [key,title] of [['KOSPI_NIGHT_FUTURES','코스피 선물'],['NASDAQ_FUTURES','나스닥100 선물']]){
  test(`${title} legend toggles only its selected moving average`,()=>{
    const cardHtml=html.slice(html.indexOf(`<div class="title">${title}</div>`));
    const legendHtml=cardHtml.match(/<div class="technical-legend asset-legend"[^>]*>(.*?)<\/div>/s)?.[1];
    assert.ok(legendHtml);
    const periods=[...legendHtml.matchAll(/<button\b[^>]*data-series="(\d+)"/g)].map(match=>match[1]);
    assert.deepEqual(periods,['5','10','20','60']);
    const updates={};
    const chips=periods.map(period=>{
      const classes=new Set(['legend-chip']);
      return {tagName:'BUTTON',dataset:{series:period},attributes:{},classList:{toggle(name,enabled){if(enabled)classes.add(name);else classes.delete(name);},contains:name=>classes.has(name)},setAttribute(name,value){this.attributes[name]=value;},closest(selector){return selector==='.legend-chip'?this:null;}};
    });
    const legend={querySelectorAll:()=>chips,addEventListener(_type,handler){this.click=handler;}};
    const card={dataset:{},querySelector:selector=>selector==='.technical-legend'?legend:null};
    const el={closest:()=>card};
    const inst={containerId:`lwchart-${key}`,options:{},toggles:Object.fromEntries(periods.map(p=>[p,true])),maSeries:Object.fromEntries(periods.map(p=>[p,{applyOptions(value){(updates[p]||=[]).push(value);}}]))};
    const context={document:{getElementById:()=>el},lwChartInstances:{[key]:inst}};
    vm.runInNewContext(`${bindSource};bindStaticChartControls(${JSON.stringify(key)});`,context);
    for(const chip of chips){assert.equal(chip.attributes['aria-pressed'],'true');assert.equal(chip.classList.contains('off'),false);}
    for(const chip of chips){
      legend.click({target:chip});
      assert.equal(chip.attributes['aria-pressed'],'false');
      assert.equal(chip.classList.contains('off'),true);
      assert.equal(updates[chip.dataset.series].at(-1).visible,false);
      legend.click({target:chip});
      assert.equal(chip.attributes['aria-pressed'],'true');
      assert.equal(chip.classList.contains('off'),false);
      assert.equal(updates[chip.dataset.series].at(-1).visible,true);
    }
    assert.deepEqual(Object.keys(updates),periods);
  });
}
