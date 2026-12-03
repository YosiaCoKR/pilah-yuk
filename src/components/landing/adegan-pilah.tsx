"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import {
  BoxGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DodecahedronGeometry,
  DoubleSide,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
  type BufferGeometry,
} from "three";
import type { WasteKey } from "@/lib/types";

/*
  Empat tong pilah dan tumpukan sampah campur yang memilah dirinya sendiri
  mengikuti scroll. Progres (0..1) dibaca dari ref milik PilahGulir, jadi
  scroll tidak pernah memicu render ulang React.
*/

const URUT: WasteKey[] = ["organik", "plastik", "kertas", "campuran"];
const JARAK_TONG = 1.45;
const posisiTong = (i: number) => (i - 1.5) * JARAK_TONG;

/** Jendela progres per jenis: kapan sampahnya mulai terbang ke tongnya. */
export const MULAI_JENIS = [0.16, 0.33, 0.5, 0.67];
const LAMA_TERBANG = 0.14;
const JEDA_BENDA = 0.035;
/** Tutup tong menutup di ujung — "terpilah". */
export const TUTUP_MULAI = 0.84;
/** Tutup terbuka: miring jauh ke belakang, tidak berdiri menghalangi isi. */
const TUTUP_BUKA = -2.4;

type Benda = {
  mesh: Mesh;
  jenis: number;
  urutan: number;
  awal: Vector3;
  tujuan: Vector3;
  putar: Vector3;
};

const ease = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const jepit = (t: number) => Math.min(1, Math.max(0, t));

/** Acak tapi selalu sama tiap muat, supaya tumpukannya tidak "berkedip". */
function acak(seed: number) {
  const x = Math.sin(seed * 999.13) * 43758.5453;
  return x - Math.floor(x);
}

function warnaTema(): string[] {
  const gaya = getComputedStyle(document.documentElement);
  return URUT.map((k) => gaya.getPropertyValue(`--color-${k}`).trim());
}

