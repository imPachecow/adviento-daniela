/**
 * La evolución de la plana: el guion de la cinemática (src/components/Evolucion.astro).
 *
 *   0. En la plana: las tres viñetas despiertan una tras otra, la página tiembla
 *      y las planchas de la mancheta se salen de registro.
 *   1. ¡Alto las prensas!: el telón se abre desde la última viñeta tocada.
 *   2. La rotativa: dos rodillos cruzan la pantalla y la dejan entintada.
 *   3. Sale una hoja nueva: el titular se compone en tipos móviles y le caen
 *      las planchas roja y cian.
 *   4. Los días nuevos: un contador corre del 24 al 31 y se estampa cada viñeta;
 *      al final aparece la que no sale en ningún calendario.
 *   5. La hoja se retira y, ya en la plana, la edición extraordinaria se dibuja.
 *
 * «Saltar» (o Escape) lleva directo al final. Con movimiento reducido se
 * muestra el último cuadro unos segundos, sin desplazamientos.
 */
import { lanzarTrama } from './confeti';
import { movimientoReducido } from './imprenta';
import { sonar, type Efecto } from './sonido';

export interface OpcionesEvolucion {
  /** Las viñetas de la secuencia, en el orden en que se tocaron. */
  despertadas: HTMLElement[];
  /** Contenedor de la edición extraordinaria en la plana. */
  suplemento: HTMLElement;
  /** Las viñetas nuevas (25–31 y la oculta), en orden. */
  nuevas: HTMLElement[];
  /** Se llama una vez, con el telón cerrado: la plana pasa a su forma evolucionada. */
  alRevelar: () => void;
}

const SALIDA = 'cubic-bezier(0.16, 1, 0.3, 1)';
const ENTRADA = 'cubic-bezier(0.7, 0, 0.84, 0)';
const GOLPE = 'cubic-bezier(0.2, 0.9, 0.1, 1)';
const RODAR = 'cubic-bezier(0.45, 0, 0.55, 1)';

/** Temblor de imprenta: desplazamientos secos que se apagan. */
function temblor(amplitud: number): Keyframe[] {
  const pasos = [
    [1, -0.6],
    [-0.8, 0.9],
    [0.7, 0.5],
    [-1, -0.4],
    [0.5, -0.9],
    [-0.4, 0.6],
    [0.3, -0.3],
    [-0.15, 0.2],
  ];
  return [
    { transform: 'translate(0, 0)' },
    ...pasos.map(([x, y], i) => {
      const k = amplitud * (1 - i / pasos.length);
      return { transform: `translate(${(x! * k).toFixed(1)}px, ${(y! * k).toFixed(1)}px)` };
    }),
    { transform: 'translate(0, 0)' },
  ];
}

let enCurso = false;

