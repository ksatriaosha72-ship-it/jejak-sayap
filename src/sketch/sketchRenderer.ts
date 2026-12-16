import {
  ActiveChapterState,
  getChapterAtTime,
  SketchMedium,
} from '../story/chapters';
import {
  clamp01,
  computeWingKinematics,
  cubicBezierPoint,
  easeInOutCubic,
  easeOutBack,
  getBoilFrame,
  lerp,
  quadBezierPoint,
  seededHash,
} from './geometry';
import {
  createPaperGrainCanvas,
  drawFlyingBird,
  drawPerchedBird,
  drawSketchedBranch,
  drawSketchedLeaf,
  drawWovenNest,
  drawWovenNestBack,
  drawWovenNestFront,
  getPalette,
  MediumPalette,
  sketchEllipse,
  sketchLine,
  sketchPath,
  sketchWashBlob,
} from './sketchPrimitives';

export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 720;

export interface RenderOptions {
  timeSec: number;
  medium: SketchMedium;
  showSubtitlesInCanvas: boolean;
  paperGrain: HTMLCanvasElement | null;
}

export class BirdSketchEngine {
  private paperGrain: HTMLCanvasElement | null = null;

  public ensurePaperGrain(): HTMLCanvasElement | null {
    if (!this.paperGrain) {
      this.paperGrain = createPaperGrainCanvas(320, 180);
    }
    return this.paperGrain;
  }

  public renderFrame(
    ctx: CanvasRenderingContext2D,
    timeSec: number,
    medium: SketchMedium,
    showSubtitlesInCanvas: boolean,
  ): ActiveChapterState {
    const state = getChapterAtTime(timeSec);
    const palette = getPalette(medium);
    const boilFrame = getBoilFrame(timeSec, 12);

    ctx.save();
    // Base cotton paper
    ctx.fillStyle = palette.paperBg;
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    // Chapter scene rendering
    switch (state.chapterIndex) {
      case 0:
        this.drawChapter1EggAndNest(ctx, state.localProgress, state.localTimeSec, boilFrame, palette);
        break;
      case 1:
        this.drawChapter2FirstFeeding(ctx, state.localProgress, state.localTimeSec, boilFrame, palette);
        break;
      case 2:
        this.drawChapter3LearningToFly(ctx, state.localProgress, state.localTimeSec, boilFrame, palette);
        break;
      case 3:
        this.drawChapter4RainAndHills(ctx, state.localProgress, state.localTimeSec, boilFrame, palette);
        break;
      case 4:
        this.drawChapter5CourtshipAndNesting(ctx, state.localProgress, state.localTimeSec, boilFrame, palette);
        break;
      default:
        this.drawChapter6CircleOfLife(ctx, state.localProgress, state.localTimeSec, boilFrame, palette);
        break;
    }

    // Smooth cross-dissolve paper transition at start/end of each chapter
    const fadeIn = clamp01(state.localTimeSec / 0.55);
    const fadeOut = clamp01((state.chapter.durationSec - state.localTimeSec) / 0.55);
    const transitionOpacity = 1 - Math.min(fadeIn, fadeOut);
    if (transitionOpacity > 0.01) {
      ctx.fillStyle = palette.paperBg;
      ctx.globalAlpha = transitionOpacity * 0.85;
      ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
      ctx.globalAlpha = 1;
    }

    // Subtle paper grain overlay
    const grain = this.ensurePaperGrain();
    if (grain) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.drawImage(grain, 0, 0, STAGE_WIDTH, STAGE_HEIGHT);
      ctx.restore();
    }

    // Soft sketchbook edge vignette & hand-drawn margin frame
    this.drawSketchFrame(ctx, boilFrame, palette);

    // Chapter opener title card during first 1.8s of each chapter
    if (state.localTimeSec < 1.9) {
      const cardAlpha =
        state.localTimeSec < 0.4
          ? state.localTimeSec / 0.4
          : state.localTimeSec > 1.45
            ? (1.9 - state.localTimeSec) / 0.45
            : 1;
      this.drawChapterTitleStamp(ctx, state, Math.max(0, Math.min(1, cardAlpha)), palette);
    }

    if (showSubtitlesInCanvas && state.subtitle) {
      this.drawCanvasSubtitle(ctx, state.subtitle, state.chapterIndex === 5, palette);
    }

