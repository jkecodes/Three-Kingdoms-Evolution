/* 動畫特效 (聲望限定外觀): 每組 = 進場 + 勝利 + 落敗 + 攻擊 + 扣血 + 回血 + 死亡。
 * 播在玩家的座位上,所有人 (含觀戰) 都看得到;本人勝負時改看全螢幕版。
 * 動畫以 transform / opacity 為主;開了「減少動態」就只淡入淡出一個光點。 */
(function () {
  "use strict";
  let uidSeq = 0;
  const uid = p => p + (++uidSeq).toString(36);
  const NS = "http://www.w3.org/2000/svg";

  const THEMES = {
    ink:     { g: "墨", c1: "#f1e8d2", c2: "#c8281e", c3: "#14110f", ic: "radial-gradient(circle at 35% 30%,#383029,#14110f 75%)" },
    sakura:  { g: "櫻", c1: "#ffd1e6", c2: "#ff72ae", c3: "#b08a96", ic: "radial-gradient(circle at 35% 30%,#ff9ec9,#c83d78 78%)" },
    thunder: { g: "雷", c1: "#e8f6ff", c2: "#38d8ff", c3: "#ffe14d", ic: "radial-gradient(circle at 35% 30%,#244890,#091432 80%)" },
    flame:   { g: "炎", c1: "#ffd27a", c2: "#ff541f", c3: "#7a0e00", ic: "radial-gradient(circle at 35% 30%,#ff7828,#6b0c00 80%)" },
    pixel:   { g: "像", c1: "#9bffd8", c2: "#ff4df0", c3: "#1b0b3a", ic: "radial-gradient(circle at 35% 30%,#432180,#160730 80%)" },
    bushi:   { g: "武", c1: "#f4f4f2", c2: "#c8281e", c3: "#14110f", ic: "radial-gradient(circle at 35% 30%,#3b3a36,#14110f 80%)" },
  };
  const DUR = { in: 1.9, win: 3.4, lose: 3.1, hurt: 1.0, heal: 1.4, atk: 1.1, die: 2.0 };
  const reduce = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

  function emblemMarkup(id) {
    if (id === "ink") {
      const g = uid("ei");
      return `<defs><radialGradient id="${g}" cx=".35" cy=".3"><stop offset="0" stop-color="#fff8e8"/><stop offset="1" stop-color="#d8c8aa"/></radialGradient></defs>`
        + `<circle r="19" fill="url(#${g})" opacity=".92"/>`
        + `<path d="M-2,-13 A13,13 0 1 1 -11,-7" fill="none" stroke="#181310" stroke-width="4.2" stroke-linecap="round"/>`
        + `<path d="M-4,-10.5 A10.5,10.5 0 1 1 -9.5,-4" fill="none" stroke="#181310" stroke-width="1.3" stroke-linecap="round" opacity=".6"/>`
        + `<rect x="4" y="4" width="11" height="11" rx="1.6" fill="#c8281e"/><rect x="6" y="6" width="7" height="7" fill="none" stroke="#fff2dc" stroke-width="1"/>`;
    }
    if (id === "sakura") {
      const g = uid("es");
      let o = `<defs><linearGradient id="${g}" x1="0" y1="0" x2="0" y2="-18" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ff4c93"/><stop offset=".6" stop-color="#ffa9cf"/><stop offset="1" stop-color="#fff0f7"/></linearGradient></defs>`;
      for (let i = 0; i < 5; i++) o += `<path transform="rotate(${i * 72})" d="M0,0 C-7.5,-4 -7.5,-16 -2.4,-18 L0,-14.8 L2.4,-18 C7.5,-16 7.5,-4 0,0Z" fill="url(#${g})" stroke="#ff7db2" stroke-width=".45"/>`;
      return o + `<circle r="3.4" fill="#ffc43b"/><circle r="1.4" fill="#fff3b8"/>`;
    }
    if (id === "thunder") {
      const g = uid("et");
      return `<defs><radialGradient id="${g}"><stop offset="0" stop-color="#fff"/><stop offset=".4" stop-color="#4ce2ff" stop-opacity=".6"/><stop offset="1" stop-color="#1d44b8" stop-opacity="0"/></radialGradient></defs>`
        + `<circle r="20" fill="url(#${g})"/>`
        + `<polyline points="4,-19 -5,-3 2,-3 -7,19" fill="none" stroke="#38d8ff" stroke-width="6.5" stroke-linejoin="round" stroke-linecap="round" opacity=".45"/>`
        + `<polyline points="4,-19 -5,-3 2,-3 -7,19" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`
        + `<polyline points="-2,-4 -12,4 -16,11" fill="none" stroke="#ffe14d" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"/>`
        + `<polyline points="1,2 11,8" fill="none" stroke="#9eefff" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/>`;
    }
    if (id === "flame") {
      const g = uid("ef");
      return `<defs><linearGradient id="${g}" x1="0" y1="18" x2="0" y2="-20" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#d92405"/><stop offset=".52" stop-color="#ff6d1c"/><stop offset="1" stop-color="#ffe780"/></linearGradient></defs>`
        + `<path d="M0,18 C-14,17 -18,4 -11,-6 C-9,-1 -6,0 -5,-5 C-5,-12 -1,-18 2,-20 C3,-12 9,-10 10,-3 C12,-6 14,-9 13,-12 C18,-4 15,17 0,18Z" fill="url(#${g})"/>`
        + `<path d="M0,16 C-7,15 -8,6 -3,-1 C-1,-6 2,-10 1,-13 C4,-6 8,-2 7,7 C6,13 3,16 0,16Z" fill="#fff3b0" opacity=".88"/>`;
    }
    if (id === "pixel") {
      const rows = [
        "...kkkk...",
        "..k####k..",
        "..k#hh#k..",
        "kkk####kkk",
        "k##hgg###k",
        "k##gggg##k",
        "kkk####kkk",
        "..k#aa#k..",
        "..k####k..",
        "...kkkk...",
      ];
      const pal = { k: "#140a28", "#": "#3dffd0", h: "#eafff8", g: "#ffe14d", a: "#ff4df0" };
      const w = rows[0].length, h = rows.length, s = 34 / Math.max(w, h), x0 = -w * s / 2, y0 = -h * s / 2;
      let o = `<g shape-rendering="crispEdges">`;
      rows.forEach((r, y) => { for (let x = 0; x < w; x++) { const c = pal[r[x]]; if (c) o += `<rect x="${(x0 + x * s).toFixed(2)}" y="${(y0 + y * s).toFixed(2)}" width="${(s + .12).toFixed(2)}" height="${(s + .12).toFixed(2)}" fill="${c}"/>`; } });
      return o + `</g>`;
    }
    if (id === "bushi") {
      return `<path d="M-15,12 Q-2,-2 15,-14 Q6,-1 -11,15Z" fill="#fff"/>`
        + `<path d="M-13,17 C-4,15 11,4 16,-14 C11,8 -2,19 -14,19Z" fill="#c8281e" opacity=".9"/>`
        + `<path d="M-10,12 Q0,1 13,-11" fill="none" stroke="#f4f4f2" stroke-width="1.3" stroke-linecap="round"/>`
        + `<ellipse cx="-8" cy="10" rx="4.2" ry="1.6" transform="rotate(-42 -8 10)" fill="#f4f4f2"/>`
        + `<circle cx="9" cy="-12" r="2.2" fill="#fff"/>`;
    }
    return `<circle r="13" fill="none" stroke="rgba(210,228,255,.45)" stroke-width="2" stroke-dasharray="4 4"/><line x1="-6" y1="0" x2="6" y2="0" stroke="rgba(210,228,255,.65)" stroke-width="2" stroke-linecap="round"/>`;
  }
  function emblem(id, size) {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "-22 -22 44 44");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("width", String(size || 36));
    svg.setAttribute("height", String(size || 36));
    svg.style.display = "block";
    svg.style.overflow = "visible";
    svg.innerHTML = emblemMarkup(id || "");
    return svg;
  }

  const CSS = `
.anm{position:fixed;pointer-events:none;z-index:19;contain:layout style;overflow:visible;perspective:340px;zoom:calc(1 / var(--uz,1))}
.anm>*{position:absolute;box-sizing:border-box;will-change:transform,opacity}
.anm .bg{inset:0;animation:anm-bg var(--T) cubic-bezier(.16,1,.3,1) both}
.anm .sv{left:50%;top:50%;width:calc(var(--u)*var(--sz));height:calc(var(--u)*var(--sz));overflow:visible;transform:translate(-50%,-50%);animation:var(--an) var(--t) cubic-bezier(.16,1,.3,1) var(--dl) both}
.anm .glow{filter:drop-shadow(0 0 calc(var(--u)*1.2) var(--gc)) drop-shadow(0 0 calc(var(--u)*3.5) var(--gc))}
.anm .mono{filter:grayscale(.88) brightness(.8)}
.anm .rg{left:50%;top:50%;width:calc(var(--u)*20);height:calc(var(--u)*20);border-radius:50%;border:calc(var(--u)*1.05) solid var(--c);transform:translate(-50%,-50%) scale(.1);animation:anm-ring var(--t,1.35s) cubic-bezier(.16,1,.3,1) var(--dl,0s) both}
.anm .ray{left:50%;top:50%;width:calc(var(--u)*150);height:calc(var(--u)*150);border-radius:50%;background:repeating-conic-gradient(from 0deg,var(--c) 0 5deg,transparent 5deg 16deg);-webkit-mask-image:radial-gradient(circle,#000 8%,transparent 62%);mask-image:radial-gradient(circle,#000 8%,transparent 62%);transform:translate(-50%,-50%);animation:anm-ray var(--t,var(--T)) ease-out var(--dl,0s) both}
.anm .pt{left:calc(var(--x)*1%);top:calc(var(--y)*1%);width:calc(var(--u)*var(--s));height:calc(var(--u)*var(--s));background:var(--c);border-radius:50%;animation:anm-fly var(--t) cubic-bezier(.16,1,.3,1) var(--dl) both}
.anm .pt.pe{border-radius:150% 0 150% 0;width:calc(var(--u)*var(--s)*1.5);height:calc(var(--u)*var(--s)*.95)}
.anm .pt.sq{border-radius:1px}
.anm .pt.ln{width:calc(var(--u)*.35);height:calc(var(--u)*var(--s)*2.2);border-radius:2px;opacity:.7}
.anm .pt.em{box-shadow:0 0 calc(var(--u)*1.4) calc(var(--u)*.32) var(--c)}
.anm .pt.sm{background:radial-gradient(circle,rgba(110,110,110,.72),rgba(110,110,110,0) 70%);animation-name:anm-smoke}
.anm .pe3d{left:calc(var(--x)*1%);top:calc(var(--y)*1%);width:calc(var(--u)*var(--sz));height:calc(var(--u)*var(--sz));overflow:visible;transform-style:preserve-3d;animation:anm-p3d var(--t) cubic-bezier(.22,.61,.36,1) var(--dl) both}
.anm .heat{left:calc(var(--bx0,0)*100%);width:calc((var(--bx1,1) - var(--bx0,0))*100%);bottom:calc((1 - var(--by,1.1))*100%);height:calc(var(--hs,.7)*100%);background:radial-gradient(ellipse at 50% 100%,var(--c),transparent 68%);animation:anm-bg var(--T) ease-in-out both}
.anm:not([data-full="1"]) .heat{--hs:.34}
.anm .blob{left:calc(var(--x)*1%);top:calc(var(--y)*1%);width:calc(var(--u)*var(--s));height:calc(var(--u)*var(--s));border-radius:var(--br);background:radial-gradient(circle,var(--c) 38%,transparent 72%);transform:translate(-50%,-50%) scale(0);animation:anm-blob var(--t) cubic-bezier(.16,1,.3,1) var(--dl) both}
.anm .brush{left:50%;top:calc(var(--y)*1%);width:calc(var(--u)*var(--s));height:calc(var(--u)*2.4);border-radius:50% 12% 50% 12%/100% 30% 100% 30%;background:linear-gradient(90deg,transparent,var(--c) 18%,var(--c) 82%,transparent);transform:translateX(-50%) rotate(var(--r)) scaleX(0);animation:anm-brush var(--t) cubic-bezier(.16,1,.3,1) var(--dl) both}
.anm .drip{left:calc(var(--x)*1%);top:calc(var(--y)*1%);width:calc(var(--u)*var(--s));height:calc(var(--u)*var(--h));border-radius:0 0 50% 50%;background:linear-gradient(var(--c),var(--c) 85%,rgba(0,0,0,.6));transform-origin:50% 0;transform:scaleY(0);animation:anm-drip var(--t) cubic-bezier(.4,0,.6,1) var(--dl) both}
.anm .shake{inset:0;animation:anm-shake .42s linear .36s both}
.anm .fl{inset:0;background:radial-gradient(circle at 50% 50%,var(--c) 0,transparent 68%);animation:anm-flash .65s ease-out var(--dl,0s) both}
.anm svg.bolt{left:0;top:0;width:100%;height:100%;overflow:visible;animation:anm-bolt .82s linear var(--dl,0s) both}
.anm svg.bolt2{left:0;top:0;width:100%;height:100%;overflow:visible;animation:anm-bolt .72s linear var(--dl,0s) both}
.anm .cloud{left:calc(var(--x)*1%);top:-6%;width:calc(var(--u)*var(--s));height:calc(var(--u)*var(--s)*.5);margin-left:calc(var(--u)*var(--s)*-.5);border-radius:50%;background:radial-gradient(ellipse,rgba(70,78,98,.95),rgba(40,44,60,0) 70%);animation:anm-cloud var(--T) ease-out var(--dl) both}
.anm .dot{left:50%;top:50%;width:calc(var(--u)*14);height:calc(var(--u)*14);border-radius:50%;background:radial-gradient(circle,#fff,var(--c) 60%,transparent 72%);transform:translate(-50%,-50%);animation:anm-fade var(--T) ease both}
.anm .shot{left:calc(var(--x,0)*1%);width:calc(var(--u)*var(--w,6));height:calc(var(--u)*var(--h,6));margin:calc(var(--u)*var(--h,6)*-.5) 0 0 calc(var(--u)*var(--w,6)*-.5);background:var(--c);border-radius:50%;animation:anm-shot var(--t,.44s) cubic-bezier(.32,0,.78,.65) var(--dl,0s) both}
.anm .shot.pe{border-radius:150% 0 150% 0}
.anm .shot.ball{background:radial-gradient(circle,#fff6c4 0,#ffb02e 34%,#ff4d0a 64%,rgba(255,40,0,0) 72%);box-shadow:0 0 calc(var(--u)*3) calc(var(--u)*.8) rgba(255,110,20,.75)}
.anm .shot.kn{background:none;border-radius:0;box-shadow:none;animation-timing-function:cubic-bezier(.22,0,.62,.9)}
.anm .shot.px{border-radius:0;background:var(--c);box-shadow:0 0 calc(var(--u)*2) var(--c);animation-timing-function:steps(9,end)}
.anm .slash{width:var(--len);height:calc(var(--u)*var(--h,2.4));margin-top:calc(var(--u)*var(--h,2.4)*-.5);transform-origin:0 50%;border-radius:50%;background:linear-gradient(90deg,transparent,var(--c) 14%,var(--c) 88%,transparent);animation:anm-slash .52s cubic-bezier(.16,1,.3,1) var(--dl,0s) both}
.anm .sv.stp{animation-timing-function:steps(10,end)}
.anm .pt.px{border-radius:0;animation-timing-function:steps(8,end);box-shadow:0 0 calc(var(--u)*1.2) var(--c)}
.anm .rg.pq{border-radius:0;animation-timing-function:steps(6,end)}
.anm .gl{left:0;right:0;top:calc(var(--y)*1%);height:calc(var(--u)*var(--h));background:var(--c);opacity:0;animation:anm-glitch var(--t,.9s) steps(1,end) var(--dl,0s) both}
@keyframes anm-glitch{0%{opacity:.85;transform:translateX(-5%)}12%{opacity:0}24%{opacity:.85;transform:translateX(6%)}36%{opacity:0}48%{opacity:.75;transform:translateX(-3%)}60%{opacity:0}72%{opacity:.6;transform:translateX(2%)}84%{opacity:0}100%{opacity:0}}
@keyframes anm-pxdrop{0%{transform:translate(-50%,-170%);opacity:1}30%{transform:translate(-50%,-50%)}62%{opacity:1}68%{opacity:.15}74%{opacity:1}88%{opacity:1}100%{transform:translate(-50%,-50%);opacity:0}}
@keyframes anm-pxwin{0%{transform:translate(-50%,-50%) scale(0);opacity:0}12%{transform:translate(-50%,-50%) scale(1.32);opacity:1}22%{transform:translate(-50%,-50%) scale(1)}38%{transform:translate(-50%,-58%)}54%{transform:translate(-50%,-50%)}70%{transform:translate(-50%,-58%)}84%{transform:translate(-50%,-50%);opacity:1}100%{transform:translate(-50%,-50%) scale(1.1);opacity:0}}
@keyframes anm-pxfall{0%{transform:translate(-50%,-50%);opacity:0}8%{opacity:1}45%{transform:translate(-50%,-50%);opacity:1}100%{transform:translate(-50%,calc(-50% + var(--u)*40));opacity:0}}
@keyframes anm-cutv{0%{opacity:1}65%{opacity:1}100%{opacity:0}}
@keyframes anm-cresc{0%{transform:translate(-50%,-50%) rotate(var(--a0,-42deg)) scale(.42);opacity:0}16%{opacity:1}48%{transform:translate(-50%,-50%) rotate(var(--a1,16deg)) scale(1.06);opacity:1}100%{transform:translate(-50%,-50%) rotate(var(--a1,16deg)) scale(1.14);opacity:0}}
@keyframes anm-glint{0%{transform:translate(-50%,-50%) scale(0) rotate(0deg);opacity:0}22%{transform:translate(-50%,-50%) scale(1.25) rotate(36deg);opacity:1}55%{transform:translate(-50%,-50%) scale(.9) rotate(68deg);opacity:.9}100%{transform:translate(-50%,-50%) scale(0) rotate(110deg);opacity:0}}
@keyframes anm-p3d{0%{transform:translate(0,0) rotate3d(var(--rx,.7),var(--ry,.6),var(--rz,.3),0deg) scale(.4);opacity:0}16%{opacity:.98}100%{transform:translate(calc(var(--u)*var(--dx)),calc(var(--u)*var(--dy))) rotate3d(var(--rx,.7),var(--ry,.6),var(--rz,.3),var(--r3,360deg)) scale(1);opacity:0}}
@keyframes anm-bloom3d{0%{transform:translate(-50%,-50%) rotate(calc(var(--a) - 55deg)) rotateX(34deg) scale(0);opacity:0}28%{transform:translate(-50%,-50%) rotate(var(--a)) rotateX(8deg) scale(1.05);opacity:1}42%{transform:translate(-50%,-50%) rotate(var(--a)) rotateX(0deg) scale(1)}80%{transform:translate(-50%,-50%) rotate(calc(var(--a) + 8deg)) scale(1);opacity:1}100%{transform:translate(-50%,-50%) rotate(calc(var(--a) + 14deg)) scale(1.08);opacity:0}}
@keyframes anm-shot{0%{transform:translate(0,0) rotate(var(--ang)) scale(.55);opacity:0}14%{opacity:1}90%{opacity:1}100%{transform:translate(var(--mx),var(--my)) rotate(var(--ang)) scale(1);opacity:0}}
@keyframes anm-slash{0%{transform:rotate(var(--ang)) scaleX(0);opacity:1}55%{transform:rotate(var(--ang)) scaleX(1);opacity:1}100%{transform:rotate(var(--ang)) scaleX(1);opacity:0}}
@keyframes anm-bg{0%{opacity:0}18%{opacity:1}78%{opacity:1}100%{opacity:0}}
@keyframes anm-pop{0%{transform:translate(-50%,-50%) scale(var(--s0,1)) rotate(var(--r0,0deg));opacity:0}20%{transform:translate(-50%,-50%) scale(1) rotate(0);opacity:1}78%{transform:translate(-50%,-50%) scale(1.04);opacity:1}100%{transform:translate(-50%,-50%) scale(1.16);opacity:0}}
@keyframes anm-zap{0%{opacity:0;transform:translate(-50%,-50%) scale(1.35)}8%{opacity:1;transform:translate(-50%,-50%) scale(1)}15%{opacity:.3}24%{opacity:1}72%{opacity:1;transform:translate(-50%,-50%) scale(1.03)}100%{opacity:0;transform:translate(-50%,-50%) scale(1.1)}}
@keyframes anm-wilt{0%{transform:translate(-50%,-50%) rotate(calc(var(--a) - 55deg)) scale(0);opacity:0}22%{transform:translate(-50%,-50%) rotate(var(--a)) scale(1);opacity:1}42%{transform:translate(-50%,-50%) rotate(var(--a)) scale(1);opacity:1}100%{transform:translate(calc(-50% + var(--u)*var(--dx)),calc(-50% + var(--u)*var(--dy))) rotate(calc(var(--a) + var(--wr))) rotateX(52deg) scale(.86);opacity:0}}
@keyframes anm-stamp{0%{transform:translate(-50%,-50%) scale(3.1) rotate(-15deg);opacity:0}26%{transform:translate(-50%,-50%) scale(.92) rotate(-6deg);opacity:1}34%{transform:translate(-50%,-50%) scale(1.05) rotate(-6deg)}42%{transform:translate(-50%,-50%) scale(1) rotate(-6deg)}82%{opacity:1}100%{transform:translate(-50%,-50%) scale(1) rotate(-6deg);opacity:0}}
@keyframes anm-draw{from{stroke-dashoffset:100}to{stroke-dashoffset:0}}
@keyframes anm-ring{0%{transform:translate(-50%,-50%) scale(.1);opacity:.95}100%{transform:translate(-50%,-50%) scale(var(--sc,5));opacity:0}}
@keyframes anm-ray{0%{transform:translate(-50%,-50%) rotate(0) scale(.35);opacity:0}22%{opacity:.7}100%{transform:translate(-50%,-50%) rotate(var(--rot,80deg)) scale(1.05);opacity:0}}
@keyframes anm-fly{0%{transform:translate(0,0) scale(.3) rotate(0);opacity:0}14%{opacity:1}100%{transform:translate(calc(var(--u)*var(--dx)),calc(var(--u)*var(--dy))) scale(1) rotate(var(--r,0deg));opacity:0}}
@keyframes anm-smoke{0%{transform:translate(0,0) scale(.3);opacity:0}25%{opacity:.78}100%{transform:translate(calc(var(--u)*var(--dx)),calc(var(--u)*var(--dy))) scale(2.4);opacity:0}}
@keyframes anm-blob{0%{transform:translate(-50%,-50%) scale(0);opacity:.94}70%{opacity:.78}100%{transform:translate(-50%,-50%) scale(1);opacity:0}}
@keyframes anm-brush{0%{transform:translateX(-50%) rotate(var(--r)) scaleX(0);opacity:1}35%{transform:translateX(-50%) rotate(var(--r)) scaleX(1);opacity:1}100%{transform:translateX(-50%) rotate(var(--r)) scaleX(1.05);opacity:0}}
@keyframes anm-drip{0%{transform:scaleY(0);opacity:1}55%{transform:scaleY(1);opacity:1}100%{transform:scaleY(1.04) translateY(calc(var(--u)*6));opacity:0}}
@keyframes anm-shake{0%,100%{transform:translate(0,0)}15%{transform:translate(calc(var(--u)*-1.1),calc(var(--u)*.7))}35%{transform:translate(calc(var(--u)*1.0),calc(var(--u)*-.8))}60%{transform:translate(calc(var(--u)*-.5),calc(var(--u)*.4))}80%{transform:translate(calc(var(--u)*.3),0)}}
@keyframes anm-flash{0%{opacity:0}10%{opacity:.82}100%{opacity:0}}
@keyframes anm-bolt{0%{opacity:0}6%{opacity:1}14%{opacity:.28}22%{opacity:1}60%{opacity:.72}100%{opacity:0}}
@keyframes anm-cloud{0%{transform:translateY(-40%) scale(.6);opacity:0}30%{opacity:1}80%{opacity:1;transform:translateY(25%) scale(1.15)}100%{opacity:0;transform:translateY(30%) scale(1.2)}}
@keyframes anm-hl{0%,26%{transform:translate(-50%,-50%) rotate(0);opacity:1}100%{transform:translate(calc(-50% - var(--u)*14),calc(-50% + var(--u)*38)) rotate(-24deg);opacity:0}}
@keyframes anm-hr{0%,26%{transform:translate(-50%,-50%) rotate(0);opacity:1}100%{transform:translate(calc(-50% + var(--u)*14),calc(-50% + var(--u)*44)) rotate(26deg);opacity:0}}
@keyframes anm-fade{0%{opacity:0}30%{opacity:1}75%{opacity:1}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){
  .anm .shake,.anm .sv,.anm .pt,.anm .rg,.anm .pe3d{animation-duration:.45s !important}
  .anm *{animation-iteration-count:1 !important}
}
`;
  function css() {
    if (document.getElementById("anm-css")) return;
    const s = document.createElement("style"); s.id = "anm-css"; s.textContent = CSS; document.head.append(s);
  }

  /* ---- 小工具 ---- */
  let sd = 7;
  const rnd = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
  const f = n => (+n).toFixed(1);
  const col = c => `--c:${c};`;
  const pt = (cls, c, x, y, s, dx, dy, t, dl, r) => `<i class="pt ${cls}" style="${col(c)}--x:${f(x)};--y:${f(y)};--s:${f(s)};--dx:${f(dx)};--dy:${f(dy)};--t:${f(t)}s;--dl:${f(dl)}s;--r:${Math.round(r || 0)}deg"></i>`;
  const ring = (c, t, dl, sc) => `<i class="rg" style="${col(c)}--t:${t}s;--dl:${dl}s;--sc:${sc || 5}"></i>`;
  const ray = (c, t, dl, rot) => `<i class="ray" style="${col(c)}--t:${t}s;--dl:${dl}s;--rot:${rot || 80}deg"></i>`;
  const dim = (c, a) => `<i class="bg" style="background:radial-gradient(circle at 50% 50%,${c}${a || "cc"},rgba(0,0,0,.0) 78%)"></i>`;
  const many = (n, fn) => { let o = ""; for (let i = 0; i < n; i++) o += fn(i); return o; };
  const burst = (n, cls, cs, y0, d0, d1, t0, dl0, sz) => many(n, i => { const a = rnd() * 6.283, d = d0 + rnd() * (d1 - d0); return pt(cls, cs[i % cs.length], 50, y0, sz[0] + rnd() * sz[1], Math.cos(a) * d, Math.sin(a) * d, t0 + rnd() * .8, dl0 + rnd() * .5, rnd() * 360); });
  const sv = (inner, o = {}) => `<svg class="sv ${o.cls || ""}" viewBox="-50 -50 100 100" style="--sz:${o.sz || 40};--dl:${o.dl || 0}s;--t:${o.t ? o.t + "s" : "var(--T)"};--an:${o.an || "anm-pop"};--s0:${o.s0 || 1};--a:${o.a || 0}deg;--dx:${o.dx || 0};--dy:${o.dy || 0};--wr:${o.wr || 0}deg;--gc:${o.gc || "#fff"};${o.st || ""}">${inner}</svg>`;
  const cv = m => `<canvas class="cv" data-fire="${m}" style="left:0;top:0;width:100%;height:100%"></canvas>`;
  const halves = (inner, o = {}) => sv(inner, Object.assign({}, o, { an: "anm-hl", dl: o.dl || .9, st: "clip-path:inset(0 50% 0 0);" })) + sv(inner, Object.assign({}, o, { an: "anm-hr", dl: o.dl || .9, st: "clip-path:inset(0 0 0 50%);" }));

  /* ---- 1. 墨韻水墨素材 ---- */
  const inkFilter = sc => {
    const id = uid("ik");
    return { id, def: `<defs><filter id="${id}" x="-18%" y="-18%" width="136%" height="136%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="3" seed="${Math.floor(rnd() * 90 + 1)}" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="${sc || 3.4}"/></filter></defs>` };
  };
  const inkWashSvg = (c, op) => {
    const ik = inkFilter(4.5), rg = uid("iw");
    return `${ik.def}<defs><radialGradient id="${rg}"><stop offset="0" stop-color="${c}" stop-opacity="${op || .55}"/><stop offset=".58" stop-color="${c}" stop-opacity="${(op || .55) * .5}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs>`
      + `<g filter="url(#${ik.id})"><path d="M-36,-10 C-42,-28 -16,-42 6,-36 C28,-30 44,-14 38,10 C32,32 10,44 -14,36 C-34,28 -30,6 -36,-10Z" fill="url(#${rg})"/></g>`;
  };
  const enso = (c, w, gap) => {
    const ik = inkFilter(2.8), g = gap || .32, R = 30, ex = (-R * Math.sin(g)).toFixed(1), ey = (-R * Math.cos(g)).toFixed(1);
    const draw = "stroke-dasharray:100;stroke-dashoffset:100;animation:anm-draw 1.05s cubic-bezier(.16,1,.3,1) .12s forwards";
    return `${ik.def}<g filter="url(#${ik.id})">`
      + `<path pathLength="100" d="M0,-${R} A${R},${R} 0 1 1 ${ex},${ey}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" style="${draw}"/>`
      + `<path pathLength="100" d="M-3,-${R - 2.8} A${R - 2.8},${R - 2.8} 0 1 1 ${(-(R - 2.8) * Math.sin(g + .14)).toFixed(1)},${(-(R - 2.8) * Math.cos(g + .14)).toFixed(1)}" fill="none" stroke="${c}" stroke-width="${(w * .34).toFixed(1)}" stroke-linecap="round" opacity=".68" style="${draw.replace(".12s", ".26s")}"/>`
      + `<path pathLength="100" d="M2,-${R + 3.2} A${R + 3.2},${R + 3.2} 0 0 1 ${(R + 3.2).toFixed(1)},0" fill="none" stroke="${c}" stroke-width="${(w * .2).toFixed(1)}" stroke-linecap="round" opacity=".4" style="${draw.replace(".12s", ".38s")}"/>`
      + `</g>`;
  };
  const seal = lose => {
    const ik = inkFilter(1.6), bg = lose ? "#663630" : "#c8281e", fg = "#f6e9d4";
    return `${ik.def}<g filter="url(#${ik.id})"><rect x="-32" y="-32" width="64" height="64" rx="4" fill="${bg}"/><rect x="-27" y="-27" width="54" height="54" fill="none" stroke="${fg}" stroke-width="2.1"/>`
      + `<path d="M-12,-14 L12,-14 M0,-14 L0,16 M-15,0 L15,0 M-10,15 L10,15" fill="none" stroke="${fg}" stroke-width="4.2" stroke-linecap="round" opacity=".9"/>`
      + (lose ? `<polyline points="-30,-8 -10,4 -16,16 8,22 2,32" fill="none" stroke="#180c0a" stroke-width="2"/><polyline points="24,-30 12,-10 26,2" fill="none" stroke="#180c0a" stroke-width="1.6"/>` : `<circle cx="15" cy="15" r="2.6" fill="${fg}"/>`) + `</g>`;
  };

  /* ---- 2. 立體 3D 八重櫻素材 ---- */
  const petalSvg = (c0, c1, c2, stroke) => {
    const id = uid("sp");
    return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="-10" y1="0" x2="8" y2="-35"><stop offset="0" stop-color="${c0 || "#ff4c93"}"/><stop offset=".56" stop-color="${c1 || "#ff9ec8"}"/><stop offset="1" stop-color="${c2 || "#fff0f7"}"/></linearGradient></defs>`
      + `<path d="M0,0 C-15,-9 -15,-31 -4.6,-35 L0,-29 L4.6,-35 C15,-31 15,-9 0,0Z" fill="url(#${id})" stroke="${stroke || "#ff7eb3"}" stroke-width=".55"/>`
      + `<path d="M0,-4 C-1,-12 -1,-20 0,-26" fill="none" stroke="#fff6fb" stroke-width=".7" opacity=".55"/>`;
  };
  const stamen = () => {
    let o = `<circle r="5.5" fill="#ffb624"/>`;
    for (let i = 0; i < 12; i++) {
      const a = i * 30 * Math.PI / 180, r1 = 5.2, r2 = 12.5 + (i % 2) * 3;
      o += `<path d="M${(Math.cos(a) * r1).toFixed(1)},${(Math.sin(a) * r1).toFixed(1)} Q${(Math.cos(a + .14) * (r1 + r2) * .5).toFixed(1)},${(Math.sin(a + .14) * (r1 + r2) * .5).toFixed(1)} ${(Math.cos(a) * r2).toFixed(1)},${(Math.sin(a) * r2).toFixed(1)}" fill="none" stroke="#df3a78" stroke-width=".85"/><circle cx="${(Math.cos(a) * r2).toFixed(1)}" cy="${(Math.sin(a) * r2).toFixed(1)}" r="1.5" fill="#ffe166"/>`;
    }
    return o + `<circle r="2.2" fill="#fff2a8"/>`;
  };
  const pe3d = (x, y, sz, dx, dy, t, dl, mono) => {
    const p = mono ? petalSvg("#6c5662", "#9e8290", "#cbb4bf", "#7d6472") : petalSvg();
    const rx = (0.4 + rnd() * 0.9).toFixed(2), ry = (0.4 + rnd() * 0.9).toFixed(2), rz = (0.2 + rnd() * 0.8).toFixed(2), r3 = Math.round(280 + rnd() * 340) + "deg";
    return `<svg class="pe3d" viewBox="-20 -38 40 42" style="--x:${f(x)};--y:${f(y)};--sz:${f(sz)};--dx:${f(dx)};--dy:${f(dy)};--t:${f(t)}s;--dl:${f(dl)}s;--rx:${rx};--ry:${ry};--rz:${rz};--r3:${r3}">${p}</svg>`;
  };

  /* ---- 3. 真正分叉天雷素材 ---- */
  const forkBolt = (x1, y1, x2, y2, disp, depth, c, w, viewBox, dl, cls) => {
    const segs = [];
    function sub(ax, ay, bx, by, d, dep, lw) {
      if (dep <= 0 || d < 1.2) { segs.push([ax, ay, bx, by, lw]); return; }
      const mx = (ax + bx) * .5, my = (ay + by) * .5, nx = -(by - ay), ny = bx - ax, nl = Math.hypot(nx, ny) || 1;
      const off = (rnd() - .5) * d;
      const cx = mx + nx / nl * off, cy = my + ny / nl * off;
      sub(ax, ay, cx, cy, d * .55, dep - 1, lw);
      sub(cx, cy, bx, by, d * .55, dep - 1, lw);
      if (dep >= 2 && rnd() < 0.44) {
        const ang = Math.atan2(by - ay, bx - ax) + (rnd() > .5 ? 1 : -1) * (.38 + rnd() * .48);
        const len = Math.hypot(bx - ax, by - ay) * (.32 + rnd() * .28);
        sub(cx, cy, cx + Math.cos(ang) * len, cy + Math.sin(ang) * len, d * .42, dep - 2, lw * .52);
      }
    }
    sub(x1, y1, x2, y2, disp, depth, w);
    let glow = "", core = "";
    segs.forEach(([ax, ay, bx, by, lw]) => {
      glow += `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${c}" stroke-width="${(lw * 3.4).toFixed(1)}" stroke-linecap="round" opacity=".42" vector-effect="non-scaling-stroke"/>`;
      core += `<line x1="${ax.toFixed(1)}" y1="${ay.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="#fff" stroke-width="${lw.toFixed(1)}" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`;
    });
    return `<svg class="${cls || "bolt"}" viewBox="${viewBox || "0 0 100 100"}" preserveAspectRatio="none" style="--dl:${dl || 0}s">${glow}${core}</svg>`;
  };
  const plasmaCore = (c1, c2) => {
    const id = uid("tb");
    let o = `<defs><radialGradient id="${id}"><stop offset="0" stop-color="#fff"/><stop offset=".24" stop-color="#e8f8ff"/><stop offset=".52" stop-color="${c1 || "#38d8ff"}" stop-opacity=".86"/><stop offset="1" stop-color="${c2 || "#2a5cff"}" stop-opacity="0"/></radialGradient></defs><circle r="44" fill="url(#${id})"/>`;
    for (let k = 0; k < 8; k++) {
      let a = k * 6.283 / 8 + rnd() * .35, r = 6, pts = "";
      for (let i = 0; i < 6; i++) { a += (rnd() - .5) * .58; r += 5.8; pts += `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)} `; }
      o += `<polyline points="${pts}" fill="none" stroke="${c1 || "#7ce6ff"}" stroke-width="3.6" stroke-linejoin="round" opacity=".38"/><polyline points="${pts}" fill="none" stroke="#fff" stroke-width="1.35" stroke-linejoin="round"/>`;
    }
    return o + `<circle r="7.5" fill="#fff"/>`;
  };
  const arcs = (n, c) => {
    let o = "";
    for (let k = 0; k < n; k++) {
      const a0 = k * 6.283 / n, span = 6.283 / n * .74; let pts = "";
      for (let i = 0; i <= 8; i++) { const a = a0 + span * i / 8, r = 39 + (i % 2 ? 4.2 : -4.2) * (.5 + rnd()); pts += `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)} `; }
      o += `<polyline points="${pts}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" opacity=".9"/><polyline points="${pts}" fill="none" stroke="#fff" stroke-width=".8" stroke-linejoin="round"/>`;
    }
    return o;
  };

  /* ---- 4. 赤壁鳳炎素材 ---- */
  const phoenixWing = () => {
    const id = uid("fw");
    return `<defs><linearGradient id="${id}" x1="-45" y1="28" x2="42" y2="-38" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ff2e06" stop-opacity="0"/><stop offset=".45" stop-color="#ff741c" stop-opacity=".75"/><stop offset="1" stop-color="#fff09a" stop-opacity=".95"/></linearGradient></defs>`
      + `<path d="M-38,24 C-22,-4 -2,-26 36,-38 C16,-18 2,-4 -14,20 C-22,26 -32,26 -38,24Z" fill="url(#${id})" opacity=".62"/>`
      + `<path d="M-24,18 C-10,-4 10,-22 34,-32 C16,-14 0,2 -14,18Z" fill="#ffd978" opacity=".42"/>`
      + `<path d="M-28,20 C-12,-2 8,-20 34,-28" fill="none" stroke="#fff6be" stroke-width="1.2" stroke-linecap="round" opacity=".78"/>`;
  };
  const fireSpearSvg = () => {
    const id = uid("fs");
    return `<defs><linearGradient id="${id}" x1="-50" y1="0" x2="50" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ff2800" stop-opacity="0"/><stop offset=".45" stop-color="#ff6e1a"/><stop offset=".85" stop-color="#ffd25a"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>`
      + `<path d="M-48,-10 Q4,-18 48,0 Q4,18 -48,10 Q-28,0 -48,-10Z" fill="url(#${id})"/>`
      + `<path d="M-22,-4 Q18,-7 46,0 Q18,7 -22,4Z" fill="#fff6c4" opacity=".9"/>`;
  };

  /* ---- 5. 16-bit 描邊像素精靈 ---- */
  const sprMulti = (rows, pal) => {
    const w = rows[0].length, h = rows.length, k = 96 / Math.max(w, h), x0 = -w * k / 2, y0 = -h * k / 2;
    let o = `<g shape-rendering="crispEdges">`;
    rows.forEach((r, y) => {
      for (let x = 0; x < w; x++) {
        const c = pal[r[x]];
        if (c) o += `<rect x="${(x0 + x * k).toFixed(2)}" y="${(y0 + y * k).toFixed(2)}" width="${(k + .14).toFixed(2)}" height="${(k + .14).toFixed(2)}" fill="${c}"/>`;
      }
    });
    return o + "</g>";
  };
  const PX_INV = [
    "...k.....k...",
    "....k...k....",
    "...kkkkkkk...",
    "..kk#hhh#kk..",
    ".kk#######kk.",
    "kk#k#####k#kk",
    "k#k#######k#k",
    "k#k#kkkkk#k#k",
    ".kk.##.##.kk.",
  ];
  const PX_HEART = [
    ".kkk...kkk.",
    "k###k.k###k",
    "k#hh#k#a##k",
    "k#h#######k",
    "k#########k",
    ".k#######k.",
    "..k#####k..",
    "...k###k...",
    "....k#k....",
    ".....k.....",
  ];
  const PX_CROWN = [
    ".k...k...k.",
    "k#k.k#k.k#k",
    "k#kkk#kkk#k",
    "k##a###a##k",
    "k#hh###hh#k",
    "k#########k",
    "kkkkkkkkkkk",
  ];
  const PX_SKULL = [
    "..kkkkkkk..",
    ".k#######k.",
    "k##hh#####k",
    "k#kk###kk#k",
    "k#kk###kk#k",
    "k#########k",
    ".k#k#k#k#k.",
    "..kkkkkkk..",
  ];
  const PX_SWORD = [
    "........kkk",
    ".......k#hk",
    "......k#h#k",
    ".....k#h#k.",
    ".kk.k#h#k..",
    "kggk#h#k...",
    ".kggg#k....",
    ".k#g#k.....",
    "k#k.kk.....",
    "kkk........",
  ];
  const PXC = ["#3dffd0", "#ff4df0", "#ffe14d", "#7a5cff"];
  const pring = (c, t, dl, sc) => `<i class="rg pq" style="${col(c)}--t:${t}s;--dl:${dl}s;--sc:${sc || 5}"></i>`;
  const pringAt = (c, x, y, t, dl, sc) => `<i class="rg pq" style="${col(c)}left:${f(x)}%;top:${f(y)}%;--t:${t}s;--dl:${dl}s;--sc:${sc || 4}"></i>`;
  const gl = (c, n, t, dl) => many(n, () => `<i class="gl" style="${col(c)}--y:${f(rnd() * 90)};--h:${f(1.2 + rnd() * 2.4)};--t:${t}s;--dl:${f(dl + rnd() * .3)}s"></i>`);
  const bits = (n, cs, x0, x1, y0, y1, dx, dy, t0, dl0) => many(n, i => pt("px", cs[i % cs.length], x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), 1.4 + Math.floor(rnd() * 2.5), (rnd() - .5) * dx, dy * (.6 + rnd() * .8), t0 + rnd() * .6, dl0 + rnd() * .7, 0));

  /* ---- 6. 武士彎月居合斬素材 ---- */
  const katanaSvg = () => {
    const ik = inkFilter(1.8);
    let o = `${ik.def}<g filter="url(#${ik.id})">`
      + `<path d="M-3,22 C-5,4 -3,-18 6,-44 L11,-46 C4,-20 2,4 2.5,22Z" fill="#14110f"/>`
      + `<path d="M.8,20 C.2,5 1.8,-14 8.2,-41" fill="none" stroke="#f4f4f2" stroke-width="1.2" opacity=".88"/>`
      + `<path d="M3.2,-34 L9.2,-39" fill="none" stroke="#f4f4f2" stroke-width=".7" opacity=".7"/>`
      + `<rect x="-4" y="21.5" width="7.5" height="3" fill="#14110f"/>`
      + `<ellipse cx="-.3" cy="26.5" rx="9" ry="2.4" fill="#14110f"/><ellipse cx="-.3" cy="26.5" rx="5.5" ry="1" fill="none" stroke="#f4f4f2" stroke-width=".6" opacity=".75"/>`
      + `<path d="M-3.2,29 C-3.6,36 -4,42 -4.6,47 L1.8,47 C2.2,42 2.6,36 2.8,29Z" fill="#14110f"/>`;
    for (let i = 0; i < 4; i++) {
      const y = 32 + i * 3.8, x = -i * .25;
      o += `<path d="M${x - 2.6},${y} L${x},${y + 1.8} L${x + 2.6},${y} L${x},${y - 1.8}Z" fill="#f4f4f2" opacity=".82"/>`;
    }
    return o + `<circle cx="-1.5" cy="48.5" r="2.6" fill="#c8281e" stroke="#14110f" stroke-width=".7"/></g>`;
  };
  const crossKatanaSvg = () => `<g transform="rotate(-34)">${katanaSvg()}</g><g transform="rotate(34) scale(-1,1)">${katanaSvg()}</g>`;
  const crescSlash = (sz, a0, a1, cEdge, cCore, dl, x, y) => {
    const id = uid("cr");
    const inner = `<defs><linearGradient id="${id}" x1="-45" y1="0" x2="45" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${cEdge}" stop-opacity="0"/><stop offset=".3" stop-color="${cEdge}"/><stop offset=".7" stop-color="${cCore}"/><stop offset="1" stop-color="#fff"/></linearGradient></defs>`
      + `<path d="M-42,16 C-18,-28 20,-34 44,-8 C18,-20 -12,-14 -42,16Z" fill="url(#${id})"/>`
      + `<path d="M-32,8 C-12,-20 16,-25 40,-9" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".92"/>`;
    const pos = x != null ? `left:${f(x)}%;top:${f(y)}%;` : "";
    return sv(inner, { sz: sz || 84, an: "anm-cresc", t: .62, dl: dl || 0, cls: "glow", gc: cEdge, st: `${pos}--a0:${a0 || -42}deg;--a1:${a1 || 16}deg;` });
  };
  const glintSvg = (sz, dl, x, y) => {
    const pos = x != null ? `left:${f(x)}%;top:${f(y)}%;` : "";
    return sv(`<path d="M0,-36 L5,-5 L36,0 L5,5 L0,36 L-5,5 L-36,0 L-5,-5Z" fill="#fff"/>`, { sz: sz || 26, an: "anm-glint", t: .45, dl: dl || 0, cls: "glow", gc: "#fff", st: pos });
  };
  const sunSvg = () => {
    const ik = inkFilter(2.2);
    return `${ik.def}<g filter="url(#${ik.id})"><circle r="30" fill="#8a8a86" opacity=".52"/><circle r="30" fill="none" stroke="#14110f" stroke-width="2" opacity=".82" stroke-dasharray="46 7"/></g>`;
  };
  const snap = (inner, o) => sv(inner, Object.assign({}, o, { an: "anm-hl", st: "clip-path:inset(0 0 50% 0);" })) + sv(inner, Object.assign({}, o, { an: "anm-hr", st: "clip-path:inset(50% 0 0 0);" }));
  const PAPER = a => dim("rgba(240,240,238,", a);
  const ib = (c, x, y, sz, t, dl, k) => `<i class="blob" style="${col(c)}--x:${x};--y:${y};--s:${sz};--br:${44 + k * 6}% ${56 - k * 4}% 60% 40%;--t:${t}s;--dl:${dl}s"></i>`;
  const idots = (n, x0, x1, y0, y1, dx, dy, t0, dl0) => many(n, i => pt("", i % 4 ? "#14110f" : "#c8281e", x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), 1.1 + rnd() * 2.2, (rnd() - .5) * dx, dy * (.6 + rnd() * .8), t0 + rnd() * .6, dl0 + rnd() * .6, 0));

  /* ---- 攻擊共用幾何小工具 ---- */
  const shot = (g, cls, c, w, h, t, dl, o = {}) => `<i class="shot ${cls}" style="${col(c)}left:${f(g.ax + (o.jx || 0))}%;top:${f(g.ay + (o.jy || 0))}%;--mx:${f(g.dx)}px;--my:${f(g.dy)}px;--ang:${f(g.ang)}deg;--w:${w};--h:${h};--t:${t}s;--dl:${dl}s;${o.st || ""}"></i>`;
  const ringAt = (c, x, y, t, dl, sc) => `<i class="rg" style="${col(c)}left:${f(x)}%;top:${f(y)}%;--t:${t}s;--dl:${dl}s;--sc:${sc || 4}"></i>`;
  const burstAt = (g, n, cls, cs, d0, d1, dl0, sz) => many(n, i => { const a = rnd() * 6.283, d = d0 + rnd() * (d1 - d0); return pt(cls, cs[i % cs.length], g.bx, g.by, sz[0] + rnd() * sz[1], Math.cos(a) * d, Math.sin(a) * d, .5 + rnd() * .35, dl0 + rnd() * .1, rnd() * 360); });
  const slash = (g, c, h, dl) => `<i class="slash" style="${col(c)}left:${f(g.ax)}%;top:${f(g.ay)}%;--len:${f(g.len)}px;--ang:${f(g.ang)}deg;--h:${h};--dl:${dl}s"></i>`;

  /* ---- 6 組完整翻新主題 ---- */
  const B = {
    ink: {
      in: () => dim("rgba(241,232,210,", ".34)")
        + sv(inkWashSvg("#14110f", .55), { sz: 68, s0: .3, an: "anm-pop", t: 1.4 })
        + sv(enso("#14110f", 7.2), { sz: 50 })
        + `<i class="brush" style="${col("#c8281e")}--y:78;--s:62;--r:-4deg;--t:1.25s;--dl:.3s"></i>`
        + burst(14, "", ["#14110f", "#403028"], 50, 22, 48, .9, .15, [1.2, 2.5]),
      win: () => dim("rgba(241,232,210,", ".46)")
        + many(3, i => sv(inkWashSvg(i % 2 ? "#3a1410" : "#14110f", .5), { sz: 62 + i * 12, s0: .2, dl: .08 * i, st: `left:${36 + i * 14}%;top:${44 + (i % 2) * 12}%;` }))
        + `<div class="shake">${sv(seal(false), { sz: 48, an: "anm-stamp", dl: .22 })}</div>`
        + ring("#c8281e", 1.4, .65, 6.2)
        + `<i class="brush" style="${col("#14110f")}--y:80;--s:82;--r:-3deg;--t:1.4s;--dl:.85s"></i>`
        + burst(22, "", ["#14110f", "#c8281e", "#14110f"], 48, 26, 62, 1.1, .68, [1, 3]),
      lose: () => dim("rgba(20,17,15,", ".72)")
        + sv(seal(true), { sz: 46, an: "anm-stamp", dl: .2, cls: "mono" })
        + many(8, i => `<i class="drip" style="${col("#14110f")}--x:${10 + i * 11};--y:${-2 + rnd() * 6};--s:${1.6 + rnd() * 1.8};--h:${34 + rnd() * 36};--t:${1.4 + rnd() * .6}s;--dl:${.45 + rnd() * .6}s"></i>`)
        + many(10, () => pt("", "#14110f", 20 + rnd() * 60, 30 + rnd() * 20, 1.2 + rnd() * 2, (rnd() - .5) * 16, 16 + rnd() * 28, 1.3 + rnd() * .6, .55 + rnd() * .5)),
      hurt: () => sv(inkWashSvg("#8a1810", .6), { sz: 54, s0: .4, t: .85 })
        + `<i class="brush" style="${col("#c8281e")}--y:50;--s:76;--r:-24deg;--t:.75s;--dl:0s"></i>`
        + burst(14, "", ["#14110f", "#c8281e"], 50, 14, 40, .6, 0, [1, 2.4]),
      heal: () => dim("rgba(241,232,210,", ".28)") + ring("#f1e8d2", 1.2, 0, 4.2) + sv(enso("#f1e8d2", 5.5), { sz: 40, t: 1.3 })
        + many(12, () => pt("em", "#f1e8d2", 34 + rnd() * 32, 62 + rnd() * 10, .9 + rnd() * 1.3, (rnd() - .5) * 10, -(18 + rnd() * 22), 1 + rnd() * .3, rnd() * .45, 0)),
      atk: (T, g) => slash(g, "#14110f", 3.6, 0) + slash(g, "#c8281e", 1.4, .05)
        + crescSlash(34, g.ang - 38, g.ang + 20, "#14110f", "#c8281e", .34, g.bx, g.by)
        + sv(inkWashSvg("#14110f", .62), { sz: 24, s0: .3, t: .6, dl: .38, st: `left:${f(g.bx)}%;top:${f(g.by)}%;` })
        + burstAt(g, 14, "", ["#14110f", "#c8281e"], 8, 28, .4, [.9, 2]) + ringAt("#c8281e", g.bx, g.by, .6, .38, 3.2),
      die: () => dim("rgba(20,16,14,", ".58)") + sv(seal(true), { sz: 42, an: "anm-stamp", dl: .12, t: 1.7, cls: "mono" })
        + many(4, i => `<i class="drip" style="${col("#14110f")}--x:${34 + i * 10};--y:34;--s:4.5;--h:${28 + i * 8};--t:1.4s;--dl:${.28 + i * .08}s"></i>`)
        + burst(18, "", ["#14110f", "#c8281e"], 50, 12, 44, .9, .1, [1, 2.5]),
    },

    sakura: {
      in: () => dim("rgba(255,160,200,", ".24)") + ring("#ff8fc0", 1.45, .16, 4.2)
        + many(5, k => sv(petalSvg("#ff76b2", "#ffc0dc", "#fff2f8"), { sz: 36, a: k * 72 + 36, an: "anm-bloom3d", dl: .05 * k, st: "opacity:.82" }))
        + many(5, k => sv(petalSvg(), { sz: 44, a: k * 72, an: "anm-bloom3d", dl: .12 + .07 * k, cls: "glow", gc: "#ff8fc0" }))
        + sv(stamen(), { sz: 44, dl: .42, an: "anm-pop" })
        + many(14, () => { const x = 15 + rnd() * 70, y = 10 + rnd() * 50; return pe3d(x, y, 5.5 + rnd() * 4.5, (rnd() - .5) * 28, 22 + rnd() * 34, 1.3 + rnd() * .6, rnd() * .4); }),
      win: () => dim("rgba(255,140,190,", ".48)") + ray("#ffb6d5", 3.2, 0, 60) + ring("#ff8fc0", 1.6, .1, 6) + ring("#ffd1e6", 1.9, .4, 8)
        + many(5, k => sv(petalSvg("#ff76b2", "#ffc0dc", "#fff4fa"), { sz: 58, a: k * 72 + 36, an: "anm-bloom3d", dl: .04 * k, st: "opacity:.88;filter:brightness(1.08)" }))
        + many(5, k => sv(petalSvg(), { sz: 48, a: k * 72, an: "anm-bloom3d", dl: .12 + .06 * k, cls: "glow", gc: "#ff8fc0" }))
        + sv(stamen(), { sz: 48, dl: .52 })
        + many(28, () => pe3d(4 + rnd() * 92, -6 + rnd() * 24, 5.5 + rnd() * 5.5, (rnd() - .5) * 32, 48 + rnd() * 44, 1.9 + rnd() * 1.1, rnd() * .7)),
      lose: () => dim("rgba(60,40,52,", ".62)")
        + many(5, k => sv(petalSvg("#6e5764", "#9e8290", "#d4bcc8", "#806674"), { sz: 46, a: k * 72, an: "anm-wilt", dl: .05 * k, dx: (rnd() - .5) * 28, dy: 32 + rnd() * 18, wr: (rnd() - .5) * 120 }))
        + sv(stamen(), { sz: 46, dl: .3, cls: "mono" })
        + many(18, () => pe3d(8 + rnd() * 84, 8 + rnd() * 30, 5 + rnd() * 4.5, (rnd() - .5) * 24, 38 + rnd() * 36, 1.7 + rnd() * .9, .2 + rnd() * .7, true)),
      hurt: () => dim("rgba(255,80,120,", ".28)") + ring("#ff6f9a", .8, 0, 4)
        + many(14, () => { const a = rnd() * 6.283, d = 14 + rnd() * 30; return pt("pe", rnd() > .5 ? "#c98aa0" : "#ff9fc9", 50, 50, 1.8 + rnd() * 1.6, Math.cos(a) * d, Math.sin(a) * d + 10, .8 + rnd() * .3, rnd() * .12, rnd() * 400); }),
      heal: () => dim("rgba(255,160,200,", ".22)") + ring("#ff8fc0", 1.3, 0, 4)
        + many(5, k => sv(petalSvg(), { sz: 29, a: k * 72, an: "anm-bloom3d", dl: .04 * k, t: 1.3, cls: "glow", gc: "#ff8fc0" }))
        + sv(stamen(), { sz: 29, dl: .25, t: 1.3 })
        + many(10, () => pt("pe", "#ffc2dc", 36 + rnd() * 28, 60 + rnd() * 12, 1.6 + rnd() * 1.4, (rnd() - .5) * 14, -(20 + rnd() * 22), 1.1 + rnd() * .3, rnd() * .45, rnd() * 360)),
      atk: (T, g) => slash(g, "rgba(255,155,204,.6)", 2.2, 0)
        + many(12, () => shot(g, "pe", rnd() > .4 ? "#ffb6d5" : "#ff7db8", 3.4, 2.2, .38 + rnd() * .14, rnd() * .2, { jx: (rnd() - .5) * 5, jy: (rnd() - .5) * 5 }))
        + many(5, k => sv(petalSvg(), { sz: 22, a: k * 72, an: "anm-bloom3d", dl: .32 + .04 * k, t: .75, st: `left:${f(g.bx)}%;top:${f(g.by)}%;` }))
        + burstAt(g, 12, "pe", ["#ffd1e6", "#ff9fc9"], 8, 25, .42, [1.6, 1.6]) + ringAt("#ff8fc0", g.bx, g.by, .6, .4, 3),
      die: () => dim("rgba(80,30,50,", ".44)") + ring("#c98aa0", 1.2, 0, 4)
        + many(18, () => pe3d(16 + rnd() * 68, 12 + rnd() * 28, 5 + rnd() * 4.5, (rnd() - .5) * 28, 42 + rnd() * 42, 1.5 + rnd() * .6, rnd() * .6, true)),
    },

    thunder: {
      in: () => `<i class="fl" style="${col("#dff4ff")}--dl:.04s"></i>` + dim("rgba(8,18,52,", ".68)")
        + forkBolt(28, 0, 48, 52, 18, 4, "#38d8ff", 2.8, "0 0 100 100", .02)
        + forkBolt(72, 0, 52, 52, 18, 4, "#ffe14d", 2.4, "0 0 100 100", .12)
        + ring("#38d8ff", 1.15, .18, 5.2) + sv(plasmaCore("#38d8ff", "#2050ff"), { sz: 44, an: "anm-zap", dl: .14, cls: "glow", gc: "#38d8ff" })
        + burst(16, "sq", ["#ffe14d", "#a8efff"], 50, 16, 48, .7, .18, [.8, 1.6]),
      win: () => `<i class="fl" style="${col("#ffffff")}--dl:0s"></i>` + dim("rgba(6,16,58,", ".82)") + ray("#38d8ff", 3.1, .08, 65) + ray("#ffe14d", 2.8, .18, -45)
        + forkBolt(18, 0, 46, 50, 22, 4, "#38d8ff", 3.2, "0 0 100 100", .04)
        + forkBolt(82, 0, 54, 50, 22, 4, "#ffe14d", 3.0, "0 0 100 100", .18)
        + forkBolt(50, 0, 50, 52, 16, 4, "#7ce8ff", 2.8, "0 0 100 100", .38)
        + ring("#ffe14d", 1.5, .4, 6.2) + ring("#38d8ff", 1.8, .65, 8.2)
        + sv(arcs(8, "#bfe8ff"), { sz: 72, an: "anm-zap", dl: .22, cls: "glow", gc: "#38d8ff" })
        + sv(plasmaCore("#38d8ff", "#2050ff"), { sz: 54, an: "anm-zap", dl: .22, cls: "glow", gc: "#38d8ff" })
        + burst(34, "sq", ["#ffe14d", "#a8efff"], 50, 22, 66, .95, .36, [.9, 1.8]),
      lose: () => dim("rgba(12,16,30,", ".8)") + many(4, i => `<i class="cloud" style="--x:${18 + i * 22};--s:${44 + (i % 2) * 14};--dl:${i * .14}s"></i>`)
        + halves(plasmaCore("#8ea8c8", "#485878"), { sz: 42, cls: "mono", dl: .45 })
        + many(30, () => pt("ln", "#9fb6d8", 4 + rnd() * 92, -8 + rnd() * 14, 1.4 + rnd() * 1.4, -4 - rnd() * 4, 100 + rnd() * 40, .8 + rnd() * .5, .25 + rnd() * 1.8, 0)),
      hurt: () => `<i class="fl" style="${col("#dff4ff")}--dl:0s"></i>`
        + forkBolt(52, 0, 50, 52, 16, 4, "#38d8ff", 2.8, "0 0 100 100", 0)
        + ring("#38d8ff", .8, 0, 4) + sv(plasmaCore("#38d8ff", "#2050ff"), { sz: 30, an: "anm-zap", t: .85, cls: "glow", gc: "#38d8ff" })
        + burst(12, "sq", ["#ffe14d", "#a8efff"], 50, 10, 36, .6, 0, [.8, 1.4]),
      heal: () => dim("rgba(8,30,64,", ".28)") + ring("#7dffd8", 1.3, 0, 4)
        + sv(arcs(6, "#9effea"), { sz: 52, an: "anm-zap", t: 1.3, cls: "glow", gc: "#7dffd8" })
        + sv(plasmaCore("#7dffd8", "#38d8ff"), { sz: 32, t: 1.3, cls: "glow", gc: "#7dffd8" })
        + many(12, () => pt("sq", rnd() > .5 ? "#ffe14d" : "#9effea", 34 + rnd() * 32, 62 + rnd() * 10, .8 + rnd() * 1.2, (rnd() - .5) * 10, -(20 + rnd() * 24), 1 + rnd() * .35, rnd() * .45, 0)),
      atk: (T, g) => forkBolt(g.ax, g.ay, g.bx, g.by, 7.5, 4, "#38d8ff", 3.4, "0 0 100 100", 0, "bolt2")
        + forkBolt(g.ax, g.ay, g.bx, g.by, 6, 4, "#ffe14d", 2.1, "0 0 100 100", .07, "bolt2")
        + sv(plasmaCore("#38d8ff", "#2050ff"), { sz: 18, an: "anm-zap", t: .75, dl: .22, st: `left:${f(g.bx)}%;top:${f(g.by)}%;`, cls: "glow", gc: "#38d8ff" })
        + ringAt("#38d8ff", g.bx, g.by, .6, .28, 3.4) + burstAt(g, 12, "sq", ["#ffe14d", "#a8efff"], 6, 26, .28, [.8, 1.3]),
      die: () => dim("rgba(8,14,34,", ".62)") + `<i class="fl" style="${col("#dff4ff")}--dl:0s"></i>`
        + forkBolt(50, 0, 50, 55, 18, 4, "#38d8ff", 3.2, "0 0 100 100", 0)
        + sv(plasmaCore("#38d8ff", "#2050ff"), { sz: 36, an: "anm-zap", t: 1.5, cls: "glow", gc: "#38d8ff" })
        + ring("#9fd0ff", 1.2, .18, 5) + burst(16, "sq", ["#ffe14d", "#a8efff"], 50, 12, 44, .9, .1, [.8, 1.6]),
    },

    flame: {
      in: () => dim("rgba(60,8,0,", ".56)") + `<i class="heat" style="${col("rgba(255,110,20,.5)")}"></i>` + cv("in")
        + sv(phoenixWing(), { sz: 54, s0: .4, dl: .12, t: 1.35, cls: "glow", gc: "#ff661a" })
        + sv(`<g transform="scale(-1,1)">${phoenixWing()}</g>`, { sz: 54, s0: .4, dl: .18, t: 1.35, cls: "glow", gc: "#ff661a" })
        + ring("#ff7a2b", 1.3, .28, 5.2),
      win: () => dim("rgba(70,10,0,", ".78)") + `<i class="heat" style="${col("rgba(255,120,24,.65)")}"></i>` + cv("win")
        + sv(phoenixWing(), { sz: 72, s0: .35, dl: .15, t: 2.2, cls: "glow", gc: "#ff7a2b" })
        + sv(`<g transform="scale(-1,1)">${phoenixWing()}</g>`, { sz: 72, s0: .35, dl: .22, t: 2.2, cls: "glow", gc: "#ff7a2b" })
        + ring("#ffd27a", 1.6, .28, 6.4) + ring("#ff5218", 1.9, .55, 8.2)
        + burst(24, "em", ["#ffd27a", "#ff681a", "#fff2aa"], 55, 18, 58, 1.3, .3, [.9, 1.6]),
      lose: () => dim("rgba(18,10,8,", ".78)") + `<i class="heat" style="${col("rgba(120,40,10,.35)")}"></i>` + cv("lose")
        + many(12, () => pt("sm", "#6d6562", 26 + rnd() * 48, 45 + rnd() * 25, 8 + rnd() * 6, (rnd() - .5) * 12, -(18 + rnd() * 28), 1.6, .2 + rnd() * .8, 0)),
      hurt: () => `<i class="fl" style="${col("#ff7a2b")}--dl:0s"></i>` + cv("hurt") + ring("#ff5218", .8, .05, 4.2),
      heal: () => dim("rgba(70,30,0,", ".25)") + ring("#ffd27a", 1.3, 0, 4.2) + cv("heal"),
      atk: (T, g) => shot(g, "kn", "none", 16, 8, .4, 0).replace("</i>", `<svg viewBox="-50 -50 100 100" style="width:100%;height:100%;overflow:visible">${fireSpearSvg()}</svg></i>`)
        + many(6, k => shot(g, "ball", "#ff7a2b", 5.2 - k * .45, 5.2 - k * .45, .42, .035 * k))
        + ringAt("#ffd27a", g.bx, g.by, .52, .35, 2.8) + ringAt("#ff541a", g.bx, g.by, .68, .4, 4.0)
        + burstAt(g, 18, "em", ["#ffd27a", "#ff661a", "#fff2aa"], 8, 34, .38, [.9, 1.6]),
      die: () => dim("rgba(18,10,8,", ".64)") + `<i class="heat" style="${col("rgba(120,40,10,.4)")}"></i>` + cv("lose")
        + many(14, () => pt("sm", "#777", 30 + rnd() * 40, 50 + rnd() * 20, 8 + rnd() * 6, (rnd() - .5) * 10, -(20 + rnd() * 30), 1.6, rnd() * .8, 0)),
    },

    pixel: {
      in: () => dim("rgba(20,8,50,", ".56)") + pring("#3dffd0", 1.2, .1, 5) + pring("#ff4df0", 1.4, .35, 7)
        + sv(sprMulti(PX_INV, { k: "#120826", "#": "#3dffd0", h: "#eafff8" }), { sz: 36, an: "anm-pxdrop", t: 1.7, cls: "glow stp", gc: "#3dffd0" })
        + bits(24, PXC, 6, 94, 62, 96, 10, -46, 1.1, .2),
      win: () => dim("rgba(24,8,60,", ".8)") + pring("#ffe14d", 1.5, .2, 5) + pring("#3dffd0", 1.8, .5, 7) + pring("#ff4df0", 2.1, .8, 9)
        + sv(sprMulti(PX_CROWN, { k: "#120826", "#": "#ffd33d", h: "#fff6b0", a: "#ff4df0" }), { sz: 44, an: "anm-pxwin", t: 3.2, dl: .1, cls: "glow stp", gc: "#ffd33d" })
        + bits(48, PXC, 2, 98, -8, 6, 10, 112, 1.8, .4)
        + bits(16, ["#fff6b0", "#ffe14d"], 30, 70, 30, 70, 86, 56, 1.2, .4),
      lose: () => dim("rgba(10,10,18,", ".82)") + sv(sprMulti(PX_SKULL, { k: "#101018", "#": "#928e98", h: "#c8c5d0" }), { sz: 36, an: "anm-pxfall", t: 2.6, dl: .2, cls: "stp" })
        + gl("#ff4d6d", 5, 1.2, .1) + gl("#3dffd0", 3, 1.2, .2) + bits(22, ["#8f8a80", "#5b5870"], 30, 70, 40, 56, 34, 46, 1.6, .9),
      hurt: () => `<i class="fl" style="${col("#ff4d6d")}--dl:0s"></i>` + gl("#ff4d6d", 3, .8, 0)
        + halves(sprMulti(PX_HEART, { k: "#120826", "#": "#ff4d6d", h: "#ffd0d9", a: "#ff88a0" }), { sz: 32, dl: .05, t: .95, cls: "stp" })
        + burst(14, "px", ["#ff4d6d", "#ffe14d"], 50, 8, 34, .7, 0, [1.6, 2.4]),
      heal: () => dim("rgba(10,50,30,", ".3)") + pring("#3dffa0", 1.2, 0, 4)
        + sv(sprMulti(PX_HEART, { k: "#0c281c", "#": "#3dffa0", h: "#d9ffe9", a: "#98ffd0" }), { sz: 30, s0: 1.5, t: 1.3, cls: "glow stp", gc: "#3dffa0" })
        + bits(14, ["#3dffa0", "#d9ffe9"], 34, 66, 62, 74, 10, -34, 1.1, 0),
      atk: (T, g) => shot(g, "kn", "none", 13, 13, .44, 0, { st: "--ang:" + f(g.ang + 45) + "deg;" }).replace("</i>", `<svg viewBox="-50 -50 100 100" style="width:100%;height:100%;overflow:visible">${sprMulti(PX_SWORD, { k: "#120826", "#": "#3dffd0", h: "#ffffff", g: "#ffe14d" })}</svg></i>`)
        + many(4, k => shot(g, "px", PXC[k % 2], 3 - k * .3, 3 - k * .3, .46, .045 * k + .03))
        + pringAt("#3dffd0", g.bx, g.by, .65, .42, 3.4) + pringAt("#ff4df0", g.bx, g.by, .8, .5, 4.6) + burstAt(g, 16, "px", PXC, 8, 30, .42, [1.6, 2]),
      die: () => dim("rgba(10,10,18,", ".62)") + sv(sprMulti(PX_SKULL, { k: "#101018", "#": "#d8dce6", h: "#ffffff" }), { sz: 36, an: "anm-pxfall", t: 1.9, cls: "stp" })
        + gl("#ff4d6d", 4, 1, 0) + pring("#8f8a80", 1.2, .3, 4) + bits(20, ["#8f8a80", "#d8dce6", "#5b5870"], 30, 70, 40, 56, 34, 44, 1.2, .3),
    },

    bushi: {
      in: () => PAPER(".46)") + ring("#14110f", 1.3, .14, 5)
        + sv(sunSvg(), { sz: 62, s0: .65, an: "anm-pop", t: 1.8 })
        + sv(crossKatanaSvg(), { sz: 82, s0: 1.75, an: "anm-pop", t: 1.8, dl: .05 })
        + crescSlash(90, -52, 18, "#14110f", "#f4f4f2", .26)
        + glintSvg(28, .44, 72, 26)
        + idots(16, 20, 80, 35, 80, 36, -28, 1, .28),
      win: () => PAPER(".6)") + ray("#14110f", 3.4, 0, 40) + ring("#14110f", 1.6, .2, 5) + ring("#c8281e", 1.9, .48, 7)
        + sv(sunSvg(), { sz: 78, s0: .4, an: "anm-pop", t: 3.2, dl: .05 })
        + sv(katanaSvg(), { sz: 78, s0: 1.6, an: "anm-pop", t: 3.2, dl: .22 })
        + crescSlash(92, -55, 16, "#14110f", "#c8281e", .6)
        + crescSlash(92, 130, 198, "#14110f", "#f4f4f2", .82)
        + glintSvg(32, .95, 50, 22)
        + idots(30, 6, 94, 65, 96, 38, -58, 1.8, .58),
      lose: () => dim("rgba(68,66,64,", ".72)")
        + sv(sunSvg(), { sz: 60, an: "anm-fade", t: 2.8, dl: .05, cls: "mono" })
        + snap(katanaSvg(), { sz: 72, dl: .48, t: 2.4, cls: "mono" })
        + idots(20, 30, 70, 40, 56, 30, 46, 1.6, .85),
      hurt: () => PAPER(".3)") + ib("#14110f", 50, 50, 34, .8, .05, 0)
        + crescSlash(88, -48, 14, "#c8281e", "#fff", 0)
        + glintSvg(22, .12, 68, 30)
        + burst(12, "", ["#14110f", "#c8281e"], 50, 10, 34, .6, .08, [1, 2.2]),
      heal: () => PAPER(".3)") + ring("#14110f", 1.3, 0, 4)
        + sv(sunSvg(), { sz: 32, s0: 1.4, t: 1.3 })
        + sv(katanaSvg(), { sz: 52, s0: 1.4, t: 1.3, dl: .05 })
        + glintSvg(20, .35, 56, 20)
        + idots(12, 34, 66, 62, 74, 10, -34, 1.1, 0),
      atk: (T, g) => crescSlash(34, g.ang - 48, g.ang + 18, "#14110f", "#c8281e", 0, g.ax, g.ay)
        + slash(g, "#14110f", 1.7, .05) + slash(g, "#fff", .65, .07)
        + crescSlash(36, g.ang - 36, g.ang + 24, "#14110f", "#f4f4f2", .3, g.bx, g.by)
        + crescSlash(32, g.ang + 125, g.ang + 188, "#c8281e", "#fff", .4, g.bx, g.by)
        + glintSvg(24, .42, g.bx, g.by)
        + ringAt("#14110f", g.bx, g.by, .58, .36, 3.2) + burstAt(g, 14, "", ["#14110f", "#c8281e"], 6, 26, .36, [1, 2.2]),
      die: () => dim("rgba(50,48,46,", ".62)") + snap(katanaSvg(), { sz: 58, dl: .1, t: 1.8, cls: "mono" })
        + ring("#8f8a80", 1.2, .3, 4) + idots(18, 30, 70, 42, 58, 30, 42, 1.2, .3),
    },
  };

  /* ---- 粒子火 / WebGL 火焰 (維持既有高效管線) ---- */
  const PAL = {
    fire: [[0, [255, 226, 130]], [.2, [255, 170, 48]], [.45, [255, 96, 18]], [.75, [190, 30, 6]], [1, [50, 6, 0]]],
    dead: [[0, [255, 170, 90]], [.3, [190, 60, 20]], [.6, [90, 30, 20]], [1, [40, 30, 30]]],
    heal: [[0, [255, 252, 220]], [.3, [255, 220, 120]], [.7, [255, 160, 60]], [1, [150, 70, 10]]],
  };
  const isLP = () => document.documentElement.classList.contains("lowpower");
  const spCache = {};
  let spTrimTimer = null;
  function lerpPal(p, f) { for (let i = 1; i < p.length; i++) if (f <= p[i][0]) { const a = p[i - 1], b = p[i], t = (f - a[0]) / (b[0] - a[0] || 1); return a[1].map((v, k) => Math.round(v + (b[1][k] - v) * t)).join(","); } return p[p.length - 1][1].join(","); }
  function sprites(name) {
    if (spCache[name]) return spCache[name];
    const arr = [];
    for (let i = 0; i < 24; i++) {
      const c = document.createElement("canvas"); c.width = c.height = 64;
      const g = c.getContext("2d"), cl = lerpPal(PAL[name], i / 23), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, `rgba(${cl},.95)`); gr.addColorStop(.5, `rgba(${cl},.6)`); gr.addColorStop(1, `rgba(${cl},0)`);
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); arr.push(c);
    }
    return (spCache[name] = arr);
  }
  const env = (t, up, hold, end) => t < up ? t / up : t < hold ? 1 : Math.max(0, 1 - (t - hold) / (end - hold));
  const FM = {
    in:   { x0: .06, x1: .94, kf: 14, ks: 4, sy: .72, h: .7, rate: 70, pal: "fire", I: t => env(t, .25, 1.1, 1.9), sp: 3 },
    win:  { x0: 0, x1: 1, kf: 18, ks: 5, sy: .78, h: 1.0, rate: 62, pal: "fire", I: t => env(t, .35, 2.5, 3.4), sp: 4 },
    lose: { x0: .08, x1: .92, kf: 10, ks: 4, sy: .72, h: .45, rate: 55, pal: "dead", I: t => Math.max(0, 1 - t / 1.4), sp: 2, smoke: true },
    hurt: { x0: .28, x1: .72, kf: 6, ks: 5, sy: .62, h: .55, rate: 130, pal: "fire", I: t => t < .15 ? 1 : Math.max(0, 1 - (t - .15) / .5), sp: 12 },
    heal: { x0: .34, x1: .66, kf: 5, ks: 3, sy: .66, h: .55, rate: 55, pal: "heal", I: t => env(t, .2, .8, 1.3), sp: 6 },
  };
  function startFire2d(cv, mode, T, el, done) {
    const cfg = FM[mode]; if (!cfg || !cv.getContext) return;
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
    const u = Math.min(w, h) / 100, dpr = isLP() ? 1 : Math.min(window.devicePixelRatio || 1, 1.5), full = el.dataset.full === "1";
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext("2d"); g.scale(dpr, dpr);
    const X0 = full ? cfg.x0 : +el.dataset.bx0, X1 = full ? cfg.x1 : +el.dataset.bx1, K = full ? cfg.kf : cfg.ks, y0 = h * (full ? 1.01 : +el.dataset.by), spr = sprites(cfg.pal), smk = sprites("dead");
    const P = [], SP = [], SM = [], ph = []; for (let i = 0; i < K; i++) ph.push(rnd() * 6.283);
    let last = performance.now(), t0 = last, acc = 0, accS = 0, accM = 0;
    const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
    function frame(now) {
      if (!el.isConnected) { done && done(); return; }
      if (isLP() && now - last < 32) { requestAnimationFrame(frame); return; }
      const t = (now - t0) / 1000, dt = Math.min(.05, (now - last) / 1000); last = now;
      if (t > T + .1) { done && done(); return; }
      const I = cfg.I(t), span = (X1 - X0) * w;
      acc += cfg.rate * K * I * dt;
      while (acc >= 1) {
        acc--; const c = Math.floor(rnd() * K), flare = .55 + .45 * Math.sin(t * 3.2 + ph[c] * 2), cx = X0 * w + (c + .5) / K * span + Math.sin(t * .8 + ph[c]) * u * 2.4;
        if (rnd() > flare) continue;
        const life = .7 + rnd() * .9;
        P.push({ x: cx + gauss() * span / K * .55, y: y0, vx: (rnd() - .5) * u * 5, vy: -h * cfg.h * (.85 + rnd() * .6), age: 0, life, sz: u * (4.5 + rnd() * 6.5), ph: rnd() * 6.283, fr: 2.5 + rnd() * 4.5, am: u * (2.2 + rnd() * 4.2) });
      }
      accS += cfg.sp * K * I * dt;
      while (accS >= 1) { accS--; const c = Math.floor(rnd() * K); SP.push({ x: X0 * w + (c + .5) / K * span + gauss() * span / K * .4, y: y0 - rnd() * h * .15, vx: (rnd() - .5) * u * 14, vy: -h * (.35 + rnd() * .75), age: 0, life: 1 + rnd() * 1.1, sz: u * (.3 + rnd() * .45), ph: rnd() * 6.283 }); }
      if (cfg.smoke) { accM += 14 * dt; while (accM >= 1) { accM--; SM.push({ x: X0 * w + rnd() * span, y: y0 - h * (.1 + rnd() * .12), vy: -h * (.12 + rnd() * .1), vx: (rnd() - .5) * u * 3, age: 0, life: 1.8 + rnd() * .9, sz: u * (14 + rnd() * 14) }); } }
      g.clearRect(0, 0, w, h);
      g.globalCompositeOperation = "source-over";
      for (let i = SM.length - 1; i >= 0; i--) {
        const p = SM[i]; p.age += dt; const f = p.age / p.life; if (f >= 1) { SM.splice(i, 1); continue; }
        g.globalAlpha = .26 * (1 - f) * Math.min(1, f * 6); const s = p.sz * (1 + f * 1.6);
        g.drawImage(smk[10], p.x + p.vx * p.age - s / 2, p.y + p.vy * p.age - s / 2, s, s);
      }
      g.globalCompositeOperation = "lighter";
      for (let i = P.length - 1; i >= 0; i--) {
        const p = P[i]; p.age += dt; const f = p.age / p.life; if (f >= 1) { P.splice(i, 1); continue; }
        const px = p.x + p.vx * p.age + Math.sin(p.age * p.fr + p.ph) * p.am * (.3 + f), py = p.y + p.vy * p.age * (1 - .35 * f), s = p.sz * (1 - .55 * f);
        g.globalAlpha = Math.min(1, f * 12) * Math.pow(1 - f, .9) * .3;
        g.drawImage(spr[Math.min(23, Math.floor(f * 23))], px - s * .5, py - s * 1.1, s, s * 2.3);
      }
      for (let i = SP.length - 1; i >= 0; i--) {
        const p = SP[i]; p.age += dt; const f = p.age / p.life; if (f >= 1) { SP.splice(i, 1); continue; }
        const px = p.x + p.vx * p.age + Math.sin(p.age * 6 + p.ph) * u * 1.2, py = p.y + p.vy * p.age + 14 * p.age * p.age * u * .4, s = p.sz * (1 - f * .4) * 2.2;
        g.globalAlpha = (1 - f) * (.65 + .35 * Math.sin(p.age * 30 + p.ph));
        g.drawImage(spr[Math.min(8, Math.floor(f * 12))], px - s / 2, py - s / 2, s, s);
      }
      g.globalAlpha = 1;
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  const VS = "attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}";
  const FS = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 res;uniform vec2 xr;uniform float t,I,hh,yb,aspect,pal,dens;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.02+vec2(3.1,1.7);a*=.5;}return v;}