/** Bayangan lunak di bawah tong — tekstur gradien, bukan shadow map. */
function teksturBayangan() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  if (g) {
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
    r.addColorStop(0, "rgba(14,42,43,0.32)");
    r.addColorStop(1, "rgba(14,42,43,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  }
  return new CanvasTexture(c);
}

type Tong = { badan: MeshStandardMaterial; tutup: Group; grup: Group };

function buatTong(i: number, warna: string, bayangan: CanvasTexture): Tong {
  const grup = new Group();
  grup.position.x = posisiTong(i);

  const badan = new MeshStandardMaterial({
    color: new Color(warna),
    roughness: 0.55,
    side: DoubleSide,
  });
  /* Silinder bersisi empat yang diputar 45° = tong kotak yang mengecil ke
     bawah, terbuka di atas. */
  const tabung = new Mesh(
    new CylinderGeometry(0.64, 0.5, 1.25, 4, 1, true).rotateY(Math.PI / 4),
    badan,
  );
  tabung.position.y = 0.625;
  const alas = new Mesh(new BoxGeometry(0.7, 0.04, 0.7), badan);
  alas.position.y = 0.02;

  /* Engsel di sisi belakang: grup diputar, papan tutup digeser ke depan. */
  const tutup = new Group();
  tutup.position.set(0, 1.25, -0.46);
  const papan = new Mesh(
    new BoxGeometry(0.98, 0.07, 0.94),
    new MeshStandardMaterial({ color: new Color(warna).multiplyScalar(0.82) }),
  );
  papan.position.z = 0.47;
  tutup.add(papan);

  const alasBayangan = new Mesh(
    new PlaneGeometry(1.9, 1.9),
    new MeshBasicMaterial({
      map: bayangan,
      transparent: true,
      depthWrite: false,
    }),
  );
  alasBayangan.rotation.x = -Math.PI / 2;
  alasBayangan.position.y = 0.001;

  grup.add(tabung, alas, tutup, alasBayangan);
  return { badan, tutup, grup };
}

/** Tiga benda per jenis, bentuk sederhana yang langsung terbaca. */
function bentukBenda(): [BufferGeometry, string, number?][][] {
  return [
    [
      [new SphereGeometry(0.16, 20, 14), "#c8553d"],
      [new SphereGeometry(0.2, 16, 10).scale(1.2, 0.18, 0.6), "#5d8a3a"],
      [new TorusGeometry(0.17, 0.05, 8, 18, Math.PI), "#e2b93b"],
    ],
    [
      [new CapsuleGeometry(0.1, 0.34, 6, 14), "#bfe0f0", 0.78],
      [new CylinderGeometry(0.13, 0.09, 0.26, 18), "#f4f4f0"],
      [new IcosahedronGeometry(0.17, 0).scale(1, 0.7, 1), "#e9edf2"],
    ],
    [
      [new BoxGeometry(0.42, 0.012, 0.3), "#f6f1e4"],
      [new BoxGeometry(0.3, 0.22, 0.25), "#b08455"],
      [new CylinderGeometry(0.06, 0.06, 0.4, 14), "#d9d6cc"],
    ],
    [
      [new DodecahedronGeometry(0.15, 0), "#8a8478"],
      [new CylinderGeometry(0.08, 0.08, 0.22, 18), "#a9b0b6"],
      [new BoxGeometry(0.22, 0.12, 0.15), "#d8c56a"],
    ],
  ];
}

function buatBenda(): Benda[] {
  const semua: Benda[] = [];
  bentukBenda().forEach((daftar, jenis) =>
    daftar.forEach(([geo, warna, tembus], urutan) => {
      const n = semua.length;
      const mesh = new Mesh(
        geo,
        new MeshStandardMaterial({
          color: warna,
          roughness: 0.6,
          transparent: tembus !== undefined,
          opacity: tembus ?? 1,
        }),
      );
      /* Tumpukan campur di atas tong: urutan jenis sengaja diacak. */
      const awal = new Vector3(
        (acak(n + 1) - 0.5) * 3.9,
        3.35 + (acak(n + 7) - 0.5) * 1.4,
        (acak(n + 13) - 0.5) * 1.0,
      );
      const tujuan = new Vector3(
        /* Menyembul di bibir tong — terlihat sudah masuk, belum hilang. */
        posisiTong(jenis) + (urutan - 1) * 0.2,
        1.12 + urutan * 0.14,
        (acak(n + 21) - 0.5) * 0.25,
      );
      const putar = new Vector3(
        acak(n + 3),
        acak(n + 5),
        acak(n + 9),
      ).multiplyScalar(Math.PI * 2);
      mesh.position.copy(awal);
      mesh.rotation.setFromVector3(putar);
      semua.push({ mesh, jenis, urutan, awal, tujuan, putar });
    }),
  );
  return semua;
}

/**
 * Posisi satu benda pada progres p dan waktu t (detik, untuk melayang).
 * `tenggelam` (0..1) = seberapa jauh tutup tongnya sudah menutup.
 */
function gerakBenda(b: Benda, p: number, t: number, tenggelam: number) {
  const k = ease(
    jepit((p - MULAI_JENIS[b.jenis] - b.urutan * JEDA_BENDA) / LAMA_TERBANG),
  );
  const layang = (1 - k) * Math.sin(t * 1.1 + b.awal.x * 2) * 0.06;
  b.mesh.position.lerpVectors(b.awal, b.tujuan, k);
  /* Lengkung, bukan garis lurus: benda dilempar, bukan digeser. */
  b.mesh.position.y += Math.sin(Math.PI * k) * 0.9 + layang - tenggelam * 0.85;
  b.mesh.rotation.set(
    b.putar.x + t * 0.25 * (1 - k) + k * 2.4,
    b.putar.y + t * 0.2 * (1 - k),
    b.putar.z + k * 1.3,
  );
  return k;
}

/** Jarak kamera supaya empat tong selalu muat, di layar lebar maupun HP. */
const jarakKamera = (aspek: number) => Math.max(7.8, 9.9 / aspek);

type Dunia = {
  render: (p: number, t: number) => void;
  ukur: (w: number, h: number) => void;
  arah: (x: number, y: number) => void;
  warnai: (warna: string[]) => void;
  buang: () => void;
};

function bangunDunia(kanvas: HTMLCanvasElement): Dunia {
  const renderer = new WebGLRenderer({
    canvas: kanvas,
    alpha: true,
    antialias: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new Scene();
  const kamera = new PerspectiveCamera(35, 1, 0.1, 60);
  scene.add(new HemisphereLight("#ffffff", "#dfe6dc", 1.6));
  const matahari = new DirectionalLight("#ffffff", 1.9);
  matahari.position.set(3, 6, 5);
  scene.add(matahari);

  const panggung = new Group();
  scene.add(panggung);
  const bayangan = teksturBayangan();
  const tong = warnaTema().map((w, i) => buatTong(i, w, bayangan));
  tong.forEach((x) => panggung.add(x.grup));
  const benda = buatBenda();
  benda.forEach((b) => panggung.add(b.mesh));

  const tuju = { x: 0, y: 0 };

  return {
    render(p, t) {
      const tutup = tong.map((_, i) =>
        ease(jepit((p - TUTUP_MULAI - i * 0.015) / 0.06)),
      );
      const kJenis = [0, 0, 0, 0];
      for (const b of benda)
        kJenis[b.jenis] += gerakBenda(b, p, t, tutup[b.jenis]) / 3;
      tong.forEach((x, i) => {
        /* Tong sedikit "menerima" saat benda terakhirnya mendarat. */
        x.grup.scale.y =
          1 - 0.05 * Math.sin(Math.PI * jepit((kJenis[i] - 0.8) / 0.2));
        x.tutup.rotation.x = MathUtils.lerp(TUTUP_BUKA, 0, tutup[i]);
      });
      panggung.rotation.y += (tuju.x * 0.18 - panggung.rotation.y) * 0.06;
      panggung.rotation.x += (tuju.y * 0.05 - panggung.rotation.x) * 0.06;
      renderer.render(scene, kamera);
    },
    ukur(w, h) {
      renderer.setSize(w, h, false);
      kamera.aspect = w / h;
      /* Agak dari atas: isi tong terlihat, bukan hanya dindingnya. */
      kamera.position.set(0, 4.6, jarakKamera(kamera.aspect));
      kamera.lookAt(0, 1.75, 0);
      kamera.updateProjectionMatrix();
    },
    arah(x, y) {
      tuju.x = x;
      tuju.y = y;
    },
    warnai(warna) {
      tong.forEach((x, i) => {
        x.badan.color.set(warna[i]);
        const papan = x.tutup.children[0] as Mesh<
          BufferGeometry,
          MeshStandardMaterial
        >;
        papan.material.color.set(warna[i]).multiplyScalar(0.82);
      });
    },
    buang() {
      scene.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          (o.material as MeshStandardMaterial).dispose();
        }
      });
      bayangan.dispose();
      renderer.dispose();
    },
  };
}

