import {shortPeriod, comparisonURL, linkDays} from "./explorer-model.mjs";
import {defaultPeriod, describe} from "./model.mjs";

const el = id => document.getElementById(id);
function node(tag,text) {
  const element=document.createElement(tag);
  element.textContent=text;
  return element;
}

export function duet({catalogue, index, read, selectOrbit, choose, metricKeys}) {
  const clock=el("orbit-clock"), elapsed=el("clock-elapsed");
  const names=catalogue.names, dialog=el("comparison"), search=el("peer-search");
  const status=el("peer-message"), share=el("share-clock"), feedback=el("share-response");
  const source=clock.querySelector(".clock-source"), query=new URLSearchParams(location.search);
  const open=node("button","Compare with…");
  open.className="compare-orbits";
  open.setAttribute("aria-haspopup","dialog");
  open.type="button";
  clock.querySelector(".clock-readout").append(open);
  const compareNote=node("div","");
  compareNote.className="peer-note";
  compareNote.hidden=true;
  clock.append(compareNote);
  const disclosure=document.createElement("details");
  disclosure.className="clock-help";
  disclosure.append(node("summary","How the clock works and sources"),source);
  clock.append(disclosure);
  const hostOf = name => catalogue.hosts?.[name]?.[0];
  const siblings = name => index.systems.get(hostOf(name)) || [];
  let current="", against=null, token=0, requested=query.get("against"), start=linkDays(query.get("days"));
  const message=(text="")=>{status.textContent=text;status.hidden=!text;};
  function updateLink(at) {
    const address=new URL(location.href);
    if (against) address.searchParams.set("against",against.name);
    else address.searchParams.delete("against");
    if (at!=null) address.searchParams.set("days",String(at));
    else address.searchParams.delete("days");
    if (address.href!==location.href) history.replaceState(null,"",address);
  }
  function apply(peer, at) {
    against=peer;
    selectOrbit.against(peer,at);
    compareNote.replaceChildren();
    compareNote.hidden=!peer;
    if (peer) {
      const evidence=node("a",peer.source[0]);
      evidence.href=peer.source[1];
      const reset=node("button","Use Earth");
      reset.onclick=()=>{token++;apply(null);message();open.focus({preventScroll:true});};
      compareNote.append(node("span",peer.name+" · "+describe(peer.measure)+" days · "),evidence,reset);
    }
    open.textContent=peer?"Change comparison":"Compare with…";
    feedback.replaceChildren();
    updateLink(at);
  }
  async function compare(name,at) {
    const job=++token;
    message();
    if (!name) return apply(null,at);
    if (name===current || !Object.hasOwn(names,name)) {
      apply(null,at);
      message("The linked comparison needs a different planet in this catalogue. Using Earth.");
      return;
    }
    message("Looking up the orbital period for "+name+"…");
    share.disabled=true;
    try {
      const rows=await read(name);
      if (token!==job) return;
      const row=defaultPeriod(rows);
      if (!row) {
        if (at!=null) apply(null,at);
        message("No measured default period for "+name+". Choose another comparison.");
        updateLink(at);
        return;
      }
      apply({name, period:row[5][0], measure:row[5], host:catalogue.hosts?.[name], source:catalogue.references[row[0]]},at);
      message();
    } catch {
      if (job===token) {
        updateLink();
        message("Could not load that planet. Choose it again to retry.");
      }
    } finally {
      if (job===token) share.disabled=false;
    }
  }
  function list() {
    const term=search.value.trim();
    const suggested=[...new Set(["Earth",...siblings(current),"TRAPPIST-1 e","55 Cnc e","K2-18 b","Kepler-16 b","HD 181433 c","Kepler-6 b"])];
    const results=(term ? [...("earth".startsWith(term.toLowerCase())?["Earth"]:[]),...index.search(term)] : suggested)
      .filter(n=>n!==current && (n==="Earth" || Object.hasOwn(names,n)));
    el("peer-count").textContent=!term?"Earth, neighbours and featured planets":!results.length?
      "No other planets match. Try a shorter name.":results.length>24?"First 24 matches. Keep typing to narrow the list.":
      results.length===1?"1 match":results.length+" matches";
    el("peers").replaceChildren(...results.slice(0,24).map(name=>{
      const button=node("button",name);
      const selected=(against?.name||"Earth")===name;
      button.append(node("small",selected?"Current":name==="Earth"?"Sun":hostOf(name)===hostOf(current)?"Same system":"Select →"));
      button.onclick=()=>{dialog.close();compare(name==="Earth"?null:name);};
      return button;
    }));
    el("peers").scrollTop=0;
  }
  open.onclick=()=>{
    selectOrbit.pause();
    el("comparison-hint").textContent="Keep "+current+" on the right. Choose the world on the left.";
    search.value="";
    list();
    dialog.showModal();
    search.focus();
  };
  search.oninput=list;
  dialog.onkeydown=e=>{
    const choices=Array.from(el("peers").children), at=choices.indexOf(e.target);
    if (e.key==="Enter" && e.target===search) {e.preventDefault();choices[0]?.click();}
    if ((e.key==="ArrowDown" || e.key==="ArrowUp") && (at>=0 || e.target===search)) {
      e.preventDefault();
      const next=at+(e.key==="ArrowDown"?1:-1);
      (next<0?search:choices[Math.min(next,choices.length-1)])?.focus();
    }
  };
  function system(name) {
    const worlds=siblings(name), list=el("system-list");
    const host=hostOf(name);
    el("neighbours").hidden=worlds.length<2;
    if (worlds.length<2) return;
    if (el("system-title").dataset.host!==host) {
      el("system-title").textContent=host+" system";
      el("system-title").dataset.host=host;
      list.replaceChildren(...worlds.map(other=>{
        const label=other.startsWith(host+" ")?other.slice(host.length+1):other;
        const button=node("button",label);
        button.dataset.world=other;
        button.setAttribute("aria-label","Explore "+other);
        button.title=other;
        button.onclick=()=>choose(other);
        return button;
      }));
    }
    for (const button of list.children) button.setAttribute("aria-pressed",String(button.dataset.world===name));
  }
  function address() {
    return comparisonURL(location.href,current,against?.name,elapsed.value,metricKeys[el("metric").value]);
  }
  share.onclick=async()=>{
    selectOrbit.pause();
    if (!el("day-error").hidden) {
      clock.querySelector("[data-clock-entry]").focus();
      return;
    }
    const url=address();
    try {
      await navigator.clipboard.writeText(url);
      if (address()===url) feedback.textContent="Orbit link copied.";
    } catch {
      if (address()!==url) return;
      const copy=node("input","");
      copy.readOnly=true;
      copy.value=url;
      copy.setAttribute("aria-label","Orbit link");
      feedback.replaceChildren(copy);
      copy.select();
    }
  };
  for (const event of ["input","click"]) clock.addEventListener(event,e=>{
    feedback.replaceChildren();
    // An explicitly shared elapsed time is only valid until the clock changes.
    if (e.target.closest("[data-clock-entry], #clock-elapsed, [data-days], [data-clock-play]") &&
        new URL(location.href).searchParams.has("days")) updateLink();
  });
  return {
    select(name) {
      if (current!==name) {
        current=name;
        share.disabled=false;
        token++;
        message();
        el("orbital-fact").hidden=share.hidden=true;
        if (against?.name===name) apply(null);
      }
      system(name);
      el("see-estimates").hidden=!name;
      feedback.replaceChildren();
    },
    display(name,row,ref) {
      const days=row[5][0];
      el("period-label").textContent="One year on "+name;
      el("period-value").textContent=shortPeriod(days);
      el("period-unit").textContent=shortPeriod(days)==="1"?"Earth day":"Earth days";
      el("period-paper").textContent=ref[0];
      el("period-paper").href=ref[1];
      el("period-date").textContent=" · Archive default";
      el("orbital-fact").hidden=share.hidden=false;
      if (requested || start!==null) {
        const initial=requested, at=start;
        requested=null;start=null;
        compare(initial,at);
      }
    }
  };
}
