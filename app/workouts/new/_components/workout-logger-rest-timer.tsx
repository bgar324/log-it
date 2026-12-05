"use client";

import { useState } from "react";
import { Pause, Play, Plus, SkipForward, Timer } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/app/components/ui/popover";
import {
  REST_PRESETS_SECONDS,
  formatRestClock,
  formatRestPreset,
  type RestTimer,
} from "../_hooks/use-rest-timer";
import { styles } from "../workout-logger.styles";

// The logger owns the clock so moving between exercises doesn't reset it.
export function WorkoutLoggerRestTimer({ timer }: { timer: RestTimer }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
    <span role="status" className="sr-only">{timer.isComplete ? "Rest complete" : ""}</span>
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      {/* One stable accessible name: the visible text already reports state,
          and a label that renames itself mid-rest is a different control to
          anything reading the tree. */}
      <PopoverTrigger className={`${styles.toolTile} col-span-2 col-start-3 row-start-2`} aria-label="Rest timer">
        <Timer aria-hidden="true" size={20} />
        <span className={timer.isRunning ? styles.restTimerClock : undefined}>
          {timer.remaining === null ? timer.isComplete ? "Rest complete" : "Rest" : formatRestClock(timer.remaining)}
        </span>
      </PopoverTrigger>
      <PopoverContent align="center" side="top" className={`${styles.exerciseMenu} z-[110]!`}>
        {/* Picking a duration or ending the rest finishes the interaction;
            adjusting a running rest does not, so those keep the menu open. */}
        {timer.isRunning ? (
          <>
            <button type="button" className={styles.jumpRow} onClick={timer.togglePause}>
              <span className="inline-flex items-center justify-center gap-[0.35rem]">
                {timer.isPaused
                  ? <Play className={styles.icon} strokeWidth={1.9} />
                  : <Pause className={styles.icon} strokeWidth={1.9} />}
                <span className={styles.jumpRowName}>{timer.isPaused ? "Resume rest" : "Pause rest"}</span>
              </span>
            </button>
            <button type="button" className={styles.jumpRow} onClick={() => timer.addSeconds(30)}>
              <Plus className={styles.icon} strokeWidth={1.9} />
              <span className={styles.jumpRowName}>Add 30 seconds</span>
            </button>
            <button
              type="button"
              className={styles.jumpRow}
              onClick={() => { timer.stop(); setIsOpen(false); }}
            >
              <SkipForward className={styles.icon} strokeWidth={1.9} />
              <span className={styles.jumpRowName}>Skip rest</span>
            </button>
          </>
        ) : (
          REST_PRESETS_SECONDS.map(seconds => (
            <button
              key={seconds}
              type="button"
              className={styles.jumpRow}
              onClick={() => { timer.start(seconds); setIsOpen(false); }}
            >
              <Timer className={styles.icon} strokeWidth={1.9} />
              <span className={styles.jumpRowName}>{`Rest ${formatRestPreset(seconds)}`}</span>
            </button>
          ))
        )}
      </PopoverContent>
    </Popover>
    </>
  );
}
