/* ==========================================================================
   Köksal İnce — açılış sahnesi
   Karanlıkta altın saplı bir makas dönerek gelir, ağzını açar ve ekranın
   ortasından bir çizgi keser; kesik altın bir ışık çizgisi olarak kalır, ad
   belirir, sonra ekran o kesikten ikiye ayrılıp siteyi açar.
   Makas kodla çizilir (video, görsel, model dosyası yok).
   ========================================================================== */
import { Group, Mesh, ExtrudeGeometry, TorusGeometry, CylinderGeometry, PlaneGeometry, Shape, ShaderMaterial, Color, AdditiveBlending } from "three";
import { giris, yuzey, leke, clamp01, lerp, outCubic, inCubic, inOutCubic, smooth } from "./cekirdek.js";

const SURE = 6300;
const T_KES = 2080;  // ilk kesim
const T_CIK = 3450;  // makas ekrandan çıktı
const T_AC = 4950;   // ekran kesikten açılmaya başlar
const ALT = { tr: "Çekmeköy · 1995'ten beri", en: "Çekmeköy · Since 1995" };

function profil(noktalar, derinlik) {
  const s = new Shape();
  noktalar.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  const g = new ExtrudeGeometry(s, { depth: derinlik, bevelEnabled: true, bevelThickness: 0.9, bevelSize: 0.9, bevelSegments: 2 });
  g.translate(0, 0, -derinlik / 2);
  return g;
}

/* makasın ağız açısı: zamanın saf işlevi */
function agiz(ms) {
  if (ms < 700) return 0;
  if (ms < 1700) return 0.42 * inOutCubic((ms - 700) / 1000);
  if (ms < 1950) return lerp(0.42, 0.54, outCubic((ms - 1700) / 250));
  if (ms < T_KES) return 0.54 * (1 - inCubic((ms - 1950) / (T_KES - 1950)));
  if (ms < 2170) return 0;
  const c = ((ms - 2170) % 420) / 420; // yürürken aç-kapa
  return c < 0.66 ? 0.34 * Math.sin((c / 0.66) * Math.PI * 0.5) : 0.34 * (1 - inCubic((c - 0.66) / 0.34));
}
const sonKesim = (ms) => (ms < T_KES ? -1 : ms < 2170 + 420 ? T_KES : 2170 + 420 * Math.floor((ms - 2170) / 420));

