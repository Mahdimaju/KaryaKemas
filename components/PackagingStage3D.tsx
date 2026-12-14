"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import * as THREE from "three";

interface SpecimenInfo {
  id: "cup" | "bowl" | "box";
  code: string;
  name: string;
  featureLabel: string;
  detail: string;
  href: string;
}

const SPECIMENS: SpecimenInfo[] = [
  {
    id: "cup",
    code: "SPEC-01",
    name: "Gelas Plastik 16oz Custom Logo",
    featureLabel: "Kunci Desain Final",
    detail: "Tautan persetujuan digital dengan stempel waktu & klausul biaya cetak ulang 100%.",
    href: "/design",
  },
  {
    id: "bowl",
    code: "SPEC-02",
    name: "Paper Bowl Kraft 650ml",
    featureLabel: "Penjadwalan Batch",
    detail: "Kelompokkan ukuran & warna tinta seragam, batas ganti setelan maksimal 2x per shift.",
    href: "/production",
  },
  {
    id: "box",
    code: "SPEC-03",
    name: "Kotak Makanan Kraft (Lunch Box)",
    featureLabel: "Likuidasi Stok & Jalur Ganda",
    detail: "Pisahkan antrean tunai Marketplace (cut-off 15.00) dari B2B dan cairkan stok lambat laku.",
    href: "/warehouse",
  },
];

function createCupLogoTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, 512, 256);
    ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
    ctx.fillRect(0, 0, 512, 256);

    ctx.fillStyle = "#C85A17";
    ctx.fillRect(0, 74, 512, 102);

    ctx.strokeStyle = "#181A1B";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 74);
    ctx.lineTo(512, 74);
    ctx.moveTo(0, 176);
    ctx.lineTo(512, 176);
    ctx.stroke();

    ctx.fillStyle = "#F7F5F0";
    ctx.font = "800 32px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("KARYAKEMAS", 256, 122);

    ctx.font = "600 15px monospace";
    ctx.fillText("16OZ CUSTOM PRINT / LOCKED PROOF", 256, 152);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createKraftTexture(label: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#C49A6C";
    ctx.fillRect(0, 0, 512, 256);

    // Subtle procedural paper fiber specks for authentic kraft look
    for (let i = 0; i < 600; i += 1) {
      const x = (i * 73) % 512;
      const y = (i * 137) % 256;
      ctx.fillStyle = i % 2 === 0 ? "rgba(92, 61, 34, 0.14)" : "rgba(255, 245, 230, 0.12)";
      ctx.fillRect(x, y, 2, 1);
    }

    ctx.fillStyle = "#181A1B";
    ctx.fillRect(28, 108, 456, 4);
    ctx.font = "700 22px monospace";
    ctx.textAlign = "center";
    ctx.fillText(label, 256, 146);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function PackagingFallbackSvg({
  activeSpecimen,
  onSelect,
}: {
  activeSpecimen: SpecimenInfo["id"];
  onSelect: (id: SpecimenInfo["id"]) => void;
}) {
  return (
    <div className="w-full h-full flex flex-col items-center justify-center p-6">
      <svg
        viewBox="0 0 460 300"
        width={460}
        height={300}
        role="img"
        aria-label="Ilustrasi teknis kemasan KaryaKemas: Gelas 16oz, Paper Bowl 650ml, dan Lunch Box Kraft"
        className="w-full max-w-md h-auto"
      >
        {/* Paper Bowl 650ml (top-left) */}
        <g
          onClick={() => onSelect("bowl")}
          className="cursor-pointer"
          opacity={activeSpecimen === "bowl" ? 1 : 0.78}
        >
          <ellipse cx="105" cy="90" rx="54" ry="16" fill="#D4AE84" stroke="#181A1B" strokeWidth="2.5" />
          <path d="M51 90 L64 150 Q105 166 146 150 L159 90" fill="#C49A6C" stroke="#181A1B" strokeWidth="2.5" />
          <text x="105" y="130" textAnchor="middle" fontSize="11" fontWeight="700" fill="#181A1B">
            BOWL 650ML
          </text>
        </g>

        {/* Gelas Plastik 16oz (center) */}
        <g
          onClick={() => onSelect("cup")}
          className="cursor-pointer"
          opacity={activeSpecimen === "cup" ? 1 : 0.85}
        >
          <path d="M188 76 L202 228 Q232 238 262 228 L276 76 Z" fill="#FFFFFF" fillOpacity="0.88" stroke="#181A1B" strokeWidth="2.5" />
          <ellipse cx="232" cy="76" rx="44" ry="12" fill="#EFECE4" stroke="#181A1B" strokeWidth="2.5" />
          <path d="M194 128 L270 128 L266 176 L198 176 Z" fill="#C85A17" stroke="#181A1B" strokeWidth="2" />
          <text x="232" y="156" textAnchor="middle" fontSize="10" fontWeight="800" fill="#FFFFFF">
            KARYAKEMAS
          </text>
        </g>

        {/* Lunch Box Kraft (bottom-right) */}
        <g
          onClick={() => onSelect("box")}
          className="cursor-pointer"
          opacity={activeSpecimen === "box" ? 1 : 0.78}
        >
          <polygon points="300,170 365,148 425,172 360,196" fill="#D6B187" stroke="#181A1B" strokeWidth="2.5" />
          <polygon points="300,170 360,196 354,244 306,220" fill="#BA8E5F" stroke="#181A1B" strokeWidth="2.5" />
          <polygon points="360,196 425,172 418,220 354,244" fill="#A97D4F" stroke="#181A1B" strokeWidth="2.5" />
          <text x="362" y="177" textAnchor="middle" fontSize="10" fontWeight="700" fill="#181A1B">
            KRAFT BOX
          </text>
        </g>
      </svg>
      <p className="text-xs text-muted mt-2">
        Mode diagram vektor statis aktif (perangkat tanpa akselerasi WebGL).
      </p>
    </div>
  );
}

export default function PackagingStage3D() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [activeId, setActiveId] = useState<SpecimenInfo["id"]>("cup");
  const [isPaused, setIsPaused] = useState(() =>
    typeof window !== "undefined"
      ? window.matchMedia("(prefers-reduced-motion: reduce)").matches
      : false,
  );
  const [webglFailed, setWebglFailed] = useState(false);

  const isPausedRef = useRef(isPaused);
  const manualYawRef = useRef(0);
  const activeIdRef = useRef<SpecimenInfo["id"]>("cup");

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  useEffect(() => {
    activeIdRef.current = activeId;
  }, [activeId]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotionChange = (e: MediaQueryListEvent) => {
      setIsPaused(e.matches);
      isPausedRef.current = e.matches;
    };
    media.addEventListener("change", onMotionChange);

    const host = containerRef.current;
    if (!host) {
      media.removeEventListener("change", onMotionChange);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      media.removeEventListener("change", onMotionChange);
      queueMicrotask(() => setWebglFailed(true));
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(host.clientWidth, host.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      36,
      Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight),
      0.1,
      50,
    );
    camera.position.set(0, 0.35, 7.6);

    const ambientLight = new THREE.AmbientLight(0xfffaf0, 1.35);
    scene.add(ambientLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e2, 1.8);
    keyLight.position.set(4, 6, 5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdfe8e3, 0.7);
    rimLight.position.set(-5, -2, -3);
    scene.add(rimLight);

    // Dynamic terracotta cursor point light per docs/design.md Section 3
    const cursorLight = new THREE.PointLight(0xc85a17, 6, 12);
    cursorLight.position.set(0, 0.5, 3.6);
    scene.add(cursorLight);

    const stageGroup = new THREE.Group();
    scene.add(stageGroup);

    const cupTexture = createCupLogoTexture();
    const bowlTexture = createKraftTexture("PAPER BOWL 650ML");
    const boxTexture = createKraftTexture("KRAFT LUNCH BOX");

    // 1. Gelas Plastik 16oz Custom Logo (center)
    const cupGroup = new THREE.Group();
    cupGroup.userData = { specimenId: "cup" };
    const cupBodyGeo = new THREE.CylinderGeometry(0.84, 0.58, 2.25, 36, 1, false);
    const cupBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: cupTexture,
      roughness: 0.18,
      metalness: 0.04,
      transparent: true,
      opacity: 0.94,
      clearcoat: 0.85,
      clearcoatRoughness: 0.12,
    });
    const cupBody = new THREE.Mesh(cupBodyGeo, cupBodyMat);
    cupBody.userData = { specimenId: "cup" };
    cupGroup.add(cupBody);

    const cupRimGeo = new THREE.TorusGeometry(0.85, 0.045, 14, 36);
    const cupRimMat = new THREE.MeshStandardMaterial({ color: 0xeae5dc, roughness: 0.3 });
    const cupRim = new THREE.Mesh(cupRimGeo, cupRimMat);
    cupRim.rotation.x = Math.PI / 2;
    cupRim.position.y = 1.12;
    cupRim.userData = { specimenId: "cup" };
    cupGroup.add(cupRim);

    const cupSleeveRingGeo = new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.86, 0.6, 2.25, 16));
    const inkLineMat = new THREE.LineBasicMaterial({ color: 0x181a1b, transparent: true, opacity: 0.25 });
    cupGroup.add(new THREE.LineSegments(cupSleeveRingGeo, inkLineMat));
    cupGroup.position.set(0, -0.05, 0.35);
    stageGroup.add(cupGroup);

    // 2. Paper Bowl Kraft 650ml (top-left)
    const bowlGroup = new THREE.Group();
    bowlGroup.userData = { specimenId: "bowl" };
    const bowlGeo = new THREE.CylinderGeometry(0.95, 0.68, 1.05, 32);
    const bowlMat = new THREE.MeshStandardMaterial({
      map: bowlTexture,
      roughness: 0.88,
      metalness: 0.02,
    });
    const bowlMesh = new THREE.Mesh(bowlGeo, bowlMat);
    bowlMesh.userData = { specimenId: "bowl" };
    bowlGroup.add(bowlMesh);

    const bowlLipGeo = new THREE.TorusGeometry(0.95, 0.055, 12, 32);
    const bowlLipMat = new THREE.MeshStandardMaterial({ color: 0xd9b991, roughness: 0.85 });
    const bowlLip = new THREE.Mesh(bowlLipGeo, bowlLipMat);
    bowlLip.rotation.x = Math.PI / 2;
    bowlLip.position.y = 0.52;
    bowlLip.userData = { specimenId: "bowl" };
    bowlGroup.add(bowlLip);

    bowlGroup.position.set(-2.05, 0.95, -0.45);
    bowlGroup.rotation.set(0.32, 0.4, -0.15);
    stageGroup.add(bowlGroup);

    // 3. Kotak Makanan Kraft / Lunch Box (bottom-right) with crisp fold lines
    const boxGroup = new THREE.Group();
    boxGroup.userData = { specimenId: "box" };
    const boxGeo = new THREE.BoxGeometry(1.65, 0.82, 1.25);
    const boxMat = new THREE.MeshStandardMaterial({
      map: boxTexture,
      roughness: 0.9,
      metalness: 0.02,
    });
    const boxMesh = new THREE.Mesh(boxGeo, boxMat);
    boxMesh.userData = { specimenId: "box" };
    boxGroup.add(boxMesh);

    const lidGeo = new THREE.BoxGeometry(1.72, 0.14, 1.32);
    const lidMat = new THREE.MeshStandardMaterial({ color: 0xd0a87b, roughness: 0.86 });
    const lidMesh = new THREE.Mesh(lidGeo, lidMat);
    lidMesh.position.y = 0.45;
    lidMesh.userData = { specimenId: "box" };
    boxGroup.add(lidMesh);

    const boxEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(boxGeo),
      new THREE.LineBasicMaterial({ color: 0x181a1b }),
    );
    boxGroup.add(boxEdges);

    const lidEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(lidGeo),
      new THREE.LineBasicMaterial({ color: 0x181a1b }),
    );
    lidEdges.position.y = 0.45;
    boxGroup.add(lidEdges);

    boxGroup.position.set(2.05, -0.82, -0.25);
    boxGroup.rotation.set(0.25, -0.52, 0.1);
    stageGroup.add(boxGroup);

    const specimenMap: Record<SpecimenInfo["id"], THREE.Group> = {
      cup: cupGroup,
      bowl: bowlGroup,
      box: boxGroup,
    };

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2(0, 0);
    let targetMouseX = 0;
    let targetMouseY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartYaw = 0;
    let hoveredId: SpecimenInfo["id"] | null = null;

    function updatePointer(clientX: number, clientY: number) {
      const rect = renderer.domElement.getBoundingClientRect();
      const nx = ((clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((clientY - rect.top) / rect.height) * 2 - 1);
      targetMouseX = Math.max(-1, Math.min(1, nx));
      targetMouseY = Math.max(-1, Math.min(1, ny));
      pointerNdc.set(targetMouseX, targetMouseY);

      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(stageGroup.children, true);
      const hitSpec = hits.find((h) => h.object.userData?.specimenId)?.object.userData
        .specimenId as SpecimenInfo["id"] | undefined;
      hoveredId = hitSpec ?? null;
      if (hitSpec) {
        setActiveId(hitSpec);
      }
      renderer.domElement.style.cursor = isDragging
        ? "grabbing"
        : hitSpec
          ? "pointer"
          : "grab";
    }

    function onPointerDown(e: PointerEvent) {
      isDragging = true;
      dragStartX = e.clientX;
      dragStartYaw = manualYawRef.current;
      renderer.domElement.setPointerCapture(e.pointerId);
      renderer.domElement.style.cursor = "grabbing";
    }

    function onPointerMove(e: PointerEvent) {
      if (isDragging) {
        const dx = e.clientX - dragStartX;
        manualYawRef.current = dragStartYaw + dx * 0.008;
      }
      updatePointer(e.clientX, e.clientY);
    }

    function onPointerUp(e: PointerEvent) {
      isDragging = false;
      if (renderer.domElement.hasPointerCapture(e.pointerId)) {
        renderer.domElement.releasePointerCapture(e.pointerId);
      }
      renderer.domElement.style.cursor = hoveredId ? "pointer" : "grab";
    }

    const dom = renderer.domElement;
    dom.style.cursor = "grab";
    dom.style.touchAction = "pan-y";
    dom.addEventListener("pointerdown", onPointerDown);
    dom.addEventListener("pointermove", onPointerMove);
    dom.addEventListener("pointerup", onPointerUp);
    dom.addEventListener("pointercancel", onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      if (!host) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(host);

    let rafId = 0;
    let elapsed = 0;
    let lastTime = performance.now();

    function tick(now: number) {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (!isPausedRef.current) {
        elapsed += dt;
      }

      smoothMouseX += (targetMouseX - smoothMouseX) * 0.08;
      smoothMouseY += (targetMouseY - smoothMouseY) * 0.08;

      cursorLight.position.x = smoothMouseX * 3.8;
      cursorLight.position.y = smoothMouseY * 2.4;

      stageGroup.rotation.y = manualYawRef.current + smoothMouseX * 0.28;
      stageGroup.rotation.x = -smoothMouseY * 0.14;

      if (!isPausedRef.current) {
        cupGroup.rotation.y = elapsed * 0.35;
        bowlGroup.rotation.y = 0.4 + elapsed * 0.28;
        boxGroup.rotation.y = -0.52 - elapsed * 0.22;
      }

      // Hover / active specimen micro-highlight (scale 1.05x)
      for (const id of ["cup", "bowl", "box"] as const) {
        const targetScale = activeIdRef.current === id ? 1.05 : 0.98;
        const g = specimenMap[id];
        const nextScale = g.scale.x + (targetScale - g.scale.x) * 0.12;
        g.scale.setScalar(nextScale);
      }

      renderer.render(scene, camera);
    }

    rafId = requestAnimationFrame(tick);

    return () => {
      media.removeEventListener("change", onMotionChange);
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      dom.removeEventListener("pointerdown", onPointerDown);
      dom.removeEventListener("pointermove", onPointerMove);
      dom.removeEventListener("pointerup", onPointerUp);
      dom.removeEventListener("pointercancel", onPointerUp);
      cupTexture.dispose();
      bowlTexture.dispose();
      boxTexture.dispose();
      cupBodyGeo.dispose();
      cupBodyMat.dispose();
      cupRimGeo.dispose();
      cupRimMat.dispose();
      cupSleeveRingGeo.dispose();
      inkLineMat.dispose();
      bowlGeo.dispose();
      bowlMat.dispose();
      bowlLipGeo.dispose();
      bowlLipMat.dispose();
      boxGeo.dispose();
      boxMat.dispose();
      lidGeo.dispose();
      lidMat.dispose();
      renderer.dispose();
      if (dom.parentNode === host) {
        host.removeChild(dom);
      }
    };
  }, []);

  const currentSpec = SPECIMENS.find((s) => s.id === activeId) ?? SPECIMENS[0];

  return (
    <div className="flex flex-col h-full">
      {/* Inspection header bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b-[1.5px] border-border-sharp bg-surface">
        <div className="flex items-center gap-2">
          <span className="ledger-num text-xs font-bold px-1.5 py-0.5 bg-kraft-recess border border-border-control text-ink">
            3D SPEC
          </span>
          <span className="text-xs font-semibold text-muted">
            Seret 360° atau pilih kemasan
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              manualYawRef.current -= 0.45;
            }}
            aria-label="Putar kemasan ke kiri"
            className="min-w-11 min-h-11 px-2 text-xs font-bold border border-border-control bg-surface text-ink hover:bg-kraft-recess"
          >
            Putar Kiri
          </button>
          <button
            type="button"
            onClick={() => {
              manualYawRef.current += 0.45;
            }}
            aria-label="Putar kemasan ke kanan"
            className="min-w-11 min-h-11 px-2 text-xs font-bold border border-border-control bg-surface text-ink hover:bg-kraft-recess"
          >
            Putar Kanan
          </button>
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-pressed={isPaused}
            className="min-w-11 min-h-11 px-2.5 text-xs font-bold border border-border-control bg-kraft-recess text-ink hover:bg-surface"
          >
            {isPaused ? "Putar" : "Jeda"}
          </button>
        </div>
      </div>

      {/* 3D Canvas stage with fixed reserved height (R-40) */}
      <div className="relative flex-1 min-h-[300px] sm:min-h-[380px] bg-kraft-recess">
        {webglFailed ? (
          <PackagingFallbackSvg activeSpecimen={activeId} onSelect={setActiveId} />
        ) : (
          <div
            ref={containerRef}
            className="w-full h-full min-h-[300px] sm:min-h-[380px]"
            aria-label="Kanvas 3D interaktif kemasan KaryaKemas: Gelas 16oz, Paper Bowl 650ml, dan Lunch Box Kraft"
          />
        )}

        {/* Corner crop registration ticks (die-cut identity motif) */}
        <span aria-hidden="true" className="pointer-events-none absolute top-3 left-3 w-3 h-3 border-t-2 border-l-2 border-ink" />
        <span aria-hidden="true" className="pointer-events-none absolute top-3 right-3 w-3 h-3 border-t-2 border-r-2 border-ink" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-3 left-3 w-3 h-3 border-b-2 border-l-2 border-ink" />
        <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3 w-3 h-3 border-b-2 border-r-2 border-ink" />
      </div>

      {/* Anchored specimen HUD bar & interactive selector */}
      <div className="border-t-[1.5px] border-border-sharp bg-surface p-4 space-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Pilih objek kemasan 3D">
          {SPECIMENS.map((spec) => {
            const active = spec.id === activeId;
            return (
              <button
                key={spec.id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveId(spec.id)}
                className={`min-h-11 px-3 text-xs font-bold border transition-colors ${
                  active
                    ? "bg-ink text-kraft-bg border-ink"
                    : "bg-surface text-ink border-border-control hover:bg-kraft-recess"
                }`}
              >
                <span className="ledger-num mr-1.5">{spec.code}</span>
                {spec.featureLabel}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 perforation-x">
          <div>
            <p className="text-sm font-extrabold text-ink">
              {currentSpec.name}: {currentSpec.featureLabel}
            </p>
            <p className="text-xs text-muted mt-0.5">{currentSpec.detail}</p>
          </div>
          <Link
            href={currentSpec.href}
            className="stamp-btn stamp-btn-surface text-xs shrink-0"
          >
            Buka modul {currentSpec.featureLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
