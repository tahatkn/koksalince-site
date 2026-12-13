/* ==========================================================================
   giris/cekirdek.js — açılış girişinin ortak çekirdeği (her sitede aynı dosya)

   Site açılınca tam ekran, birkaç saniyelik 3D giriş oynatır; sonra kendini
   tümüyle kaldırır. Sahneyi (ne çizileceğini) sitenin kendi sahne.js dosyası
   verir; çekirdek tuvali, zamanı, kapağı, "Geç" düğmesini ve temizliği yönetir.

   Kurallar (hepsi burada uygulanır):
     - Ziyaret başına bir kez (ve sayfa yenilenince) oynar. Buna <head>'deki
       küçük "kapı" script'i karar verir: html.giris sınıfını ekler ve bu
       paketi (giris.js) o zaman indirir. Kapı "hayır" derse paket hiç inmez.
     - Her an geçilebilir: tıklama, herhangi bir tuş, kaydırma, "Geç" düğmesi.
     - 3D üç saniyede hazır olmazsa kapı kapağı kaldırır; giriş oynamaz.
     - "Hareketi azalt" açıksa, WebGL2 yoksa, veri tasarrufu açıksa oynamaz.
     - Kaydırmaya bağlı hiçbir şey yoktur; zaman çizelgesi saf zamana bağlıdır.

   Paket: derle.sh bu dosyayı, sahne.js'i ve Three.js'in kullanılan parçalarını
   tek dosyada (giris.js) toplar.
   ========================================================================== */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Mesh, InstancedMesh, PlaneGeometry, SphereGeometry,
  Vector2, Vector3, Color, Matrix4, MeshBasicMaterial, ShaderMaterial, AdditiveBlending, DoubleSide, FrontSide,
} from "three";

