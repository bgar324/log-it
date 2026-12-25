"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/app/hooks/use-reduced-motion";
import type SwiperInstance from "swiper";
import { A11y } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import type { WorkoutLoggerExerciseEntry } from "../workout-logger.types";
import { styles } from "../workout-logger.styles";
import { WorkoutLoggerExerciseCard } from "./workout-logger-exercise-card";
import { WorkoutLoggerPerformance } from "./workout-logger-performance";

const modules = [A11y];
const SLIDE_MS = 250;

export function WorkoutLoggerExerciseCarousel({
  entries,
  focusedId,
}: {
  entries: WorkoutLoggerExerciseEntry[];
  focusedId: string | null;
}) {
  const swiperRef = useRef<SwiperInstance | null>(null);
  const reducedMotion = useReducedMotion();
  const index = Math.max(0, entries.findIndex(entry => entry.exercise.id === focusedId));
  // Only structural changes remount Swiper; typing never resets its position.
  const identity = entries.map(entry => entry.exercise.id).join("\0");

  // Keep every slide Swiper can cross, including a partially completed jump.
  // Only the starting card and the new target need live set gestures.
  const settled = { identity, origin: index, first: index, last: index };
  const [path, setPath] = useState(settled);
  if (path.identity !== identity || (reducedMotion && (path.first !== index || path.last !== index))) {
    setPath(settled);
  } else if (index < path.first || index > path.last) {
    setPath({ ...path, first: Math.min(path.first, index), last: Math.max(path.last, index) });
  }

  useLayoutEffect(() => {
    const swiper = swiperRef.current;
    if (!swiper || swiper.destroyed) return;
    if (reducedMotion) {
      swiper.setTransition(0);
      swiper.slideTo(index, 0, false);
      // Duration changes apply to future transitions, not one already running.
      for (const animation of swiper.wrapperEl.getAnimations?.() ?? []) animation.finish();
      swiper.transitionEnd(false);
      return;
    }
    if (swiper.activeIndex !== index) {
      if (swiper.animating) {
        const current = swiper.getTranslate();
        swiper.transitionEnd(false);
        swiper.setTranslate(current);
        // Commit the interrupted position before Swiper starts the next slide.
        swiper.wrapperEl.getBoundingClientRect();
      }
      swiper.slideTo(index, SLIDE_MS, false);
    }
  }, [index, identity, reducedMotion]);

  useLayoutEffect(() => {
    const swiper = swiperRef.current;
    const content = swiper?.slides[index]?.firstElementChild;
    if (!swiper || swiper.destroyed || !content) return;
    let height = content.getBoundingClientRect().height;
    const observer = new ResizeObserver(() => {
      if (swiper.destroyed) return;
      const next = content.getBoundingClientRect().height;
      if (next === height) return;
      height = next;
      // Keep the current page transition's clock; a settled card owns only resize.
      swiper.updateAutoHeight(reducedMotion ? 0 : swiper.animating ? undefined : 300);
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, [index, identity, reducedMotion]);

  if (entries.length === 0) return null;

  return (
    <Swiper
      key={identity}
      className={styles.exerciseCarousel}
      data-exercise-carousel="true"
      style={{ touchAction: "auto" }}
      modules={modules}
      slidesPerView={1}
      spaceBetween={20}
      speed={reducedMotion ? 0 : SLIDE_MS}
      allowTouchMove={false}
      simulateTouch={false}
      autoHeight
      runCallbacksOnInit={false}
      a11y={{ containerMessage: "Workout exercises", slideLabelMessage: "Exercise {{index}} of {{slidesLength}}", scrollOnFocus: false }}
      onSwiper={swiper => {
        swiperRef.current = swiper;
        swiper.slideTo(index, 0, false);
      }}
      onTransitionEnd={swiper => {
        // Interruptions also emit transitionEnd, but for the old target.
        if (swiper.activeIndex === index && path.first !== path.last) setPath(settled);
      }}
      onBeforeDestroy={swiper => { if (swiperRef.current === swiper) swiperRef.current = null; }}
    >
      {entries.map((entry, position) => (
        <SwiperSlide
          key={entry.exercise.id}
          data-exercise-active={entry.exercise.id === focusedId ? "true" : "false"}
          aria-hidden={entry.exercise.id !== focusedId}
        >
          {position >= path.first && position <= path.last ? (
            <fieldset className={styles.exerciseSlideContent} disabled={entry.exercise.id !== focusedId}>
              <WorkoutLoggerExerciseCard
                {...entry}
                active={entry.exercise.id === focusedId}
                preview={position !== path.origin && position !== index}
              />
              {entry.insightState?.status === "ready" && entry.insightState.data?.recentTopWeights ? (
                <WorkoutLoggerPerformance points={entry.insightState.data.recentTopWeights} weightUnit={entry.weightUnit} />
              ) : null}
            </fieldset>
          ) : null}
        </SwiperSlide>
      ))}
    </Swiper>
  );
}