void main(){
  vec2 uv=gl_FragCoord.xy/res;
  float y=(uv.y-yb)/max(hh,.001);
  float x=(uv.x-xr.x)/(xr.y-xr.x);
  if(y<0.||x<-.15||x>1.15){gl_FragColor=vec4(0.);return;}
  float yn=clamp(y,0.,1.5);
  float wob=fbm(vec2(x*2.5,y*1.4-t*.9));
  float xx=x*(xr.y-xr.x)*aspect*8.5*dens+(wob-.5)*3.4*yn;
  float n=fbm(vec2(xx,y*1.5-t*2.2));
  float n2=fbm(vec2(xx*1.9+4.,y*2.6-t*3.4));
  float env=smoothstep(-.05,.12,x)*smoothstep(1.05,.88,x);
  float body=pow(max(0.,1.-yn),.85);
  float v=((n*.75+n2*.5)*1.7+.1)*body*env-.04;
  float a=smoothstep(.3,.42,v)*smoothstep(0.,.12,I)*smoothstep(0.,.07,y);
  vec3 c;
  if(pal<.5){c=mix(vec3(.55,.04,.0),vec3(1.,.26,.02),smoothstep(.3,.55,v));c=mix(c,vec3(1.,.7,.1),smoothstep(.55,.82,v));c=mix(c,vec3(1.,.95,.65),smoothstep(.9,1.15,v));}
  else if(pal<1.5){c=mix(vec3(.18,.05,.03),vec3(.7,.2,.05),smoothstep(.22,.55,v));c=mix(c,vec3(.9,.55,.25),smoothstep(.6,.95,v));}
  else{c=mix(vec3(.9,.45,.05),vec3(1.,.8,.25),smoothstep(.25,.6,v));c=mix(c,vec3(1.,.98,.8),smoothstep(.7,1.,v));}
  vec2 sp=vec2(uv.x*aspect*38.,(uv.y-yb)*22.-t*5.);
  vec2 id=floor(sp);vec2 f=fract(sp)-.5;float r=hash(id);
  vec2 off=(vec2(hash(id+7.),hash(id+13.))-.5)*.5;
  float spark=smoothstep(.1,.0,length(f-off))*step(.94,r)*step(y,1.15)*env*smoothstep(0.,.1,I);
  gl_FragColor=vec4(c*a+vec3(1.,.8,.3)*spark,max(a,spark));
}`;
  const PALN = { fire: 0, dead: 1, heal: 2 };
  function startFireGL(cv, mode, T, el, done) {
    const cfg = FM[mode]; if (!cfg) return true;
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return true;
    const full = el.dataset.full === "1", lp = isLP(), sc = lp ? (full ? .35 : .6) : (full ? .6 : 1);
    cv.width = Math.max(2, Math.round(w * sc)); cv.height = Math.max(2, Math.round(h * sc));
    const gl = cv.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
    if (!gl) return false;
    cv._gl = gl;
    cv.addEventListener("webglcontextlost", e => { e.preventDefault(); done && done(); });
    const mk = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const vs = mk(gl.VERTEX_SHADER, VS), fs = mk(gl.FRAGMENT_SHADER, FS); if (!vs || !fs) return false;
    const pg = gl.createProgram(); gl.attachShader(pg, vs); gl.attachShader(pg, fs); gl.linkProgram(pg);
    if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) return false;
    gl.useProgram(pg);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pg, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U = n => gl.getUniformLocation(pg, n);
    gl.viewport(0, 0, cv.width, cv.height);
    const sx0 = full ? cfg.x0 : Math.max(0, +el.dataset.bx0 - .03), sx1 = full ? cfg.x1 : Math.min(1, +el.dataset.bx1 + .03);
    gl.uniform2f(U("res"), cv.width, cv.height); gl.uniform2f(U("xr"), sx0, sx1); gl.uniform1f(U("dens"), full ? 1 : 1.8);
    gl.uniform1f(U("aspect"), w / h); gl.uniform1f(U("pal"), PALN[cfg.pal] || 0);
    gl.uniform1f(U("yb"), full ? -.02 : 1 - (+el.dataset.by));
    const uT = U("t"), uI = U("I"), uH = U("hh"), seed = rnd() * 50;
    const t0 = performance.now();
    let lastDraw = 0;
    function frame(now) {
      if (!el.isConnected || gl.isContextLost()) { done && done(); return; }
      if (isLP() && now - lastDraw < 32) { requestAnimationFrame(frame); return; }
      lastDraw = now;
      const t = (now - t0) / 1000; if (t > T + .1) { done && done(); return; }
      const I = cfg.I(t);
      gl.uniform1f(uT, t + seed); gl.uniform1f(uI, I);
      gl.uniform1f(uH, cfg.h * (full ? 1 : .6) * (.28 + .72 * Math.pow(Math.max(0, I), .7)));
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      requestAnimationFrame(frame);
    }
    cv._loop = true; requestAnimationFrame(frame);
    return true;
  }

  let fireLive = 0;
  function startFire(cv, mode, T, el) {
    if (fireLive >= 3) { cv.remove(); return; }
    if (spTrimTimer) { clearTimeout(spTrimTimer); spTrimTimer = null; }
    fireLive++;
    let freed = false;
    const done = () => {
      if (freed) return; freed = true; fireLive--;
      cv.style.display = "none";
      try { const gl = cv._gl; if (gl) { const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } } catch (e) {}
      cv._gl = null; cv.width = cv.height = 1; cv.remove();
      if (fireLive <= 0 && !spTrimTimer) {
        spTrimTimer = setTimeout(() => {
          spTrimTimer = null;
          if (fireLive > 0) return;
          for (const k of Object.keys(spCache)) {
            try { (spCache[k] || []).forEach(c => { c.width = c.height = 1; }); } catch (e) {}
            delete spCache[k];
          }
        }, 15000);
      }
    };
    let ok = false;
    try { ok = startFireGL(cv, mode, T, el, done); } catch (e) { ok = false; }
    if (!ok) {
      try {
        if (cv._gl) { const n = cv.cloneNode(false); cv.replaceWith(n); cv = n; }
        cv._gl = null; startFire2d(cv, mode, T, el, done);
      } catch (e) { cv.style.display = "none"; }
    }
    setTimeout(done, T * 1000 + 600);
  }

  /* ---- 專屬音效 (使用 fx.js 升級版 Master + Reverb 合成引擎) ---- */
  const T_ = (...a) => { const F = window.SGS_FX; if (F && F.tone) F.tone(...a); };
  const N_ = (...a) => { const F = window.SGS_FX; if (F && F.noise) F.noise(...a); };
  const W_ = (...a) => { const F = window.SGS_FX; if (F && F.whoosh) F.whoosh(...a); };
  const C_ = (...a) => { const F = window.SGS_FX; if (F && F.chime) F.chime(...a); };
  const S_ = (...a) => { const F = window.SGS_FX; if (F && F.strike) F.strike(...a); };
  const crackle = (n, t0, span, v) => { for (let i = 0; i < n; i++) N_(.03 + Math.random() * .035, v * (.45 + Math.random() * .45), 2400 + Math.random() * 2800, 900, t0 + Math.random() * span, 1.8, { rev: .25, pan: (Math.random() - .5) * .6 }); };
  const arp = (fs, type, dur, v, gap, t0, opt) => fs.forEach((fr, i) => T_(fr, dur, type, v, fr, (t0 || 0) + i * gap, opt));
  const SND = {
    ink: {
      in() { W_(.44, .34, 420, 2900, 0, 1.3); S_(102, 52, .45, .42, .08, .42); C_([523.25, 659.25], .36, .12, .09, .48); },
      win() { S_(92, 46, .65, .5, 0, .52); C_([523.25, 587.33, 659.25, 783.99, 880], .48, .19, .095, .55); },
      lose() { S_(96, 44, .75, .42, 0, .48); arp([392, 349.23, 293.66, 261.63], "triangle", .46, .16, .18, .18, { lpf: 1400, rev: .42 }); },
      hurt() { W_(.2, .45, 2900, 480, 0, 1.2); S_(148, 56, .22, .42, .02, .3); },
      heal() { C_([659.25, 783.99, 987.77], .44, .18, .09, .5); },
      atk() { W_(.24, .48, 560, 3600, 0, 1.5); S_(120, 58, .2, .36, .18, .35); },
      die() { S_(78, 38, .9, .5, 0, .6); arp([293.66, 261.63, 220, 196], "triangle", .55, .15, .2, .28, { lpf: 1100, rev: .55 }); },
    },
    sakura: {
      in() { C_([1318.51, 1567.98, 1975.53, 2349.32], .52, .11, .085, .62); W_(.45, .14, 2400, 5400, 0, 2.2); },
      win() { C_([523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98], .58, .17, .09, .62); W_(.55, .12, 3600, 6800, .35, 2.4); },
      lose() { arp([783.99, 659.25, 523.25, 392], "sine", .64, .15, .22, 0, { rev: .55 }); W_(.52, .1, 1500, 420, .18, 1.2); },
      hurt() { W_(.22, .3, 2300, 560, 0, 1.3); S_(250, 130, .2, .3, 0, .3); },
      heal() { C_([783.99, 987.77, 1174.66, 1567.98], .48, .16, .08, .58); },
      atk() { W_(.26, .34, 1400, 4400, 0, 1.7); C_([1318.51, 1760, 2349.32], .26, .1, .055, .48); },
      die() { arp([987.77, 783.99, 659.25, 523.25, 392], "sine", .65, .14, .18, 0, { rev: .58 }); W_(.65, .09, 1800, 420, .1, 1.2); },
    },
    thunder: {
      in() { S_(115, 38, .38, .44, 0, .5); N_(.09, .48, 4200, 1100, 0, .9, { rev: .48 }); N_(.45, .32, 850, 140, .06, .8, { type: "lowpass", rev: .5 }); },
      win() { S_(100, 36, .62, .48, 0, .55); N_(.12, .5, 4400, 900, 0, .9, { rev: .5 }); arp([196, 246.94, 293.66, 392], "sawtooth", .48, .12, .11, .28, { lpf: 1100, rev: .45 }); C_([1567.98, 2093], .55, .1, .08, .58); },
      lose() { N_(.95, .36, 560, 120, 0, .7, { type: "lowpass", rev: .48 }); S_(76, 36, .85, .38, .08, .45); },
      hurt() { T_(840, .16, "sawtooth", .16, 95, 0, { lpf: 2200, rev: .35 }); N_(.14, .46, 3800, 500, 0, .8, { rev: .38 }); S_(130, 48, .18, .34, 0, .3); },
      heal() { C_([783.99, 987.77, 1318.51, 1567.98], .24, .14, .06, .48); },
      atk() { T_(1060, .14, "sawtooth", .15, 110, 0, { lpf: 2400, rev: .38 }); N_(.16, .46, 4600, 580, .02, .85, { rev: .4 }); S_(110, 44, .24, .38, .22, .42); },
      die() { S_(82, 32, .95, .48, .04, .6); N_(.85, .48, 3600, 160, 0, .7, { rev: .55 }); },
    },
    flame: {
      in() { W_(.54, .42, 420, 2800, 0, 1.0); crackle(7, .12, .75, .28); },
      win() { W_(1.05, .4, 300, 2400, 0, .9); crackle(12, .1, 1.4, .32); arp([130.81, 196, 261.63, 392], "sawtooth", .68, .1, .08, .25, { lpf: 920, rev: .48 }); },
      lose() { W_(.75, .35, 2200, 260, 0, .9); crackle(5, 0, .7, .22); T_(110, .75, "triangle", .16, 48, 0, { lpf: 650, rev: .45 }); },
      hurt() { W_(.28, .48, 2400, 480, 0, 1.0); crackle(5, 0, .28, .34); S_(135, 52, .22, .36, 0, .3); },
      heal() { crackle(6, 0, .6, .2); C_([523.25, 659.25, 783.99], .48, .16, .1, .48); },
      atk() { W_(.36, .46, 460, 2900, 0, 1.1); crackle(4, .18, .28, .3); S_(110, 48, .24, .36, .28, .36); },
      die() { W_(.85, .42, 2200, 180, 0, .9); crackle(6, 0, .8, .26); T_(95, .85, "triangle", .18, 42, 0, { lpf: 540, rev: .52 }); },
    },
    pixel: {
      in() { arp([523.25, 659.25, 783.99, 1046.5], "square", .13, .14, .065, 0, { lpf: 2600, rev: .24 }); },
      win() { arp([523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51], "square", .14, .15, .085, 0, { lpf: 2800, rev: .28 }); T_(261.63, .55, "triangle", .18, 261.63, .1, { rev: .2 }); },
      lose() { arp([392, 369.99, 349.23, 329.63, 261.63], "square", .19, .14, .13, 0, { lpf: 2000, rev: .26 }); W_(.36, .16, 1800, 320, .45, 1.2); },
      hurt() { T_(440, .17, "square", .17, 110, 0, { lpf: 2100, rev: .2 }); N_(.09, .24, 2800, 800, 0, 1.2); },
      heal() { arp([659.25, 783.99, 987.77, 1318.51], "square", .11, .13, .055, 0, { lpf: 2600, rev: .25 }); },
      atk() { T_(1380, .14, "square", .14, 210, 0, { lpf: 2800, rev: .22 }); N_(.05, .18, 3600, 1000, 0, 1.2); },
      die() { arp([523.25, 415.3, 329.63, 261.63, 196, 130.81], "square", .19, .14, .11, 0, { lpf: 1900, rev: .3 }); N_(.45, .18, 2200, 220, .55, .9); },
    },
    bushi: {
      in() { W_(.19, .38, 750, 5200, 0, 1.7); T_(2240, .52, "sine", .12, 2210, .1, { rev: .52 }); S_(94, 48, .38, .44, .05, .42); },
      win() { S_(82, 42, .48, .5, 0, .48); S_(82, 42, .48, .46, .26, .48); S_(96, 46, .65, .52, .52, .52); C_([523.25, 587.33, 783.99, 880, 1046.5], .48, .18, .11, .56); T_(2480, .52, "sine", .09, 2450, .75, { rev: .55 }); },
      lose() { S_(78, 38, .85, .48, 0, .52); W_(.28, .24, 2600, 420, .1, 1.2); arp([392, 329.63, 261.63], "triangle", .55, .15, .21, .28, { lpf: 1300, rev: .45 }); },
      hurt() { W_(.14, .44, 1050, 5600, 0, 1.8); S_(118, 54, .2, .42, .07, .35); },
      heal() { C_([783.99, 880, 1174.66, 1318.51], .54, .14, .11, .55); },
      atk() { W_(.16, .44, 920, 5800, 0, 1.9); T_(2680, .24, "sine", .1, 2600, .12, { rev: .48 }); S_(115, 52, .18, .34, .28, .35); },
      die() { S_(72, 34, 1.0, .5, 0, .6); W_(.28, .3, 3000, 320, .05, 1.1); arp([329.63, 293.66, 246.94, 196], "triangle", .56, .15, .19, .24, { lpf: 1100, rev: .55 }); },
    },
  };
  function sound(id, kind) { const sn = SND[id] && SND[id][kind]; if (sn) try { sn(); } catch (e) {} }

  /* ---- 播放 ---- */
  const live = new Set();
  function play(id, kind, rect, o) {
    css();
    const th = THEMES[id], b = B[id];
    if (!th || !b || !rect) return null;
    if (document.hidden) return null;
    if (!(o && o.full) && live.size >= 12) return null;
    o = o || {};
    const T = DUR[kind] || 2, el = document.createElement("div");
    const capPx = Math.max(200, Math.min(300, window.innerWidth * .72));
    const side = o.full ? Math.min(rect.w, rect.h) : Math.min(Math.max(rect.w, rect.h) * (o.k || (kind === "in" ? 2.4 : 3.3)), capPx);
    const w = o.full ? rect.w : side, h = o.full ? rect.h : side, cx = rect.l + rect.w / 2, cy = rect.t + rect.h / 2;
    el.className = "anm";
    el.style.cssText = `left:${o.full ? rect.l : cx - w / 2}px;top:${o.full ? rect.t : cy - h / 2}px;width:${w}px;height:${h}px;--u:${Math.min(w, h) / 100}px;--T:${T}s;--c1:${th.c1};--c2:${th.c2};--c3:${th.c3}`;
    if (o.z) el.style.zIndex = o.z;
    el.dataset.full = o.full ? "1" : "";
    if (!o.full) {
      const L0 = cx - w / 2, T0 = cy - h / 2, by = (rect.t + rect.h - T0) / h, bx0 = (rect.l - L0) / w, bx1 = (rect.l + rect.w - L0) / w;
      el.dataset.by = by; el.dataset.bx0 = bx0; el.dataset.bx1 = bx1;
      el.style.setProperty("--by", by); el.style.setProperty("--bx0", bx0); el.style.setProperty("--bx1", bx1);
    }
    if (reduce()) {
      el.innerHTML = `<i class="dot" style="--c:${th.c2};--T:${Math.min(T, 1.2)}s"></i>`;
    } else {
      sd = (o.seed || (id.charCodeAt(0) * 131 + kind.length * 31)) >>> 0;
      el.innerHTML = b[kind](T, o.g);
    }
    if (!o.full) {
      const mx = rect.l + rect.w / 2, my = rect.t + rect.h / 2;
      const pl = [...document.querySelectorAll(".pl[data-idx]")].find(e => { const r = e.getBoundingClientRect(); return mx >= r.left && mx <= r.right && my >= r.top && my <= r.bottom; });
      if (pl) { const r = pl.getBoundingClientRect(); el._fi = pl.dataset.idx; el._fl = r.left; el._ft = r.top; }
    }
    document.body.append(el); live.add(el);
    el.querySelectorAll("canvas[data-fire]").forEach(c => startFire(c, c.dataset.fire, T, el));
    setTimeout(() => { el.querySelectorAll("canvas").forEach(c => { c.style.display = "none"; c.width = c.height = 1; }); el.remove(); live.delete(el); }, T * 1000 + 300);
    return el;
  }
  function clearAll() { live.forEach(e => e.remove()); live.clear(); }
  let followRaf = 0;
  function followSeats() {
    followRaf = 0;
    live.forEach(el => {
      if (el._fi == null) return;
      const s = document.querySelector(`.pl[data-idx="${el._fi}"]`); if (!s) return;
      const r = s.getBoundingClientRect();
      el.style.transform = `translate(${r.left - el._fl}px,${r.top - el._ft}px)`;
    });
  }
  window.addEventListener("scroll", () => { if (!followRaf && live.size) followRaf = requestAnimationFrame(followSeats); }, { capture: true, passive: true });
  const rectOf = e => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; };
  const seatEl = i => document.querySelector(`.pl[data-idx="${i}"]`);
  const vw = () => ({ l: 0, t: 0, w: window.innerWidth, h: window.innerHeight });

  /* ---- 對局事件: 進場 / 勝負 (每個人都看得到) ---- */
  const st = { started: false, over: false, last: 0 };
  function anOf(snap, i) { const s = (snap.avstyles || {})[i]; return s && s.an && THEMES[s.an] ? s.an : ""; }
  function onSnap(snap) {
    if (!snap || !snap.players || snap.lesson) return;
    const now = Date.now();
    if (now - st.last > 5000) { st.started = false; st.over = false; }
    st.last = now;
    if (!snap.over) {
      st.over = false;
      if (!st.started) {
        st.started = true;
        if ((snap.round || 1) <= 1) setTimeout(() => entrance(snap), 650);
      }
      return;
    }
    st.started = false;
    if (st.over) return;
    st.over = true;
    setTimeout(() => finale(snap), 500);
  }
  function entrance(snap) {
    if (document.hidden) return;
    let n = 0;
    snap.players.forEach(p => {
      const id = anOf(snap, p.idx);
      if (id && seatEl(p.idx)) setTimeout(() => { const el = seatEl(p.idx); if (el) play(id, "in", rectOf(el)); }, 120 * n++);
    });
    const mine = snap.players.find(p => p.is_viewer && anOf(snap, p.idx)), first = snap.players.find(p => anOf(snap, p.idx)), sp = mine || first;
    if (sp) setTimeout(() => sound(anOf(snap, sp.idx), "in"), 700);
  }
  let pendingFinale = null;
  function finale(snap) {
    if (document.hidden) { pendingFinale = { snap, t: Date.now() }; return; }
    const W = typeof winnerSet === "function" ? winnerSet(snap) : new Set();
    if (!W.size) return;
    let me = null;
    snap.players.forEach(p => {
      const id = anOf(snap, p.idx), e = id && seatEl(p.idx);
      if (!e) return;
      const kind = W.has(p.idx) ? "win" : "lose";
      if (p.is_viewer) { me = [id, kind]; return; }
      play(id, kind, rectOf(e), { k: 3.6 });
    });
    if (me) play(me[0], me[1], vw(), { full: true });
    const first = snap.players.find(p => anOf(snap, p.idx) && W.has(p.idx)) || snap.players.find(p => anOf(snap, p.idx));
    if (me) sound(me[0], me[1]); else if (first) sound(anOf(snap, first.idx), W.has(first.idx) ? "win" : "lose");
  }

  function num(rect, kind, n, z) {
    n = Math.abs(+n || 0); if (!n || (kind !== "hurt" && kind !== "heal") || !rect) return;
    css();
    const e = document.createElement("div"), sz = Math.max(30, Math.min(72, rect.h * .62));
    e.className = "anmn"; e.textContent = (kind === "hurt" ? "-" : "+") + n;
    e.style.cssText = `left:${rect.l + rect.w / 2}px;top:${rect.t + rect.h * .45}px;font-size:${sz}px;--nc:${kind === "hurt" ? "#ff5d73" : "#46e0a0"};` + (z ? `z-index:${z + 1};` : "");
    document.body.append(e); setTimeout(() => e.remove(), 1700);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    clearAll(); document.querySelectorAll(".anmn").forEach(e => e.remove());
    for (const k in lastEv) delete lastEv[k];
    if (pendingFinale && Date.now() - pendingFinale.t < 30000) { const p = pendingFinale; pendingFinale = null; setTimeout(() => finale(p.snap), 400); } else pendingFinale = null;
  });
  const curSnap = () => (typeof S !== "undefined" && S) ? S.snap : null;
  const lastEv = {};
  function event(seat, kind, n) {
    const snap = curSnap(), id = snap && snap.players ? anOf(snap, seat) : "";
    if (!id) return false;
    if (document.hidden) return true;
    const k = seat + kind, now = Date.now();
    if (lastEv[k] && now - lastEv[k] < 350) return true;
    lastEv[k] = now;
    const e = seatEl(seat);
    if (e) { const r = rectOf(e); play(id, kind, r, { k: 2.4 }); sound(id, kind); num(r, kind, n); }
    return true;
  }
  const geom = (ax, ay, bx, by) => { const W = window.innerWidth, H = window.innerHeight, dx = bx - ax, dy = by - ay; return { ax: ax / W * 100, ay: ay / H * 100, bx: bx / W * 100, by: by / H * 100, dx, dy, ang: Math.atan2(dy, dx) * 180 / Math.PI, len: Math.hypot(dx, dy) }; };
  const lastAtk = {};
  function attack(from, to) {
    const snap = curSnap(), id = snap && snap.players ? anOf(snap, from) : "";
    if (!id || from === to) return false;
    if (document.hidden) return true;
    const k = from + ">" + to, now = Date.now();
    if (lastAtk[k] && now - lastAtk[k] < 600) return true;
    lastAtk[k] = now;
    const a = seatEl(from), b = seatEl(to);
    if (a && b) { const ra = rectOf(a), rb = rectOf(b); play(id, "atk", vw(), { full: true, g: geom(ra.l + ra.w / 2, ra.t + ra.h / 2, rb.l + rb.w / 2, rb.t + rb.h / 2) }); }
    sound(id, "atk");
    return true;
  }
  const anyIn = () => { const snap = curSnap(); return !!(snap && snap.players && snap.players.some(p => anOf(snap, p.idx))); };
  function pvZ(rect) {
    try { const e = document.elementFromPoint(rect.l + rect.w / 2, rect.t + rect.h / 2), m = e && e.closest(".modal,#rooms,#auth"); const z = m ? parseInt(getComputedStyle(m).zIndex, 10) : NaN; if (z) return z + 1; } catch (e) {}
    return 19;
  }
  function preview(id, kind, rect, foeRect) {
    clearAll();
    if (!rect) return null;
    const PZ = pvZ(rect);
    if (kind === "hurt" || kind === "heal") num(rect, kind, 1, PZ);
    let el = null;
    if (kind === "atk") {
      const g = foeRect
        ? geom(rect.l + rect.w / 2, rect.t + rect.h / 2, foeRect.l + foeRect.w / 2, foeRect.t + foeRect.h / 2)
        : geom(rect.l - rect.w * .35, rect.t + rect.h / 2, rect.l + rect.w * 1.35, rect.t + rect.h / 2);
      el = play(id, "atk", vw(), { full: true, z: PZ, g });
    } else {
      el = play(id, kind, rect, { k: kind === "hurt" || kind === "heal" ? 2.2 : 1.7, z: PZ });
    }
    sound(id, kind);
    return el;
  }
  window.SGS_ANIM = { THEMES, DUR, emblem, play, preview, sound, event, attack, anyIn, clearAll, onSnap, rectOf, vw };
})();