/* ---------- küçük matematik ---------- */
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const outCubic = (x) => 1 - Math.pow(1 - x, 3);
export const inCubic = (x) => x * x * x;
export const inOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
export const inOutSine = (x) => 0.5 - 0.5 * Math.cos(Math.PI * x);
export const outQuint = (x) => 1 - Math.pow(1 - x, 5);
export const outBack = (x) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2);
export const outElastic = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, -9 * x) * Math.sin((x * 9 - 0.75) * 2.0944) + 1);
export const outBounce = (x) => {
  const n = 7.5625, d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
};
export const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const bump = (x) => (x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x));
export function rng(seed) { // tekrarlanabilir rastgele (mulberry32)
  return function () {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ==========================================================================
   Malzemeler
   ========================================================================== */

/**
 * Yumuşak stüdyo ışıklı yüzey. Hazır PBR malzemesi ve ortam haritası yerine küçük
 * bir gölgelendirici: derlenmesi ve çalışması ucuz, dosya gerektirmez. Işıklar
 * kameraya göre sabittir (sol üstte ana ışık, sağ arkada kenar ışığı, alttan dolgu).
 *   renk      taban rengi (kose:true ise geometrinin "color" niteliğiyle çarpılır; InstancedMesh'te
 *             setColorAt ile verilen renkle de çarpılır)
 *   duz       düz yüzeyli (köşeli, az çokgenli) görünüm
 *   parlak    parlama gücü (0 mat – 1 cilalı)      sert  parlamanın keskinliği
 *   kenar     kenar ışığının rengi                 kenarG gücü
 *   golge/isikli  gölgede ve ışıkta ortam rengi çarpanları
 *   saydam    uAlfa ile saydamlaşabilir            ciftYuz iki yüzü de çiz
 *   ciz       uCiz ile boyuna çizilerek belirir (uv.x 0–1 olan borularda)
 */
export function yuzey(o = {}) {
  return new ShaderMaterial({
    vertexColors: !!o.kose,
    transparent: !!o.saydam,
    depthWrite: o.derinlik !== false,
    side: o.ciftYuz ? DoubleSide : FrontSide,
    defines: Object.assign({}, o.kose ? { KOSE: 1 } : {}, o.duz ? { DUZ: 1 } : {}, o.ciz ? { CIZ: 1 } : {}),
    uniforms: {
      uRenk: { value: new Color(o.renk ?? 0xffffff) },
      uGolge: { value: new Color(o.golge ?? 0x1c2030) },
      uIsikli: { value: new Color(o.isikli ?? 0x6e7488) },
      uAna: { value: o.ana ?? 0.7 },
      uParlak: { value: o.parlak ?? 0.35 }, uSert: { value: o.sert ?? 50 },
      uKenar: { value: new Color(o.kenar ?? 0x8899cc) }, uKenarG: { value: o.kenarG ?? 0.15 },
      uIsi: { value: 0 }, uIsiRenk: { value: new Color(o.isiRenk ?? 0xffffff) },
      uAlfa: { value: 1 }, uCiz: { value: 2 },
    },
    vertexShader: [
      "varying vec3 vN,vP,vC;varying float vU;",
      "void main(){",
      "vec4 lp=vec4(position,1.);vec3 ln=normal;",
      "#ifdef USE_INSTANCING",
      "lp=instanceMatrix*lp;ln=mat3(instanceMatrix)*ln;",
      "#endif",
      "vec4 mv=modelViewMatrix*lp;",
      "vN=normalMatrix*ln;vP=mv.xyz;vU=uv.x;",
      "vC=vec3(1.);",
      "#ifdef KOSE",
      "vC*=color;",
      "#endif",
      "#ifdef USE_INSTANCING_COLOR",
      "vC*=instanceColor;",
      "#endif",
      "gl_Position=projectionMatrix*mv;}",
    ].join("\n"),
    fragmentShader: [
      "uniform vec3 uRenk,uGolge,uIsikli,uKenar,uIsiRenk;uniform float uAna,uParlak,uSert,uKenarG,uIsi,uAlfa,uCiz;",
      "varying vec3 vN,vP,vC;varying float vU;",
      "void main(){",
      "#ifdef CIZ",
      "if(vU>uCiz)discard;",
      "#endif",
      "#ifdef DUZ",
      "vec3 N=normalize(cross(dFdx(vP),dFdy(vP)));",
      "#else",
      "vec3 N=normalize(vN);if(!gl_FrontFacing)N=-N;",
      "#endif",
      "vec3 V=normalize(-vP),R=reflect(-V,N);",
      "vec3 Lk=normalize(vec3(-.5,.75,.6)),Lr=normalize(vec3(.85,.15,-.45)),Lf=normalize(vec3(.2,-.9,.35));",
      "vec3 base=uRenk*vC;",
      "float nk=dot(N,Lk);",
      "float wrap=max(nk,0.)*.72+(nk*.5+.5)*.28;",
      "vec3 col=base*(mix(uGolge,uIsikli,N.y*.5+.5)+wrap*uAna+vec3(.35,.4,.6)*max(dot(N,Lf),0.)*.14);",
      "float rk=max(dot(R,Lk),0.);",
      "col+=vec3(1.)*(smoothstep(.6,.98,rk)*.12+pow(rk,uSert))*uParlak;",
      "col+=uKenar*(pow(max(dot(R,Lr),0.),5.)*1.6+pow(1.-max(dot(N,V),0.),3.))*uKenarG;",
      "col=mix(col,uIsiRenk,uIsi);",
      "gl_FragColor=vec4(linearToOutputTexel(vec4(col,1.)).rgb,uAlfa);}",
    ].join("\n"),
  });
}

/** Yumuşak ışık lekesi (toplamalı karışım). uI: güç. */
export function isikLekesi(renk) {
  return new ShaderMaterial({
    uniforms: { uCol: { value: new Color(renk) }, uI: { value: 0 } },
    transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending,
    vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: [
      "uniform vec3 uCol;uniform float uI;varying vec2 vUv;",
      "void main(){",
      "float r=length(vUv-.5)*2.;",
      "float a=max(exp(-r*r*5.)-.0067,0.)*uI;",
      "gl_FragColor=vec4(linearToOutputTexel(vec4(uCol,1.)).rgb,a);}",
    ].join("\n"),
  });
}
const LEKE = new PlaneGeometry(2, 2);
/** Işık lekesi nesnesi: .material.uniforms.uI ile güç, .scale ile boy verilir. */
export function leke(renk) {
  const m = new Mesh(LEKE, isikLekesi(renk));
  m.frustumCulled = false;
  m.renderOrder = 5;
  return m;
}

/** Küçük noktalar (tek çizim çağrısı). Konumlarını çağıran yazar (setMatrixAt). */
export function noktalar(adet, renk, opak, toplamali) {
  const mesh = new InstancedMesh(
    new SphereGeometry(1, 8, 6),
    new MeshBasicMaterial({ color: renk, transparent: true, opacity: opak, depthWrite: false, blending: toplamali ? AdditiveBlending : 1 }),
    adet
  );
  mesh.frustumCulled = false;
  return mesh;
}

/* ==========================================================================
   Giriş
   A (sitenin ayarları, sahne.js verir):
     sure        toplam süre (ms)
     zemin       kapak/zemin rengi            isik, isik2  zemindeki ışık renkleri
     kenar       açılan deliğin kenar ışığı   acik         açık renkli tema mı (düğme rengi)
     ad, alt     ortada görünen ad ve alt satır ("" ise yazılmaz)
     yazi        { gir, cik, bulanik? }  adın görünüp kaybolduğu anlar (ms)
     toz         { adet, renk, opak }    zeminde süzülen toz/yıldız (isteğe bağlı)
     kur(K)      sahneyi kurar; { ciz(ms), yerles?(), isin?: [ms…] } döndürür
   K (sahneye verilen takım): sahne, kamera, zemin (zemin gölgelendiricisinin
     değerleri), ekran {w,h,dist,pr,S}, yazi {y}, solma (0–1: tuvalin tümü solar)
   ========================================================================== */
const GEC = { tr: "Geç", en: "Skip", de: "Überspringen", nl: "Overslaan", ru: "Пропустить", bg: "Пропусни", ar: "تخطي", fa: "رد شدن" };
const GEC_AD = { tr: "Açılış animasyonunu geç", en: "Skip the intro animation" };

export function giris(A) {
  const doc = document, root = doc.documentElement;
  const kapak = {
    var: () => root.classList.contains("giris"),
    al() { root.classList.remove("giris"); },
    birak() {
      if (!kapak.var()) return;
      root.classList.replace("giris", "giris-cik");
      setTimeout(() => root.classList.remove("giris-cik"), 600);
    },
  };
  if (!kapak.var()) return; // kapı "oynat" demedi
  const yerel = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.protocol === "file:";
  const tut = yerel && /[?&]giris=tut/.test(location.search); // yalnızca yerel deneme: oynatmadan beklet
  const azalt = window.matchMedia("(prefers-reduced-motion: reduce)");
  const dil = (root.lang || "tr").slice(0, 2).toLowerCase();

  const basla = () => requestAnimationFrame(() => setTimeout(() => {
    try { kur(); } catch (err) { kapak.birak(); if (yerel) console.warn("[giris] kurulamadı:", err); }
  }, 0));
  if (doc.body) basla(); else doc.addEventListener("DOMContentLoaded", basla, { once: true });

  function kur() {
    if (!kapak.var()) return; // kapı beklemekten vazgeçti (3 sn doldu)

    /* ---- stil (tuval, yazı, düğme); kapağın kendisi <head>'deki satır içi stilde ---- */
    const stil = doc.createElement("style");
    stil.textContent = [
      ".giris-tuval{position:fixed;inset:0;width:100%;height:100%;z-index:2147483001;visibility:hidden;opacity:0;transition:opacity .35s linear;cursor:pointer;touch-action:manipulation}",
      ".giris-tuval.acik{visibility:visible;opacity:1}",
      ".giris-tuval.cik{opacity:0;pointer-events:none;transition:opacity .4s ease}",
      ".giris-yazi{position:fixed;left:0;right:0;top:50%;z-index:2147483002;text-align:center;pointer-events:none;color:var(--giris-yazi,#fff);text-shadow:var(--giris-golge,none);direction:ltr}",
      ".giris-ad{margin:0;padding:0 16px;font:var(--giris-ad-font,700 2.6rem/1.1 system-ui,sans-serif);letter-spacing:.01em;opacity:0;text-wrap:balance}",
      ".giris-alt{margin:.7em 0 0;padding:0 16px;font:var(--giris-alt-font,600 .78rem/1.4 system-ui,sans-serif);letter-spacing:.2em;text-transform:uppercase;color:var(--giris-alt,currentColor);opacity:0}",
      ".giris-gec{position:fixed;right:max(20px,env(safe-area-inset-right));bottom:max(20px,env(safe-area-inset-bottom));z-index:2147483003;min-height:44px;padding:0 22px;border-radius:999px;border:1px solid rgba(255,255,255,.26);background:rgba(20,20,24,.55);color:rgba(255,255,255,.86);font:600 .82rem/1 system-ui,-apple-system,sans-serif;letter-spacing:.04em;cursor:pointer;opacity:0;transition:opacity .4s ease,border-color .2s ease}",
      ".giris-gec.acik-tema{border-color:rgba(0,0,0,.2);background:rgba(255,255,255,.6);color:rgba(20,24,22,.82)}",
      ".giris-gec.gorunur{opacity:1}",
      ".giris-gec:hover{border-color:currentColor}",
      ".giris-gec:focus-visible{outline:2px solid currentColor;outline-offset:3px}",
      "@media print{.giris-tuval,.giris-yazi,.giris-gec{display:none!important}}",
    ].join("\n");
    doc.head.appendChild(stil);

    const tuval = doc.createElement("canvas");
    tuval.className = "giris-tuval";
    tuval.setAttribute("aria-hidden", "true");
    doc.body.appendChild(tuval);

    const yaziKutu = doc.createElement("div");
    yaziKutu.className = "giris-yazi";
    yaziKutu.setAttribute("aria-hidden", "true");
    const ad = doc.createElement("p"), alt = doc.createElement("p");
    ad.className = "giris-ad";
    alt.className = "giris-alt";
    ad.textContent = typeof A.ad === "function" ? A.ad(dil) : A.ad || "";
    alt.textContent = typeof A.alt === "function" ? A.alt(dil) : A.alt || "";
    if (/[\u0600-\u06FF]/.test(alt.textContent)) { alt.style.letterSpacing = "0"; alt.style.fontSize = "1.05rem"; } // Arap harfleri bitişik kalsın
    yaziKutu.append(ad, alt);
    doc.body.appendChild(yaziKutu);

    let gecDugme = doc.createElement("button");
    gecDugme.type = "button";
    gecDugme.className = "giris-gec" + (A.acik ? " acik-tema" : "");
    gecDugme.textContent = GEC[dil] || GEC.en;
    gecDugme.setAttribute("aria-label", GEC_AD[dil] || GEC_AD.en);
    doc.body.appendChild(gecDugme);
    setTimeout(() => { if (gecDugme) gecDugme.classList.add("gorunur"); }, 500);

    /* ---- tuval ---- */
    const renderer = new WebGLRenderer({ canvas: tuval, alpha: true, antialias: true });
    renderer.setClearColor(0x000000, 0);
    const sahne = new Scene();
    const FOV = 30;
    const kamera = new PerspectiveCamera(FOV, 1, 4, 20000); // z=0 düzleminde 1 birim = 1 CSS pikseli

    /* ---- zemin: kapak rengi + ışık + açılan delik/yarık. Opak geçişte, önceden çarpılmış alfa ile. ---- */
    const zemin = {
      uMid: { value: new Vector2() }, uOdak: { value: new Vector2() }, uSpan: { value: 1 },
      uR: { value: 0 }, uSoft: { value: 1 }, uYarik: { value: 0 }, uYarikY: { value: 0 }, uAlfa: { value: 1 },
      uHalo: { value: 0 }, uDalgaR: { value: 0 }, uDalgaA: { value: 0 }, uZaman: { value: 0 }, uVig: { value: A.acik ? 0 : 0.4 },
      uRenk: { value: new Color(A.zemin) }, uIsik: { value: new Color(A.isik ?? 0x4364f7) },
      uIsik2: { value: new Color(A.isik2 ?? A.isik ?? 0x7a5cf0) }, uKenar: { value: new Color(A.kenar ?? A.isik ?? 0xffffff) },
    };
    const arka = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
      uniforms: zemin, depthTest: false, depthWrite: false,
      vertexShader: "void main(){gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: [
        "uniform vec2 uMid,uOdak;uniform float uR,uSoft,uSpan,uYarik,uYarikY,uAlfa,uHalo,uDalgaR,uDalgaA,uZaman,uVig;uniform vec3 uRenk,uIsik,uIsik2,uKenar;",
        "void main(){",
        "vec2 f=gl_FragCoord.xy;",
        "float d=distance(f,uMid);",
        "float a=smoothstep(uR-uSoft,uR,d);",
        "float rim=exp(-pow((d-uR)/(uSoft*1.4),2.))*smoothstep(0.,uSoft,uR);",
        "float dy=abs(f.y-uYarikY),ys=max(uSoft*.2,1.5);",
        "a*=smoothstep(uYarik-ys,uYarik,dy);",
        "rim+=exp(-pow((dy-uYarik)/(ys*1.5),2.))*step(.5,uYarik);",
        "a*=uAlfa;",
        "vec2 q=(f-uOdak)/uSpan;",
        "float r=length(q);",
        "float halo=exp(-r*r*1.15);",
        "vec2 b1=q-vec2(.95*sin(uZaman*.23),.45*cos(uZaman*.19)+.15);",
        "vec2 b2=q+vec2(.85*cos(uZaman*.17)+.2,.55*sin(uZaman*.21));",
        "float au1=exp(-dot(b1,b1)*.6),au2=exp(-dot(b2,b2)*.75);",
        "float dalga=exp(-pow((r-uDalgaR)/.038,2.))*uDalgaA;",
        "vec3 c=uRenk*(1.-smoothstep(.9,2.4,r)*uVig*min(uHalo,1.));",
        "c=mix(c,uIsik,clamp(uHalo*(.2*halo+.05*au1),0.,.9));",
        "c=mix(c,uIsik2,clamp(uHalo*.07*au2,0.,.9));",
        "c+=uKenar*(.5*rim+dalga);",
        "c=linearToOutputTexel(vec4(c,1.)).rgb;",
        "c+=(fract(sin(dot(f,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;", // şeritlenmeye karşı ince kumlama
        "gl_FragColor=vec4(c*a,a);}",
      ].join("\n"),
    }));
    arka.frustumCulled = false;
    arka.renderOrder = -10;
    sahne.add(arka);

    /* ---- süzülen toz / yıldız (isteğe bağlı) ---- */
    let toz = null, tozVeri = null;
    if (A.toz) {
      toz = noktalar(A.toz.adet, A.toz.renk, 0, !A.acik);
      toz.renderOrder = -5;
      tozVeri = new Float32Array(A.toz.adet * 6);
      const r = rng(23);
      for (let i = 0; i < tozVeri.length; i++) tozVeri[i] = r();
      sahne.add(toz);
    }

    const K = {
      sahne, kamera, zemin, tuval,
      ekran: { w: 1, h: 1, dist: 1, pr: 1, S: 1 },
      yazi: { y: 0, h: 0 }, solma: 0, tozOpak: A.toz ? A.toz.opak : 0, tozAkis: 0,
    };
    const S = A.kur(K);

    let pr = Math.min(window.devicePixelRatio || 1, 1.5);
    const yerles = () => {
      const w = tuval.clientWidth || window.innerWidth, h = tuval.clientHeight || window.innerHeight;
      renderer.setPixelRatio(pr);
      renderer.setSize(w, h, false);
      const dist = h / 2 / Math.tan((FOV * Math.PI) / 360);
      kamera.aspect = w / h;
      kamera.position.set(0, 0, dist);
      kamera.far = dist * 8;
      kamera.updateProjectionMatrix();
      Object.assign(K.ekran, { w, h, dist, pr, S: Math.min(w, h) / 700 });
      zemin.uMid.value.set((w / 2) * pr, (h / 2) * pr);
      zemin.uOdak.value.set((w / 2) * pr, (h / 2) * pr);
      zemin.uYarikY.value = (h / 2) * pr;
      zemin.uSpan.value = Math.min(w, h) * 0.55 * pr;
      zemin.uSoft.value = 24 * pr;
      K.yazi.h = yaziKutu.offsetHeight;
      if (S.yerles) S.yerles();
      yaziKutu.style.transform = "translateY(" + Math.round(K.yazi.y) + "px)";
    };

    /* ---- girişin `ms` anındaki karesi: zamanın saf işlevi ---- */
    const m4 = new Matrix4();
    const Y = A.yazi || null;
    const ciz = (ms) => {
      const E = K.ekran, sn = ms / 1000;
      zemin.uZaman.value = sn;
      S.ciz(ms);
      if (toz) {
        const n = A.toz.adet, kay = K.tozAkis;
        for (let j = 0; j < n; j++) {
          const b = j * 6, z0 = -80 - tozVeri[b + 2] * E.dist * 2.2, z = z0 + kay + ms * 0.012;
          if (z > E.dist - 8) m4.makeScale(0, 0, 0);
          else {
            const yay = (1.2 * (E.dist - z0)) / E.dist;
            const boy = (0.7 + tozVeri[b + 3] * 1.7) * (0.8 + 0.3 * Math.sin(sn * (0.6 + tozVeri[b + 5] * 1.8) + tozVeri[b + 4] * 6.283));
            m4.makeScale(boy, boy, boy).setPosition((tozVeri[b] - 0.5) * E.w * yay, (tozVeri[b + 1] - 0.5) * E.h * yay + (A.toz.yuksel || 0) * sn * (0.4 + tozVeri[b + 5]), z);
          }
          toz.setMatrixAt(j, m4);
        }
        toz.instanceMatrix.needsUpdate = true;
        toz.material.opacity = K.tozOpak * smooth(0, 900, ms);
      }
      if (Y) {
        const cik = smooth(Y.cik - 330, Y.cik, ms);
        const gir = outCubic(clamp01((ms - Y.gir) / 850));
        const ara = (0.3 * (1 - gir) + 0.01 + 0.1 * cik).toFixed(3) + "em";
        ad.style.opacity = (smooth(Y.gir, Y.gir + 570, ms) * (1 - cik)).toFixed(3);
        ad.style.letterSpacing = ara;
        ad.style.textIndent = ara; // harf aralığı son harften sonra da eklenir; ortada kalsın
        ad.style.transform = "translateY(" + (14 * (1 - gir) - 8 * cik).toFixed(1) + "px)";
        if (Y.bulanik) ad.style.filter = "blur(" + (14 * (1 - smooth(Y.gir + 100, Y.gir + 1100, ms)) + 6 * cik).toFixed(2) + "px)";
        alt.style.opacity = (smooth(Y.gir + 370, Y.gir + 950, ms) * (1 - cik)).toFixed(3);
        alt.style.transform = "translateY(" + (10 * (1 - outCubic(clamp01((ms - Y.gir - 370) / 730))) - 6 * cik).toFixed(1) + "px)";
      }
      tuval.style.opacity = K.solma > 0.001 ? (1 - K.solma).toFixed(3) : "";
      renderer.render(sahne, kamera);
    };

    /* ---- oynatma ---- */
    let ms = 0, son = 0, raf = 0, durum = "bekle", yavas = 0, sayilan = 0;
    const dinleyiciler = [];
    const dinle = (hedef, tur, fn) => { hedef.addEventListener(tur, fn, { passive: true }); dinleyiciler.push([hedef, tur, fn]); };
    const yok = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      for (const [hedef, tur, fn] of dinleyiciler) hedef.removeEventListener(tur, fn);
      kapak.al();
      if (gecDugme) gecDugme.remove();
      gecDugme = null;
      yaziKutu.remove();
      tuval.remove();
      stil.remove();
      sahne.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      renderer.dispose();
      try { renderer.forceContextLoss(); } catch (err) { /* uzantı yoksa tarayıcı kendisi toplar */ }
    };
    const bitir = () => { if (durum === "bitti") return; durum = "bitti"; yok(); };
    const gec = () => { // her an geçilebilir: tuval kısa bir geçişle kaybolur
      if (durum === "bekle") { durum = "cik"; kapak.birak(); if (gecDugme) gecDugme.remove(); gecDugme = null; setTimeout(bitir, 50); return; }
      if (durum !== "oyna") return;
      durum = "cik";
      kapak.al();
      yaziKutu.remove();
      if (gecDugme) gecDugme.remove();
      gecDugme = null;
      tuval.style.opacity = "";
      tuval.classList.add("cik");
      setTimeout(bitir, 420);
    };
    const adim = (now) => {
      raf = requestAnimationFrame(adim);
      try {
        const dt = son ? Math.min(50, now - son) : 16;
        if (yerel && son) (window.__girisDt = window.__girisDt || []).push([Math.round(ms), Math.round(now - son)]);
        son = now;
        ms += dt;
        if (ms >= A.sure) { bitir(); return; }
        ciz(ms);
        if (ms > 450) kapak.al(); // tuval tam görünür oldu; alttaki kapak kalkabilir
        if (pr > 1 && sayilan < 40 && ++sayilan > 8) { // zorlanan cihazda çözünürlüğü bir kez düşür
          yavas += dt;
          if (sayilan === 40 && yavas / 32 > 30) { pr = 1; yerles(); }
        }
      } catch (err) {
        bitir();
        if (yerel) console.warn("[giris] durdu:", err);
      }
    };
    const oyna = () => {
      if (durum !== "bekle") return;
      durum = "oyna";
      yerles();
      ciz(0);
      tuval.classList.add("acik");
      son = 0;
      raf = requestAnimationFrame(adim);
    };

    dinle(window, "resize", () => { if (durum !== "bitti") yerles(); });
    dinle(window, "keydown", (e) => { if (!/^(Shift|Control|Alt|Meta)$/.test(e.key)) gec(); });
    dinle(window, "wheel", gec);
    dinle(window, "touchmove", gec);
    // "click": dokunmatik ekranda parmak kalkınca gelir; daha erken geçilseydi aynı dokunuş alttaki bağlantıya tıklama sayılabilirdi
    dinle(tuval, "click", gec);
    dinle(gecDugme, "click", gec);
    dinle(azalt, "change", () => { if (azalt.matches) gec(); });
    tuval.addEventListener("webglcontextlost", (e) => { e.preventDefault(); bitir(); });

    yerles();
    renderer.compileAsync(sahne, kamera).then(() => {
      if (durum !== "bekle") return;
      if (tut) { // yalnızca yerel deneme: kareler tek tek incelenebilsin
        yerles(); ciz(0); tuval.classList.add("acik"); kapak.al();
        if (gecDugme) gecDugme.remove();
        gecDugme = null;
        window.__giris = { dondur(at) { yerles(); ciz(at); }, sure: A.sure };
        return;
      }
      if (!kapak.var()) { bitir(); return; } // kapı kapağı kaldırdı (3 sn doldu): sayfa zaten görünüyor
      // Isınma: ekran kartı her malzemeyi ilk çizildiğinde hazırlar; bunu tuval görünmeden yaptırırız
      for (const at of S.isin || [A.sure * 0.25, A.sure * 0.5, A.sure * 0.85]) ciz(at);
      oyna();
    }).catch(() => { kapak.birak(); bitir(); });
  }
}