/** Pemutar: hidup hanya saat terlihat; diam total bila gerak dikurangi. */
function jalankan(
  dunia: Dunia,
  wadah: HTMLElement,
  progres: RefObject<number>,
  diam: boolean,
) {
  let tampil = 0;
  let id = 0;
  let terlihat = false;
  const mulai = performance.now();

  const putar = () => {
    /* Diperhalus: roda mouse melompat, gambarnya tidak. */
    tampil += ((progres.current ?? 0) - tampil) * 0.12;
    dunia.render(tampil, (performance.now() - mulai) / 1000);
    if (terlihat) id = requestAnimationFrame(putar);
  };

  const ukur = () => {
    dunia.ukur(wadah.clientWidth, wadah.clientHeight);
    dunia.render(diam ? 1 : tampil, 0);
  };
  const ro = new ResizeObserver(ukur);
  ro.observe(wadah);
  ukur();

  const io = new IntersectionObserver(([e]) => {
    terlihat = e.isIntersecting && !diam;
    cancelAnimationFrame(id);
    if (terlihat) id = requestAnimationFrame(putar);
  });
  io.observe(wadah);

  /* Tilt mengikuti kursor hanya untuk mouse — di HP jari sedang scroll. */
  const halus = matchMedia("(pointer: fine)").matches && !diam;
  const geser = (e: PointerEvent) =>
    dunia.arah(
      (e.clientX / innerWidth) * 2 - 1,
      (e.clientY / innerHeight) * 2 - 1,
    );
  if (halus) addEventListener("pointermove", geser, { passive: true });

  const gelap = matchMedia("(prefers-color-scheme: dark)");
  const ganti = () => {
    dunia.warnai(warnaTema());
    dunia.render(diam ? 1 : tampil, 0);
  };
  gelap.addEventListener("change", ganti);

  return () => {
    cancelAnimationFrame(id);
    ro.disconnect();
    io.disconnect();
    removeEventListener("pointermove", geser);
    gelap.removeEventListener("change", ganti);
  };
}

/** Perangkat lama atau driver yang diblokir tidak punya WebGL sama sekali. */
function adaWebgl() {
  const c = document.createElement("canvas");
  return Boolean(c.getContext("webgl2") ?? c.getContext("webgl"));
}

export function AdeganPilah({ progres }: { progres: RefObject<number> }) {
  const wadah = useRef<HTMLDivElement>(null);
  const kanvas = useRef<HTMLCanvasElement>(null);
  /* Aman dibaca saat render: komponen ini dimuat dengan ssr: false. */
  const [gagal] = useState(() => !adaWebgl());

  useEffect(() => {
    const w = wadah.current;
    const c = kanvas.current;
    if (!w || !c) return;
    let dunia: Dunia;
    try {
      dunia = bangunDunia(c);
    } catch {
      /* WebGL ada tapi konteksnya gagal dibuat: kanvas dibiarkan kosong,
         teks di sebelahnya tetap utuh. */
      return;
    }
    const diam = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const henti = jalankan(dunia, w, progres, diam);
    return () => {
      henti();
      dunia.buang();
    };
  }, [progres]);

  return (
    <div ref={wadah} aria-hidden className="relative size-full">
      {gagal ? (
        <div className="absolute inset-x-[8%] bottom-[12%] grid grid-cols-4 gap-3">
          {URUT.map((k) => (
            <span
              key={k}
              className="block aspect-[4/5] rounded-kartu"
              style={{ background: `var(--color-${k})` }}
            />
          ))}
        </div>
      ) : (
        <canvas ref={kanvas} className="block size-full" />
      )}
    </div>
  );
}