export async function reproducirEvolucion(o: OpcionesEvolucion): Promise<void> {
  const dlg = document.querySelector<HTMLDialogElement>('[data-evolucion-dialogo]');
  if (!dlg || enCurso) {
    o.alRevelar();
    return;
  }
  enCurso = true;

  const q = <T extends Element>(sel: string): T => dlg.querySelector<T>(sel)!;
  const qa = <T extends Element>(sel: string): T[] => [...dlg.querySelectorAll<T>(sel)];
  const escena = q<HTMLElement>('[data-ev-escena]');
  const papel = q<HTMLElement>('[data-ev-papel]');
  const rayos = q<SVGElement>('[data-ev-rayos]');
  const onda = q<SVGElement>('[data-ev-onda]');
  const alto = q<HTMLElement>('[data-ev-alto]');
  const estallido = q<HTMLElement>('[data-ev-estallido]');
  const onomatopeyas = qa<HTMLElement>('[data-ev-onomato]');
  const tinta = q<HTMLElement>('[data-ev-tinta]');
  const [rodilloA, rodilloB] = qa<HTMLElement>('[data-ev-rodillo]');
  const hoja = q<HTMLElement>('[data-ev-hoja]');
  const filete = q<HTMLElement>('[data-ev-filete]');
  const capaNegra = q<HTMLElement>('[data-ev-capa="negra"]');
  const capaRoja = q<HTMLElement>('[data-ev-capa="roja"]');
  const capaCian = q<HTMLElement>('[data-ev-capa="cian"]');
  const bajada = q<HTMLElement>('[data-ev-bajada]');
  const contador = q<HTMLElement>('[data-ev-contador]');
  const dias = qa<HTMLElement>('[data-ev-dia]');
  const oculto = q<HTMLElement>('[data-ev-oculto]');
  const [bandaArriba, bandaAbajo] = qa<HTMLElement>('[data-ev-banda]');
  const narracion = q<HTMLElement>('[data-ev-narracion]');
  const saltarBtn = q<HTMLButtonElement>('[data-ev-saltar]');
  const plana = document.querySelector<HTMLElement>('.plana');

  const reducido = movimientoReducido();
  const vivas: Animation[] = [];
  const enPlana: Animation[] = [];
  const temporizadores: ReturnType<typeof setTimeout>[] = [];
  let saltado = false;
  let revelado = false;
  let alSaltar: () => void = () => undefined;
  const salto = new Promise<void>((r) => (alSaltar = r));

  const anim = (el: Element | undefined | null, kf: Keyframe[], op: KeyframeAnimationOptions, lista = vivas): Animation | null => {
    if (saltado || !el || typeof el.animate !== 'function') return null;
    const a = el.animate(kf, { fill: 'forwards', ...op });
    lista.push(a);
    return a;
  };
  const esperar = (ms: number): Promise<void> =>
    saltado ? Promise.resolve() : Promise.race([new Promise<void>((r) => temporizadores.push(setTimeout(r, ms))), salto]);
  const sonido = (e: Efecto): void => {
    if (!saltado) sonar(e);
  };
  const luego = (ms: number, fn: () => void): void => {
    temporizadores.push(setTimeout(() => !saltado && fn(), ms));
  };
  const narrar = (texto: string): void => {
    if (saltado) return;
    narracion.textContent = texto;
    anim(narracion, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: SALIDA });
  };
  const revelar = (): void => {
    if (revelado) return;
    revelado = true;
    o.alRevelar();
  };

  function saltar(): void {
    if (saltado) return;
    saltado = true;
    alSaltar();
  }

  const alCancelar = (e: Event): void => {
    e.preventDefault();
    saltar();
  };
  dlg.addEventListener('cancel', alCancelar);
  saltarBtn.addEventListener('click', saltar);
  contador.textContent = '24';
  narracion.textContent = '';

  try {
    if (reducido) {
      await versionQuieta();
    } else {
      await versionCompleta();
    }
  } finally {
    // Pase lo que pase (también al saltar), la plana termina evolucionada.
    revelar();
    for (const t of temporizadores) clearTimeout(t);
    if (dlg.open) dlg.close();
    for (const a of vivas) a.cancel();
    for (const a of enPlana) a.cancel();
    escena.style.removeProperty('clip-path');
    for (const el of [papel, alto, tinta, rodilloA, rodilloB]) el?.style.removeProperty('visibility');
    for (const el of [hoja, filete, capaNegra, capaRoja, capaCian, bajada, contador, ...dias, bandaArriba, bandaAbajo]) {
      el?.style.removeProperty('opacity');
      el?.style.removeProperty('transform');
    }
    delete saltarBtn.dataset.visible;
    dlg.removeEventListener('cancel', alCancelar);
    saltarBtn.removeEventListener('click', saltar);
    enCurso = false;
  }
  await dibujarEnPlana(o, reducido || saltado);

  // ── Guiones ──────────────────────────────────────────────────
  async function versionQuieta(): Promise<void> {
    dlg!.showModal();
    narracion.focus({ preventScroll: true });
    escena.style.clipPath = 'none';
    hoja.style.transform = 'none';
    for (const el of [filete, capaRoja, capaCian, contador, ...dias]) el.style.opacity = '1';
    for (const t of capaNegra.querySelectorAll<HTMLElement>('[data-ev-tipo]')) t.style.opacity = '1';
    bajada.style.clipPath = 'none';
    contador.textContent = '31';
    bandaArriba!.style.transform = 'none';
    bandaAbajo!.style.transform = 'none';
    saltarBtn.dataset.visible = '';
    narracion.textContent = 'La plana evolucionó: siete días más y uno que no sale en ningún calendario.';
    anim(dlg, [{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'linear' });
    sonido('campana');
    await esperar(3600);
    for (const t of capaNegra.querySelectorAll<HTMLElement>('[data-ev-tipo]')) t.style.removeProperty('opacity');
    bajada.style.removeProperty('clip-path');
  }

  async function versionCompleta(): Promise<void> {
    // 0. En la plana: despiertan las tres viñetas.
    for (const v of o.despertadas) {
      sonido('sello');
      anim(
        v,
        [
          { transform: 'scale(1)', filter: 'none' },
          { transform: 'scale(1.09) rotate(-1.5deg)', filter: 'drop-shadow(4px 3px 0 var(--rojo)) drop-shadow(-3px -2px 0 var(--cian))', offset: 0.3 },
          { transform: 'scale(1.03)', filter: 'drop-shadow(3px 2px 0 var(--rojo)) drop-shadow(-2px -2px 0 var(--cian))' },
        ],
        { duration: 520, easing: SALIDA },
        enPlana,
      );
      await esperar(330);
    }
    await esperar(260);
    sonido('retumbo');
    anim(plana, temblor(9), { duration: 950, easing: 'linear', fill: 'none' }, enPlana);
    for (const capa of document.querySelectorAll('.mancheta__cian')) {
      anim(capa, [{ transform: 'translate(0, 0)' }, { transform: 'translate(-16px, 7px)' }], { duration: 900, easing: SALIDA }, enPlana);
    }
    for (const capa of document.querySelectorAll('.mancheta__roja')) {
      anim(capa, [{ transform: 'translate(0, 0)' }, { transform: 'translate(14px, -6px)' }], { duration: 900, easing: SALIDA }, enPlana);
    }
    await esperar(800);

    // 1. ¡Alto las prensas!
    const ultima = o.despertadas.at(-1)?.getBoundingClientRect();
    const x = ultima ? ((ultima.left + ultima.width / 2) / innerWidth) * 100 : 50;
    const y = ultima ? ((ultima.top + ultima.height / 2) / innerHeight) * 100 : 50;
    const centro = `${x.toFixed(1)}% ${y.toFixed(1)}%`;
    dlg!.showModal();
    narracion.focus({ preventScroll: true });
    anim(escena, [{ clipPath: `circle(0% at ${centro})` }, { clipPath: `circle(150% at ${centro})` }], { duration: 760, easing: ENTRADA });
    anim(bandaArriba, [{ transform: 'translateY(-100%)' }, { transform: 'translateY(0)' }], { duration: 520, delay: 200, easing: SALIDA });
    anim(bandaAbajo, [{ transform: 'translateY(100%)' }, { transform: 'translateY(0)' }], { duration: 520, delay: 200, easing: SALIDA });
    luego(1200, () => (saltarBtn.dataset.visible = ''));
    narrar('Algo despertó en la imprenta…');
    await esperar(700);

    sonido('sello');
    sonido('retumbo');
    anim(rayos, [{ opacity: 0, transform: 'scale(0.35)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 620, easing: SALIDA });
    anim(rayos, [{ rotate: '0deg' }, { rotate: '28deg' }], { duration: 4200, easing: 'linear' });
    anim(estallido, [{ opacity: 0, transform: 'scale(2.6) rotate(16deg)' }, { opacity: 1, transform: 'scale(1) rotate(-4deg)' }], { duration: 360, easing: GOLPE });
    anim(onda, [{ opacity: 0.9, transform: 'scale(0.3)' }, { opacity: 0, transform: 'scale(2.8)' }], { duration: 950, delay: 280, easing: SALIDA, fill: 'none' });
    anim(alto, temblor(14), { duration: 460, delay: 300, easing: 'linear', fill: 'none' });
    await esperar(1000);

    for (const palabra of onomatopeyas) {
      sonido('plancha');
      anim(palabra, [{ opacity: 0, transform: 'scale(1.9)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 250, easing: GOLPE });
      anim(alto, temblor(5), { duration: 260, easing: 'linear', fill: 'none' });
      await esperar(330);
    }
    narrar('Alguien tocó tres viñetas en el orden justo.');
    await esperar(1300);

    // 2. La rotativa.
    narrar('La rotativa arranca otra vez.');
    const recorrido = { duration: 1500, easing: RODAR };
    const golpes = setInterval(() => sonido('rotativa'), 115);
    temporizadores.push(golpes);
    anim(rodilloA, [{ transform: 'translateY(-130%)' }, { transform: 'translateY(calc(100dvh + 30%))' }], recorrido);
    anim(rodilloA, [{ backgroundPosition: '0 0' }, { backgroundPosition: '0 336px' }], recorrido);
    anim(tinta, [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }], recorrido);
    anim(rodilloB, [{ transform: 'translateY(-130%)' }, { transform: 'translateY(calc(100dvh + 30%))' }], { ...recorrido, delay: 260 });
    anim(rodilloB, [{ backgroundPosition: '0 0' }, { backgroundPosition: '0 336px' }], { ...recorrido, delay: 260 });
    await esperar(1850);
    clearInterval(golpes);

    sonido('papel');
    anim(hoja, [{ transform: 'translateY(105%)' }, { transform: 'translateY(0)' }], { duration: 720, easing: SALIDA });
    anim(filete, [{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: 420, easing: 'linear' });
    await esperar(760);
    // Lo de debajo de la hoja ya no se vuelve a ver: al retirarla debe asomar la plana.
    for (const el of [papel, alto, tinta, rodilloA, rodilloB]) el?.style.setProperty('visibility', 'hidden');

    // 3. Tipos móviles y planchas.
    narrar('Se componen los tipos de una edición que no existía.');
    const tipos = [...capaNegra.querySelectorAll<HTMLElement>('[data-ev-tipo]')];
    const ESCALON = 58;
    tipos.forEach((tipo, i) => {
      const giro = ((i * 37) % 23) - 11;
      anim(
        tipo,
        [
          { opacity: 0, transform: `translateY(-1.1em) rotate(${giro}deg)` },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 280, delay: i * ESCALON, easing: SALIDA },
      );
      luego(i * ESCALON + 200, () => sonar('clavija'));
    });
    await esperar(tipos.length * ESCALON + 380);

    sonido('plancha');
    anim(
      capaRoja,
      [
        { opacity: 0, transform: 'translate(-26px, -14px)' },
        { opacity: 1, offset: 0.2 },
        { opacity: 1, transform: 'translate(0, 0)' },
      ],
      { duration: 540, easing: SALIDA },
    );
    await esperar(300);
    sonido('plancha');
    anim(
      capaCian,
      [
        { opacity: 0, transform: 'translate(22px, 18px)' },
        { opacity: 1, offset: 0.2 },
        { opacity: 1, transform: 'translate(0, 0)' },
      ],
      { duration: 540, easing: SALIDA },
    );
    await esperar(620);
    sonido('papel');
    anim(bajada, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 640, easing: SALIDA });
    await esperar(800);

    // 4. Los días nuevos.
    narrar('Siete días más…');
    anim(contador, [{ opacity: 0, transform: 'scale(1.3)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 300, easing: GOLPE });
    await esperar(420);
    const normales = dias.filter((d) => d !== oculto);
    for (const [i, dia] of normales.entries()) {
      if (saltado) break;
      contador.textContent = String(25 + i);
      anim(contador, [{ transform: 'translateY(-22%)', opacity: 0.35 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: SALIDA });
      sonido('sello');
      anim(dia, [{ opacity: 0, transform: 'scale(1.45) rotate(7deg)' }, { opacity: 1, transform: 'scale(1) rotate(0deg)' }], { duration: 240, easing: GOLPE });
      await esperar(310);
    }
    await esperar(450);
    narrar('…y uno que no sale en ningún calendario.');
    for (const marca of ['3?', '?1', '??', '?']) {
      if (saltado) break;
      contador.textContent = marca;
      await esperar(95);
    }
    sonido('misterio');
    anim(
      oculto,
      [
        { opacity: 0, transform: 'translateY(-70%) rotate(-9deg)' },
        { opacity: 1, transform: 'translateY(5%) rotate(1.5deg)', offset: 0.7 },
        { opacity: 1, transform: 'none' },
      ],
      { duration: 950, easing: SALIDA },
    );
    anim(oculto.querySelector('svg'), [{ opacity: 0.25 }, { opacity: 1 }], { duration: 420, delay: 600, iterations: 4, direction: 'alternate', fill: 'none' });
    await esperar(2100);

    // 5. La hoja se retira: debajo ya está la plana evolucionada.
    narrar('La plana evolucionó.');
    revelar();
    o.suplemento.scrollIntoView({ block: 'center', behavior: 'auto' });
    await esperar(650);
    sonido('papel');
    anim(hoja, [{ transform: 'translateY(0) rotate(0deg)' }, { transform: 'translateY(-112%) rotate(-3deg)' }], { duration: 820, easing: ENTRADA });
    anim(bandaArriba, [{ transform: 'translateY(0)' }, { transform: 'translateY(-100%)' }], { duration: 460, delay: 700, easing: ENTRADA });
    anim(bandaAbajo, [{ transform: 'translateY(0)' }, { transform: 'translateY(100%)' }], { duration: 460, delay: 700, easing: ENTRADA });
    await esperar(1200);
  }
}

/** Ya en la plana: la edición extraordinaria se dibuja viñeta a viñeta. */
async function dibujarEnPlana(o: OpcionesEvolucion, breve: boolean): Promise<void> {
  const esperar = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  const rotulo = o.suplemento.querySelector<HTMLElement>('.suplemento__rotulo');
  if (breve || typeof o.suplemento.animate !== 'function') {
    sonar('campana');
    return;
  }
  rotulo?.animate([{ opacity: 0, transform: 'scale(1.15) rotate(-2deg)' }, { opacity: 1, transform: 'none' }], {
    duration: 320,
    easing: GOLPE,
    fill: 'backwards',
  });
  sonar('sello');
  await esperar(220);
  const ESCALON = 140;
  o.nuevas.forEach((v, i) => {
    v.animate(
      [
        { clipPath: 'inset(0 100% 0 0)', opacity: 0.3 },
        { clipPath: 'inset(0 0 0 0)', opacity: 1 },
      ],
      { duration: 560, delay: i * ESCALON, easing: SALIDA, fill: 'backwards' },
    );
    setTimeout(() => sonar('clavija'), i * ESCALON);
  });
  await esperar(o.nuevas.length * ESCALON + 560);
  const ultima = o.nuevas.at(-1);
  if (ultima) lanzarTrama(ultima.getBoundingClientRect());
  sonar('campana');
}