giris({
  sure: SURE,
  zemin: 0x11110f, isik: 0x4a3c22, isik2: 0x2c2a22, kenar: 0xc9a66b,
  ad: "Köksal İnce",
  alt: (dil) => ALT[dil] || ALT.en,
  yazi: { gir: 2950, cik: 4780 },
  toz: { adet: 60, renk: 0xe2c591, opak: 0.4, yuksel: -9 },
  kur(K) {
    const celik = yuzey({ renk: 0xdfdbd2, parlak: 0.95, sert: 60, golge: 0x34343a, isikli: 0x8e8e96, ana: 0.62, kenar: 0xffe2ad, kenarG: 0.3 });
    const altin = yuzey({ renk: 0xc9a66b, parlak: 0.85, sert: 42, golge: 0x4a3e2c, isikli: 0x8d8068, ana: 0.7, kenar: 0xfff0cf, kenarG: 0.34 });
    const makas = new Group();
    K.sahne.add(makas);
    const agizG = profil([[-10, -11], [60, -12], [238, -1], [238, 1], [150, 7], [40, 10], [-10, 9]], 3);
    const sapG = profil([[4, -9], [-60, -12], [-118, -27], [-125, -17], [-62, 0], [4, 8]], 4.4);
    const halkaG = new TorusGeometry(27, 5.6, 12, 36);
    const yari = (yon) => {
      const g = new Group();
      g.add(new Mesh(agizG, celik), new Mesh(sapG, altin));
      const h = new Mesh(halkaG, altin);
      h.position.set(-147, -39, 0);
      h.scale.set(1.12, 0.9, 1);
      g.add(h);
      g.scale.y = yon;
      g.position.z = yon * 2.7;
      makas.add(g);
      return g;
    };
    const a = yari(1), b = yari(-1);
    const vidaG = new CylinderGeometry(7.5, 7.5, 12, 20);
    vidaG.rotateX(Math.PI / 2);
    makas.add(new Mesh(vidaG, altin));

    /* kesik: ince altın ışık çizgisi */
    const cizgi = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
      uniforms: { uCol: { value: new Color(0xe9c98f) }, uI: { value: 0 } },
      transparent: true, depthTest: false, depthWrite: false, blending: AdditiveBlending,
      vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader: [
        "uniform vec3 uCol;uniform float uI;varying vec2 vUv;",
        "void main(){",
        "float v=(vUv.y-.5)*2.;",
        "float a=(exp(-v*v*1400.)+exp(-v*v*22.)*.16)*uI;",
        "a*=smoothstep(0.,.02,vUv.x)*smoothstep(1.,.98,vUv.x);",
        "gl_FragColor=vec4(linearToOutputTexel(vec4(uCol,1.)).rgb,a);}",
      ].join("\n"),
    }));
    cizgi.frustumCulled = false;
    cizgi.renderOrder = 4;
    K.sahne.add(cizgi);
    const kivilcim = leke(0xffe9bf);
    K.sahne.add(kivilcim);

    let u = 1, x0 = 0;
    return {
      isin: [1200, T_KES + 40, 3000, T_AC + 500],
      yerles() {
        const E = K.ekran;
        u = Math.min(E.w * 0.6, 560) / 420;
        x0 = -E.w * 0.05;
        K.yazi.y = -K.yazi.h - Math.max(26, E.h * 0.045);
      },
      ciz(ms) {
        const E = K.ekran, Z = K.zemin, sn = ms / 1000;
        /* makasın gelişi, duruşu ve yürüyüşü */
        const gel = outCubic(clamp01(ms / 1700));
        const yuru = inOutCubic(clamp01((ms - T_KES - 60) / (T_CIK - T_KES - 60)));
        const px = x0 + (E.w / 2 + 330 * u - x0) * yuru;
        const th = agiz(ms);
        makas.position.set(px, Math.sin(sn * 1.3) * 5 * (1 - yuru) * gel, 0);
        makas.scale.setScalar(u * lerp(0.46, 1, gel));
        makas.rotation.set(lerp(1.05, 0.3, gel) + 0.04 * Math.sin(sn * 0.9), lerp(-2.5, -0.22, gel) * (1 - 0.7 * yuru), lerp(0.55, 0, gel));
        a.rotation.z = th;
        b.rotation.z = -th;
        /* malzemeler karanlıktan çıkar */
        const kar = 1 - smooth(60, 1000, ms);
        celik.uniforms.uIsi.value = kar;
        altin.uniforms.uIsi.value = kar;
        celik.uniforms.uIsiRenk.value.set(0x11110f);
        altin.uniforms.uIsiRenk.value.set(0x11110f);

        /* kesik çizgisi: sola hızla uzar, sağa makasla birlikte ilerler */
        const sol = lerp(x0, -E.w / 2 - 20, outCubic(clamp01((ms - T_KES) / 520)));
        const sag = Math.min(px + 60 * u, E.w / 2 + 20);
        const ac = clamp01((ms - T_AC) / (SURE - T_AC - 120));
        const cI = ms < T_KES ? 0 : (0.75 + 0.5 * Math.exp(-(ms - T_KES) / 260) + 0.08 * Math.sin(sn * 3.1)) * (1 - smooth(T_AC, T_AC + 260, ms));
        cizgi.material.uniforms.uI.value = cI;
        cizgi.position.set((sol + sag) / 2, 0, 0);
        cizgi.scale.set(Math.max(1, sag - sol), 46, 1);

        /* her kesimde kıvılcım */
        const k = sonKesim(ms);
        const kv = k < 0 || ms > T_CIK ? 0 : Math.exp(-(ms - k) / 110);
        kivilcim.material.uniforms.uI.value = kv * 0.95;
        kivilcim.scale.setScalar(60 + 50 * kv);
        kivilcim.position.set(px + 70 * u, 0, 30);

        /* zemin ışığı ve açılış: ekran kesikten ikiye ayrılır */
        Z.uOdak.value.set((E.w / 2 + px * 0.35) * E.pr, (E.h / 2) * E.pr);
        Z.uHalo.value = 0.8 * smooth(100, 1300, ms) + 0.5 * kv;
        Z.uYarikY.value = (E.h / 2) * E.pr;
        Z.uYarik.value = (E.h / 2 + 50) * E.pr * inOutCubic(ac);
        K.tozOpak = 0.4 * (1 - smooth(T_AC, T_AC + 600, ms));
      },
    };
  },
});
