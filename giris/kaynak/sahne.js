/* ==========================================================================
   Köksal İnce — açılış sahnesi
   Karanlıkta altın saplı bir makas soldan girer ve durmadan sağa kayarken ekranı
   boydan boya keser; kesik altın bir ışık çizgisi olarak kalır, ad belirir,
   sonra ekran o kesikten ikiye ayrılıp siteyi açar.
   Makas kodla çizilir (video, görsel, model dosyası yok).
   ========================================================================== */
import { Group, Mesh, ExtrudeGeometry, TorusGeometry, CylinderGeometry, PlaneGeometry, Shape, ShaderMaterial, Color, AdditiveBlending } from "three";
import { giris, yuzey, leke, clamp01, lerp, outCubic, inCubic, inOutCubic, smooth } from "./cekirdek.js";

const SURE = 4000;
const T_GIR = 150;   // makas soldan girmeye başlar
const T_KES = 480;   // ilk kesim (ağzın kesişimi sol kenardan içeri girdi)
const ADIM = 300;    // kayarken bir aç-kapa
const T_CIK = 1950;  // makas sağdan çıktı
const T_AC = 3150;   // ekran kesikten açılmaya başlar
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
  if (ms < T_GIR) return 0;
  if (ms < T_KES - 100) return 0.5 * inOutCubic((ms - T_GIR) / (T_KES - 100 - T_GIR));
  if (ms < T_KES) return 0.5 * (1 - inCubic((ms - T_KES + 100) / 100));
  const c = ((ms - T_KES) % ADIM) / ADIM; // kayarken aç-kapa
  return c < 0.66 ? 0.34 * Math.sin((c / 0.66) * Math.PI * 0.5) : 0.34 * (1 - inCubic((c - 0.66) / 0.34));
}
const sonKesim = (ms) => (ms < T_KES ? -1 : T_KES + ADIM * Math.floor((ms - T_KES) / ADIM));

giris({
  sure: SURE,
  zemin: 0x11110f, isik: 0x4a3c22, isik2: 0x2c2a22, kenar: 0xc9a66b,
  ad: "Köksal İnce",
  alt: (dil) => ALT[dil] || ALT.en,
  yazi: { gir: 1500, cik: 3130 },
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

    let u = 1;
    return {
      isin: [300, T_KES + 40, 1200, 2400, T_AC + 400],
      yerles() {
        const E = K.ekran;
        u = Math.min(E.w * 0.48, 450) / 420;
        K.yazi.y = -K.yazi.h - Math.max(26, E.h * 0.045);
      },
      ciz(ms) {
        const E = K.ekran, Z = K.zemin, sn = ms / 1000;
        /* makas soldan girer, durmadan sağa kayar ve sağdan çıkar; girerken dönüp düzelir */
        const t = clamp01((ms - T_GIR) / (T_CIK - T_GIR));
        const yol = 0.5 * t + 0.5 * smooth(0, 1, t); // neredeyse sabit hız, uçları yumuşak
        const gel = outCubic(clamp01((ms - T_GIR) / 500));
        const px = lerp(-E.w / 2 - 250 * u, E.w / 2 + 330 * u, yol);
        const th = agiz(ms);
        makas.position.set(px, 0, 0);
        makas.scale.setScalar(u * lerp(0.6, 1, gel));
        makas.rotation.set(lerp(0.9, 0.3, gel) + 0.04 * Math.sin(sn * 0.9), lerp(-1.3, -0.2, gel) * (1 - 0.5 * yol), lerp(0.4, 0, gel));
        a.rotation.z = th;
        b.rotation.z = -th;
        /* malzemeler karanlıktan çıkar */
        const kar = 1 - smooth(40, 400, ms);
        celik.uniforms.uIsi.value = kar;
        altin.uniforms.uIsi.value = kar;
        celik.uniforms.uIsiRenk.value.set(0x11110f);
        altin.uniforms.uIsiRenk.value.set(0x11110f);

        /* kesik çizgisi: sol kenardan başlar, makasın ağzıyla birlikte sağa uzar */
        const sol = -E.w / 2 - 20;
        const sag = lerp(sol, Math.min(px + 60 * u, E.w / 2 + 20), outCubic(clamp01((ms - T_KES) / 160)));
        const ac = clamp01((ms - T_AC) / (SURE - T_AC - 80));
        const cI = ms < T_KES ? 0 : (0.75 + 0.5 * Math.exp(-(ms - T_KES) / 260) + 0.08 * Math.sin(sn * 3.1)) * (1 - smooth(T_AC, T_AC + 200, ms));
        cizgi.material.uniforms.uI.value = cI;
        cizgi.position.set((sol + sag) / 2, 0, 0);
        cizgi.scale.set(Math.max(1, sag - sol), 46, 1);

        /* her kesimde kıvılcım */
        const k = sonKesim(ms);
        const kv = k < 0 || px + 70 * u > E.w / 2 + 30 ? 0 : Math.exp(-(ms - k) / 110); // ağız ekrandan çıkınca kıvılcım yok
        kivilcim.material.uniforms.uI.value = kv * 0.95;
        kivilcim.scale.setScalar(60 + 50 * kv);
        kivilcim.position.set(px + 70 * u, 0, 30);

        /* zemin ışığı ve açılış: ekran kesikten ikiye ayrılır */
        Z.uOdak.value.set((E.w / 2 + px * 0.35) * E.pr, (E.h / 2) * E.pr);
        Z.uHalo.value = 0.8 * smooth(60, 820, ms) + 0.5 * kv;
        Z.uYarikY.value = (E.h / 2) * E.pr;
        Z.uYarik.value = (E.h / 2 + 50) * E.pr * inOutCubic(ac);
        K.tozOpak = 0.4 * (1 - smooth(T_AC, T_AC + 400, ms));
      },
    };
  },
});
