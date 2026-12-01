import React from "react";
import { Composition, Still, staticFile } from "remotion";
import { getAudioDurationInSeconds } from "@remotion/media-utils";
import { EloqAd } from "./EloqAd";
import { Lectura, lecturaSeconds, type LecturaProps } from "./Lectura";
import { Promo, PromoCover } from "./promo/Promo";
import { PROMO_FPS, PROMO_VARIANTS } from "./promo/timeline";
import { Dato } from "./dato/Dato";
import { DATO, DATO_FPS } from "./dato/scripts";
import { Analiza, ANALIZA_FPS, analizaSeconds, type AnalizaProps } from "./analiza/Analiza";
import { Nervios, NERVIOS_FPS, NERVIOS_SECONDS } from "./nervios/Nervios";
import analizaExample from "../props/analiza-ejemplo.json";
import { FPS, totalSeconds } from "./timing";
import type { AdProps } from "./types";
import example from "../props/nadie-nace-sabiendo.json";
import lecturaExample from "../props/lectura-hablar-despacio.json";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="EloqAd"
      component={EloqAd}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={FPS * 10}
      defaultProps={example as AdProps}
      calculateMetadata={({ props }) => ({
        durationInFrames: Math.ceil(totalSeconds(props) * FPS),
      })}
    />
    <Composition
      id="Lectura"
      component={Lectura}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={FPS * 10}
      defaultProps={lecturaExample as LecturaProps}
      calculateMetadata={async ({ props }) => {
        // With a voice-over, the title holds exactly as long as the voice
        // plus a short breath, so voice and text never overlap.
        let next = props;
        if (props.voice) {
          const voiceSeconds = await getAudioDurationInSeconds(staticFile(props.voice));
          next = { ...props, introSeconds: voiceSeconds + (props.voiceGapSeconds ?? 0.6) };
        }
        return {
          props: next,
          durationInFrames: Math.ceil(lecturaSeconds(next) * FPS),
        };
      }}
    />
    {(["fr", "es"] as const).map((locale) => (
      <React.Fragment key={locale}>
        <Composition
          id={locale === "fr" ? "Promo" : "PromoEs"}
          component={Promo}
          width={1080}
          height={1920}
          fps={PROMO_FPS}
          durationInFrames={Math.round(PROMO_FPS * PROMO_VARIANTS[locale].seconds)}
          defaultProps={{ music: true, locale }}
        />
        <Still
          id={locale === "fr" ? "PromoCover" : "PromoCoverEs"}
          component={PromoCover}
          width={1080}
          height={1920}
          defaultProps={{ locale }}
        />
      </React.Fragment>
    ))}
    {(["ritmo", "muletillas", "niveles"] as const).map((kind) => (
      <Composition
        key={kind}
        id={`Dato-${kind}`}
        component={Dato}
        width={1080}
        height={1920}
        fps={DATO_FPS}
        durationInFrames={Math.round(DATO_FPS * DATO[kind].seconds)}
        defaultProps={{ kind, music: true }}
      />
    ))}
    {/* "Nervios": the character who gets nervous on stage. */}
    <Composition
      id="Nervios"
      component={Nervios}
      width={1080}
      height={1920}
      fps={NERVIOS_FPS}
      durationInFrames={Math.round(NERVIOS_FPS * NERVIOS_SECONDS)}
      defaultProps={{ music: true, voice: true }}
    />
    {/* "Eloq analiza a…": props come from scripts/analyze.ts (--props=file). */}
    <Composition
      id="Analiza"
      component={Analiza}
      width={1080}
      height={1920}
      fps={ANALIZA_FPS}
      durationInFrames={ANALIZA_FPS * 30}
      defaultProps={analizaExample as AnalizaProps}
      calculateMetadata={({ props }) => ({
        durationInFrames: Math.ceil(analizaSeconds(props) * ANALIZA_FPS),
      })}
    />
  </>
);