    ctx.restore();
    return state;
  }

  private drawSketchFrame(
    ctx: CanvasRenderingContext2D,
    boilFrame: number,
    palette: MediumPalette,
  ): void {
    const pad = 22;
    const grad = ctx.createRadialGradient(
      STAGE_WIDTH / 2,
      STAGE_HEIGHT / 2,
      STAGE_WIDTH * 0.34,
      STAGE_WIDTH / 2,
      STAGE_HEIGHT / 2,
      STAGE_WIDTH * 0.66,
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(40,32,24,0.08)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    // Hand-drawn subtle sketchbook border lines
    sketchLine(ctx, pad, pad, STAGE_WIDTH - pad, pad, boilFrame, 901, {
      color: palette.inkSoft,
      width: 1.2,
      amplitude: 0.6,
      doublePass: false,
    });
    sketchLine(ctx, STAGE_WIDTH - pad, pad, STAGE_WIDTH - pad, STAGE_HEIGHT - pad, boilFrame, 902, {
      color: palette.inkSoft,
      width: 1.2,
      amplitude: 0.6,
      doublePass: false,
    });
    sketchLine(ctx, STAGE_WIDTH - pad, STAGE_HEIGHT - pad, pad, STAGE_HEIGHT - pad, boilFrame, 903, {
      color: palette.inkSoft,
      width: 1.2,
      amplitude: 0.6,
      doublePass: false,
    });
    sketchLine(ctx, pad, STAGE_HEIGHT - pad, pad, pad, boilFrame, 904, {
      color: palette.inkSoft,
      width: 1.2,
      amplitude: 0.6,
      doublePass: false,
    });
  }

  private drawChapterTitleStamp(
    ctx: CanvasRenderingContext2D,
    state: ActiveChapterState,
    alpha: number,
    palette: MediumPalette,
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    const isNight = state.chapterIndex === 5;
    const textColor = isNight ? '#F8F5EE' : palette.inkPrimary;
    const subColor = isNight ? 'rgba(248, 245, 238, 0.78)' : palette.inkSecondary;

    ctx.textAlign = 'left';
    ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = subColor;
    ctx.fillText(`BABAK ${state.chapter.numberLabel}  ·  ${state.chapter.phaseNote.toUpperCase()}`, 54, 66);

    ctx.font = '600 34px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = textColor;
    ctx.fillText(state.chapter.title, 54, 104);
    ctx.restore();
  }

  private drawCanvasSubtitle(
    ctx: CanvasRenderingContext2D,
    text: string,
    isNight: boolean,
    palette: MediumPalette,
  ): void {
    ctx.save();
    ctx.font = '500 22px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const metrics = ctx.measureText(text);
    const boxW = Math.min(STAGE_WIDTH - 140, metrics.width + 52);
    const boxH = 48;
    const bx = (STAGE_WIDTH - boxW) / 2;
    const by = STAGE_HEIGHT - 84;

    ctx.fillStyle = isNight ? 'rgba(18, 24, 38, 0.78)' : 'rgba(24, 23, 21, 0.80)';
    ctx.beginPath();
    ctx.roundRect(bx, by, boxW, boxH, 8);
    ctx.fill();

    ctx.fillStyle = '#FAF8F4';
    ctx.fillText(text, STAGE_WIDTH / 2, by + 31, STAGE_WIDTH - 180);
    // Reference palette so TS keeps unused warning clean if needed
    void palette;
    ctx.restore();
  }

  /**
   * BABAK 1: Sarang & Telur
   * Dawn light over an oak branch, woven nest, trembling speckled egg cracking open,
   * and a newborn chick peeking up.
   */
  private drawChapter1EggAndNest(
    ctx: CanvasRenderingContext2D,
    p: number,
    t: number,
    boilFrame: number,
    palette: MediumPalette,
  ): void {
    // Dawn sky wash
    sketchWashBlob(ctx, 940, 190, 380, 240, palette.washGold, -0.1);
    sketchWashBlob(ctx, 340, 170, 420, 220, palette.washSky, 0.08);

    // Rising sun sketch rays
    const sunY = lerp(240, 150, easeInOutCubic(p));
    sketchEllipse(ctx, 980, sunY, 54, 54, boilFrame, 11, {
      color: palette.inkSoft,
      fill: palette.washGold,
      width: 1.5,
    });
    for (let i = 0; i < 7; i++) {
      const ang = -Math.PI * 0.85 + (i / 6) * Math.PI * 0.7;
      sketchLine(
        ctx,
        980 + Math.cos(ang) * 72,
        sunY + Math.sin(ang) * 72,
        980 + Math.cos(ang) * 112,
        sunY + Math.sin(ang) * 112,
        boilFrame,
        20 + i,
        { color: palette.inkSoft, width: 1.3, doublePass: false },
      );
    }

    // Distant leaves & silhouette twigs
    drawSketchedBranch(
      ctx,
      { x: -30, y: 540 },
      { x: 510, y: 470 },
      { x: 1120, y: 410 },
      46,
      16,
      boilFrame,
      100,
      palette,
    );
    drawSketchedBranch(
      ctx,
      { x: 820, y: 440 },
      { x: 960, y: 340 },
      { x: 1180, y: 270 },
      18,
      7,
      boilFrame,
      105,
      palette,
    );
    const sway = Math.sin(t * 1.4) * 0.07;
    drawSketchedLeaf(ctx, 1020, 320, 1.35, -0.6 + sway, boilFrame, 110, palette);
    drawSketchedLeaf(ctx, 1090, 290, 1.15, -0.2 + sway, boilFrame, 111, palette);
    drawSketchedLeaf(ctx, 210, 495, 1.25, 0.4 + sway, boilFrame, 112, palette);

    // Woven nest centered at (610, 435) — back rim first, contents inside, front rim last
    const nestX = 610;
    const nestY = 435;
    drawWovenNestBack(ctx, nestX, nestY, 155, 68, boilFrame, 120, palette);

    // Second resting egg on right nestled inside bowl
    sketchEllipse(ctx, nestX + 54, nestY - 12, 26, 33, boilFrame, 130, {
      color: palette.inkPrimary,
      fill: palette.paperBg,
      width: 2.1,
      rotation: 0.25,
    });

    // Hero hatching egg on left-center
    const wobbleAmp = p < 0.42 ? Math.sin(t * 14) * (p * 0.16) : 0;
    const hatchProgress = clamp01((p - 0.45) / 0.35);
    const chickPeek = easeOutBack(clamp01((p - 0.56) / 0.3));

    ctx.save();
    ctx.translate(nestX - 24, nestY - 4);
    ctx.rotate(wobbleAmp);

    if (hatchProgress < 0.5) {
      sketchEllipse(ctx, 0, -14, 34, 44, boilFrame, 135, {
        color: palette.inkPrimary,
        fill: palette.paperBg,
        width: 2.5,
      });
      // Egg speckles
      for (let s = 0; s < 5; s++) {
        ctx.fillStyle = palette.inkSecondary;
        ctx.beginPath();
        ctx.arc(-14 + s * 7, -22 + (s % 2) * 12, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // Crack lines appearing
      if (p > 0.28) {
        const crackScale = clamp01((p - 0.28) / 0.22);
        sketchPath(
          ctx,
          [
            { x: -12, y: -16 },
            { x: -3, y: -10 - 6 * crackScale },
            { x: 6, y: -18 },
            { x: 14, y: -11 },
          ],
          boilFrame,
          140,
          { color: palette.inkPrimary, width: 2.0, doublePass: false },
        );
      }
    } else {
      // Bottom cracked shell
      sketchPath(
        ctx,
        [
          { x: -34, y: -12 },
          { x: -18, y: -22 },
          { x: -4, y: -12 },
          { x: 12, y: -23 },
          { x: 34, y: -11 },
          { x: 26, y: 18 },
          { x: -26, y: 18 },
        ],
        boilFrame,
        145,
        { color: palette.inkPrimary, fill: palette.paperBg, width: 2.4, closed: true },
      );

      // Newborn chick rising out of shell
      const chickOffsetY = lerp(12, -26, chickPeek);
      const chirp = Math.max(0, Math.sin(t * 8)) * (p > 0.72 ? 0.85 : 0.2);
      drawPerchedBird(ctx, 0, chickOffsetY, 1.35, {
        isChick: true,
        beakOpen: chirp,
        wingRaise: Math.max(0, Math.sin(t * 6)) * 0.4,
        headTilt: -0.25,
        boilFrame,
        seed: 150,
        palette,
      });

      // Top eggshell cap popping off to the left
      const capFly = clamp01((p - 0.5) / 0.45);
      ctx.save();
      ctx.translate(lerp(-4, -52, capFly), lerp(-32, -8, capFly));
      ctx.rotate(lerp(0, -1.2, capFly));
      sketchPath(
        ctx,
        [
          { x: -24, y: 0 },
          { x: -12, y: -24 },
          { x: 12, y: -24 },
          { x: 24, y: 0 },
          { x: 8, y: -6 },
          { x: -8, y: 4 },
        ],
        boilFrame,
        155,
        { color: palette.inkPrimary, fill: palette.paperBg, width: 2.1, closed: true },
      );
      ctx.restore();
    }
    ctx.restore();

    drawWovenNestFront(ctx, nestX, nestY, 155, 68, boilFrame, 120, palette, 1);
  }

  /**
   * BABAK 2: Suapan Pertama
   * Mother bird swoops down onto the nest rim and feeds the eager chick.
   */
  private drawChapter2FirstFeeding(
    ctx: CanvasRenderingContext2D,
    p: number,
    t: number,
    boilFrame: number,
    palette: MediumPalette,
  ): void {
    // Morning woodland washes
    sketchWashBlob(ctx, 280, 170, 360, 210, palette.washLeaf, 0.2);
    sketchWashBlob(ctx, 880, 220, 420, 250, palette.washSky, -0.1);

    // Sunbeams diagonal
    for (let i = 0; i < 4; i++) {
      sketchLine(ctx, 180 + i * 160, 20, 380 + i * 180, 560, boilFrame, 200 + i, {
        color: palette.inkSoft,
        width: 1.1,
        amplitude: 0.4,
        doublePass: false,
      });
    }

    // Main branch & foliage
    drawSketchedBranch(
      ctx,
      { x: 110, y: 540 },
      { x: 600, y: 475 },
      { x: 1290, y: 445 },
      28,
      44,
      boilFrame,
      210,
      palette,
    );
    const sway = Math.sin(t * 1.6) * 0.08;
    drawSketchedLeaf(ctx, 240, 485, 1.4, -2.5 + sway, boilFrame, 215, palette);
    drawSketchedLeaf(ctx, 980, 445, 1.45, -0.5 + sway, boilFrame, 216, palette);
    drawSketchedLeaf(ctx, 1070, 425, 1.2, -0.2 + sway, boilFrame, 217, palette);

    // Nest at right-center with chick tucked inside
    const nestX = 760;
    const nestY = 445;
    drawWovenNestBack(ctx, nestX, nestY, 148, 64, boilFrame, 220, palette);

    // Hungry chick inside nest leaning left toward mother
    const chickExcitement = Math.sin(t * 11) * 0.5 + 0.5;
    const chickHop = p > 0.35 && p < 0.8 ? Math.abs(Math.sin(t * 7)) * 7 : 0;
    drawPerchedBird(ctx, nestX + 26, nestY - 10 - chickHop, 1.25, {
      facing: -1,
      isChick: true,
      beakOpen: p < 0.72 ? 0.4 + chickExcitement * 0.6 : 0.1,
      wingRaise: p > 0.32 && p < 0.78 ? chickExcitement : 0.15,
      headTilt: -0.35,
      boilFrame,
      seed: 230,
      palette,
    });
    drawWovenNestFront(ctx, nestX, nestY, 148, 64, boilFrame, 220, palette, 1);

    // Mother bird timeline:
    // 0..0.34: flying in from top-left toward nest rim (nestX - 105, nestY - 26)
    // 0.34..0.76: perched on rim, leaning down to feed chick
    // 0.76..1.0: affectionately preening / resting beside chick
    const landX = nestX - 110;
    const landY = nestY - 28;
    if (p < 0.34) {
      const ft = easeInOutCubic(p / 0.34);
      const pos = quadBezierPoint({ x: 110, y: 150 }, { x: 380, y: 240 }, { x: landX, y: landY - 12 }, ft);
      const kin = computeWingKinematics(t, 4.4, 0.9, ft > 0.75 ? 0.3 : 0);
      drawFlyingBird(ctx, pos.x, pos.y + kin.bodyBob, 1.25, {
        facing: 1,
        pitch: lerp(0.25, -0.15, ft),
        wingAngle: kin.wingAngle,
        holdingTwig: false,
        boilFrame,
        seed: 240,
        palette,
      });
    } else {
      const feedCycle = p < 0.75 ? Math.sin(((p - 0.34) / 0.41) * Math.PI * 2) : 0;
      const lean = Math.max(0, feedCycle) * 0.38;
      drawPerchedBird(ctx, landX, landY, 1.32, {
        facing: 1,
        headTilt: lean,
        beakOpen: lean > 0.15 ? 0.55 : 0,
        wingRaise: p < 0.42 ? (1 - (p - 0.34) / 0.08) * 0.8 : 0.05,
        tailWag: Math.sin(t * 3) * 0.08,
        eyeClosed: p > 0.78,
        boilFrame,
        seed: 245,
        palette,
      });

      // Tiny seed/berry in beak before feed completes
      if (p < 0.56) {
        ctx.fillStyle = palette.beakHighlight;
        ctx.beginPath();
        ctx.arc(landX + 46, landY - 40 + lean * 24, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Floating morning leaves
    for (let i = 0; i < 3; i++) {
      const lx = ((t * 48 + i * 380) % (STAGE_WIDTH + 120)) - 60;
      const ly = 140 + i * 95 + Math.sin(t * 2 + i) * 28;
      drawSketchedLeaf(ctx, lx, ly, 0.55, t * 0.7 + i, boilFrame, 255 + i, palette);
    }
  }

  /**
   * BABAK 3: Belajar Terbang
   * Fledgling hops off high branch, dips nervously, catches wind ribbons, and soars!
   */
  private drawChapter3LearningToFly(
    ctx: CanvasRenderingContext2D,
    p: number,
    t: number,
    boilFrame: number,
    palette: MediumPalette,
  ): void {
    // Open sky washes
    sketchWashBlob(ctx, 740, 260, 480, 260, palette.washSky, 0);
    sketchWashBlob(ctx, 320, 440, 320, 180, palette.washGold, 0.1);

    // Distant horizon hills
    sketchPath(
      ctx,
      [
        { x: 0, y: 650 },
        { x: 280, y: 580 },
        { x: 590, y: 620 },
        { x: 930, y: 550 },
        { x: 1280, y: 610 },
      ],
      boilFrame,
      301,
      { color: palette.inkSoft, width: 1.6, doublePass: false },
    );

    // High cliff-side tree branch on the left
    drawSketchedBranch(
      ctx,
      { x: -20, y: 310 },
      { x: 180, y: 295 },
      { x: 350, y: 270 },
      44,
      14,
      boilFrame,
      310,
      palette,
    );
    drawSketchedLeaf(ctx, 110, 278, 1.15, -2.3, boilFrame, 311, palette);
    drawSketchedLeaf(ctx, 180, 268, 1.0, -1.7, boilFrame, 312, palette);

    // Animated hand-drawn wind swirl ribbons
    for (let w = 0; w < 3; w++) {
      const offset = ((t * 210 + w * 410) % 1400) - 100;
      const wy = 240 + w * 115;
      sketchPath(
        ctx,
        [
          { x: offset - 120, y: wy + 18 },
          { x: offset - 30, y: wy - 14 },
          { x: offset + 65, y: wy + 8 },
          { x: offset + 150, y: wy - 20 },
        ],
        boilFrame,
        320 + w,
        { color: palette.inkSoft, width: 1.4, doublePass: false },
      );
    }

    // Fledgling trajectory:
    // 0..0.28: hesitates on branch tip (x=310, y=256), hops nervously
    // 0.28..0.60: leaps off and dips down to (640, 505) with rapid panicked flaps
    // 0.60..1.0: catches updraft and climbs gracefully to (1110, 195)
    if (p < 0.28) {
      const hopPhase = Math.max(0, Math.sin(t * 7)) * (p > 0.14 ? 8 : 2);
      drawPerchedBird(ctx, 305, 256 - hopPhase, 1.2, {
        facing: 1,
        wingRaise: 0.35 + Math.sin(t * 11) * 0.25,
        headTilt: Math.sin(t * 4) * 0.15,
        beakOpen: p > 0.2 ? 0.45 : 0,
        boilFrame,
        seed: 330,
        palette,
      });
    } else if (p < 0.60) {
      const dt = (p - 0.28) / 0.32;
      const pos = quadBezierPoint(
        { x: 315, y: 250 },
        { x: 460, y: 480 },
        { x: 670, y: 470 },
        dt,
      );
      const kin = computeWingKinematics(t, 6.2, 1.05, 0);
      drawFlyingBird(ctx, pos.x, pos.y + kin.bodyBob, 1.18, {
        facing: 1,
        pitch: lerp(0.45, 0.05, dt),
        wingAngle: kin.wingAngle,
        boilFrame,
        seed: 335,
        palette,
      });
    } else {
      const st = easeInOutCubic((p - 0.60) / 0.40);
      const pos = cubicBezierPoint(
        { x: 670, y: 470 },
        { x: 830, y: 455 },
        { x: 940, y: 265 },
        { x: 1130, y: 185 },
        st,
      );
      const glide = st > 0.45 ? 0.72 : 0.15;
      const kin = computeWingKinematics(t, 3.3, 0.9, glide);
      drawFlyingBird(ctx, pos.x, pos.y + kin.bodyBob, 1.2, {
        facing: 1,
        pitch: lerp(0.05, -0.28, st),
        wingAngle: kin.wingAngle,
        boilFrame,
        seed: 340,
        palette,
      });

      // Joyful sketched motion trail behind soaring bird
      for (let i = 1; i <= 5; i++) {
        const trailPos = cubicBezierPoint(
          { x: 670, y: 470 },
          { x: 830, y: 455 },
          { x: 940, y: 265 },
          { x: 1130, y: 185 },
          Math.max(0, st - i * 0.045),
        );
        sketchLine(ctx, trailPos.x - 18, trailPos.y + 4, trailPos.x, trailPos.y, boilFrame, 350 + i, {
          color: palette.inkSoft,
          width: 1.5,
          doublePass: false,
        });
      }
    }
  }

  /**
   * BABAK 4: Menjelajah Hujan & Bukit
   * Bird glides across misty hills through diagonal sketched rain, then lands on a pine branch.
   */
  private drawChapter4RainAndHills(
    ctx: CanvasRenderingContext2D,
    p: number,
    t: number,
    boilFrame: number,
    palette: MediumPalette,
  ): void {
    // Moody rain cloud washes
    sketchWashBlob(ctx, 420, 140, 480, 180, palette.washSky, 0);
    sketchWashBlob(ctx, 880, 160, 440, 170, palette.inkSoft, 0);

    // Layered sketched mountain silhouettes with horizontal parallax
    const pan = p * 90;
    sketchPath(
      ctx,
      [
        { x: -40 - pan * 0.4, y: 560 },
        { x: 240 - pan * 0.4, y: 390 },
        { x: 520 - pan * 0.4, y: 495 },
        { x: 840 - pan * 0.4, y: 340 },
        { x: 1160 - pan * 0.4, y: 465 },
        { x: 1400 - pan * 0.4, y: 410 },
      ],
      boilFrame,
      401,
      { color: palette.inkSoft, fill: palette.washSky, width: 1.9 },
    );

    sketchPath(
      ctx,
      [
        { x: -60 - pan, y: 650 },
        { x: 190 - pan, y: 510 },
        { x: 480 - pan, y: 575 },
        { x: 760 - pan, y: 470 },
        { x: 1080 - pan, y: 560 },
        { x: 1420 - pan, y: 490 },
      ],
      boilFrame,
      402,
      { color: palette.inkSecondary, fill: palette.washLeaf, width: 2.2 },
    );

    // Rain streaks fading out in final quarter
    const rainIntensity = p < 0.72 ? 1 : clamp01(1 - (p - 0.72) / 0.25);
    if (rainIntensity > 0.05) {
      ctx.save();
      ctx.globalAlpha = rainIntensity * 0.55;
      for (let r = 0; r < 34; r++) {
        const rx = ((seededHash(3, r) * 1500 - t * 240 + 1600) % 1400) - 60;
        const ry = ((seededHash(5, r) * 800 + t * 560) % 760) - 40;
        sketchLine(ctx, rx, ry, rx - 18, ry + 42, boilFrame, 410 + r, {
          color: palette.inkSecondary,
          width: 1.35,
          amplitude: 0.4,
          doublePass: false,
        });
      }
      ctx.restore();
    }

    // Foreground pine branch entering from right in second half
    const branchSlide = easeInOutCubic(clamp01((p - 0.42) / 0.3));
    const bxShift = lerp(420, 0, branchSlide);
    drawSketchedBranch(
      ctx,
      { x: 1310 + bxShift, y: 440 },
      { x: 1050 + bxShift, y: 455 },
      { x: 830 + bxShift, y: 470 },
      34,
      12,
      boilFrame,
      450,
      palette,
    );
    drawSketchedLeaf(ctx, 970 + bxShift, 445, 1.15, -2.5, boilFrame, 451, palette);
    drawSketchedLeaf(ctx, 1060 + bxShift, 440, 1.3, -2.1, boilFrame, 452, palette);

    // Bird flying through rain 0..0.62, then landing & shaking droplets off 0.62..1.0
    if (p < 0.62) {
      const ft = p / 0.62;
      const pos = cubicBezierPoint(
        { x: 140, y: 260 },
        { x: 380, y: 310 },
        { x: 640, y: 230 },
        { x: 890, y: 430 },
        ft,
      );
      const kin = computeWingKinematics(t, 4.1, 0.85, ft < 0.5 ? 0.35 : 0);
      drawFlyingBird(ctx, pos.x, pos.y + kin.bodyBob, 1.15, {
        facing: 1,
        pitch: ft > 0.65 ? 0.12 : -0.08,
        wingAngle: kin.wingAngle,
        boilFrame,
        seed: 460,
        palette,
      });
    } else {
      const shake = p > 0.7 && p < 0.9 ? Math.sin(t * 26) * 0.14 : 0;
      drawPerchedBird(ctx, 910, 452, 1.24, {
        facing: -1,
        headTilt: shake,
        wingRaise: p > 0.7 && p < 0.88 ? Math.abs(Math.sin(t * 18)) * 0.65 : 0.05,
        tailWag: shake * 1.4,
        boilFrame,
        seed: 465,
        palette,
      });

      // Scattered water droplets flying off during feather shake
      if (p > 0.71 && p < 0.9) {
        const dp = (p - 0.71) / 0.19;
        for (let d = 0; d < 7; d++) {
          const ang = -Math.PI + (d / 6) * Math.PI;
          const dist = 34 + dp * 65;
          ctx.fillStyle = palette.inkSecondary;
          ctx.beginPath();
          ctx.arc(910 + Math.cos(ang) * dist, 425 + Math.sin(ang) * dist * 0.7, 2.4 * (1 - dp), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  /**
   * BABAK 5: Tarian Langit & Membangun Rumah
   * Golden sunset courtship duet in figure-eight flight, then carrying twigs to weave a new nest.
   */
  private drawChapter5CourtshipAndNesting(
    ctx: CanvasRenderingContext2D,
    p: number,
    t: number,
    boilFrame: number,
    palette: MediumPalette,
  ): void {
    // Golden sunset wash
    sketchWashBlob(ctx, 640, 320, 560, 290, palette.washGold, 0);
    sketchWashBlob(ctx, 920, 210, 360, 220, palette.washWarm, -0.15);

    // Setting sun
    sketchEllipse(ctx, 640, 390, 88, 88, boilFrame, 501, {
      color: palette.inkSoft,
      fill: palette.washGold,
      width: 1.6,
    });

    if (p < 0.52) {
      // Sweeping courtship spiral duet
      const dp = p / 0.52;
      const cx = lerp(340, 740, dp);
      const cy = 270 - Math.sin(dp * Math.PI) * 75;
      const kinA = computeWingKinematics(t, 3.4, 0.85, 0.35);
      const kinB = computeWingKinematics(t + 0.16, 3.4, 0.85, 0.35);

      const ax = cx + Math.cos(t * 2.6) * 110;
      const ay = cy + Math.sin(t * 5.2) * 42;
      const bx = cx - Math.cos(t * 2.6) * 95;
      const by = cy - Math.sin(t * 5.2) * 38;

      drawFlyingBird(ctx, ax, ay + kinA.bodyBob, 1.15, {
        facing: 1,
        pitch: Math.cos(t * 5.2) * 0.22,
        wingAngle: kinA.wingAngle,
        boilFrame,
        seed: 510,
        palette,
      });
      drawFlyingBird(ctx, bx, by + kinB.bodyBob, 1.08, {
        facing: 1,
        pitch: -Math.cos(t * 5.2) * 0.22,
        wingAngle: kinB.wingAngle,
        boilFrame,
        seed: 515,
        palette,
      });

      // Delicate duet ribbons connecting the pair
      sketchPath(
        ctx,
        [
          { x: ax - 90, y: ay + 25 },
          { x: (ax + bx) / 2, y: (ay + by) / 2 + 18 },
          { x: bx + 20, y: by },
        ],
        boilFrame,
        520,
        { color: palette.inkSoft, width: 1.3, doublePass: false },
      );
    } else {
      // Second half: building a new nest together on a forked branch
      const np = (p - 0.52) / 0.48;
      drawSketchedBranch(
        ctx,
        { x: 160, y: 540 },
        { x: 640, y: 470 },
        { x: 1180, y: 430 },
        36,
        14,
        boilFrame,
        530,
        palette,
      );
      drawSketchedLeaf(ctx, 980, 415, 1.25, -0.7, boilFrame, 531, palette);
      drawSketchedLeaf(ctx, 290, 495, 1.2, -2.2, boilFrame, 532, palette);

      drawWovenNest(
        ctx,
        660,
        445,
        142,
        60,
        boilFrame,
        535,
        palette,
        0.3 + np * 0.7,
      );

      // Partner 1 weaving inside nest
      drawPerchedBird(ctx, 695, 424, 1.18, {
        facing: -1,
        headTilt: Math.sin(t * 5) * 0.24,
        beakOpen: 0.15,
        tailWag: Math.sin(t * 4) * 0.1,
        boilFrame,
        seed: 540,
        palette,
      });

      // Partner 2 flying in with a twig in beak
      const flyIn = easeInOutCubic(clamp01(np / 0.7));
      if (np < 0.75) {
        const pos = quadBezierPoint(
          { x: 140, y: 180 },
          { x: 350, y: 270 },
          { x: 560, y: 416 },
          flyIn,
        );
        const kin = computeWingKinematics(t, 4.0, 0.88, flyIn > 0.7 ? 0.3 : 0);
        drawFlyingBird(ctx, pos.x, pos.y + kin.bodyBob, 1.15, {
          facing: 1,
          pitch: 0.1,
          wingAngle: kin.wingAngle,
          holdingTwig: true,
          boilFrame,
          seed: 545,
          palette,
        });
      } else {
        drawPerchedBird(ctx, 575, 426, 1.18, {
          facing: 1,
          holdingTwig: np < 0.88,
          headTilt: 0.18,
          boilFrame,
          seed: 548,
          palette,
        });
      }
    }
  }

  /**
   * BABAK 6: Lingkaran Kehidupan
   * Twilight indigo sky, stars emerging, two birds resting beside two new eggs in their woven home.
   */
  private drawChapter6CircleOfLife(
    ctx: CanvasRenderingContext2D,
    p: number,
    t: number,
    boilFrame: number,
    palette: MediumPalette,
  ): void {
    // Deep twilight indigo sky overlay
    ctx.fillStyle = palette.washNight;
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    // Warm golden glow around the nest
    sketchWashBlob(ctx, 640, 445, 290, 175, palette.washGold, 0);

    // Crescent moon
    const moonAlpha = clamp01(p * 2.2);
    ctx.save();
    ctx.globalAlpha = moonAlpha;
    ctx.strokeStyle = '#F6F1E4';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(980, 150, 42, -0.6, Math.PI * 1.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(996, 142, 34, -0.35, Math.PI * 0.95);
    ctx.stroke();

    // Twinkling sketched stars
    for (let s = 0; s < 16; s++) {
      const sx = 120 + seededHash(41, s) * 1040;
      const sy = 75 + seededHash(43, s) * 230;
      const twinkle = 0.35 + 0.65 * Math.abs(Math.sin(t * 2.1 + s));
      ctx.globalAlpha = moonAlpha * twinkle;
      ctx.strokeStyle = '#F6F1E4';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx - 5, sy);
      ctx.lineTo(sx + 5, sy);
      ctx.moveTo(sx, sy - 5);
      ctx.lineTo(sx, sy + 5);
      ctx.stroke();
    }
    ctx.restore();

    // Softly zooming out camera effect on the final branch & nest
    const zoom = lerp(1.06, 0.92, easeInOutCubic(p));
    ctx.save();
    ctx.translate(STAGE_WIDTH / 2, STAGE_HEIGHT * 0.62);
    ctx.scale(zoom, zoom);
    ctx.translate(-STAGE_WIDTH / 2, -STAGE_HEIGHT * 0.62);

    const nightPalette: MediumPalette = {
      ...palette,
      inkPrimary: '#F4EFE4',
      inkSecondary: '#D8D1C2',
      inkSoft: 'rgba(244, 239, 228, 0.30)',
      paperBg: '#273248',
    };

    drawSketchedBranch(
      ctx,
      { x: 110, y: 525 },
      { x: 640, y: 470 },
      { x: 1190, y: 440 },
      40,
      15,
      boilFrame,
      610,
      nightPalette,
    );
    drawSketchedLeaf(ctx, 260, 488, 1.2, -2.3, boilFrame, 611, nightPalette);
    drawSketchedLeaf(ctx, 1020, 425, 1.25, -0.6, boilFrame, 612, nightPalette);

    drawWovenNestBack(ctx, 640, 442, 148, 62, boilFrame, 620, nightPalette);

    // Two new eggs glowing softly inside the nest
    sketchEllipse(ctx, 620, 428, 19, 25, boilFrame, 625, {
      color: '#F6F1E4',
      fill: 'rgba(250, 244, 230, 0.92)',
      width: 2.0,
      rotation: -0.15,
    });
    sketchEllipse(ctx, 660, 430, 18, 24, boilFrame, 626, {
      color: '#F6F1E4',
      fill: 'rgba(250, 244, 230, 0.92)',
      width: 2.0,
      rotation: 0.2,
    });
    drawWovenNestFront(ctx, 640, 442, 148, 62, boilFrame, 620, nightPalette, 1);

    // Both parent birds resting serenely on either side
    drawPerchedBird(ctx, 515, 426, 1.15, {
      facing: 1,
      eyeClosed: true,
      headTilt: 0.1,
      boilFrame,
      seed: 630,
      palette: nightPalette,
    });
    drawPerchedBird(ctx, 765, 420, 1.12, {
      facing: -1,
      eyeClosed: true,
      headTilt: 0.08,
      boilFrame,
      seed: 635,
      palette: nightPalette,
    });

    ctx.restore();
  }
}
