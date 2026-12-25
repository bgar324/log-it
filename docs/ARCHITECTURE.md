# Architecture

Logit is a Next.js 16 App Router application using React 19, Prisma 6, PostgreSQL, Tailwind CSS v4, Recharts, Geist fonts, Lucide icons, Radix Popover, `bcryptjs`, and `jose`.

## Top-Level Structure

- `app/`: App Router pages, route handlers, client components, and page-local styles.
- `lib/`: durable business logic for auth, workout payloads/services, split services, read models, dates, weight units, public profiles, request security, exports, and Prisma access.
- `prisma/schema.prisma`: database schema and relation rules.
- `prisma/migrations/`: tracked migration history.
- `tests/`: Node test-runner suites compiled through `scripts/run-tests.mjs`.
- `docs/`: durable context for future implementation sessions.

## Main Routes

Public or auth-aware pages:

- `/`: shows inline sign-in and registration backed by `/auth/signin` and `/auth/register`. Redirects authenticated users to `/dashboard`.
- `/auth`: redirects old entry links to the matching form on `/`. `/auth/signout` remains the sign-out endpoint.
- `/legal`, `/research`, `/research/*`: public legal/research content.
- `/u/[username]`: public profile route; availability depends on the user's `publicProfileEnabled` setting.

Protected product pages use `requireSessionUser()`:

- `/dashboard?view=dashboard|workouts|progress|nutrition|split|profile`: primary shell with client-side view switching.
- `/workouts`, `/workouts/new`, `/workouts/[workoutId]`, `/workouts/[workoutId]/edit`: workout history, logger, detail, and edit flows.
- `/exercises`, `/exercises/[exerciseKey]`: exercise index and detail history.
- `/profile` and `/progress`: redirect to `/dashboard?view=profile` and `/dashboard?view=progress`.
- `/preview/[view]`: standalone demos of the legacy product UI. `?shell=1` shows the noindex legacy dashboard shell. Neither branch verifies the active authenticated training interface.
- `/ionic/[[...path]]`: dormant Ionic experiment, disabled in production. Its code remains behind the server flag.
- `/api/ionic`: private, uncached GET loader for dashboard views, new/edit logger data, workout details, and exercise details. It requires a session and the Ionic rollout flag.

## Default authenticated redesign

The approved training interface is the default for every authenticated account. `Ben` remains a separate server-evaluated capability for Nutrition, rest timing, and optional logger fields; it no longer selects an interface.

`WorkspaceDesignProvider` applies `[data-training-design="true"]` and the shared navigation boundary whenever Nova is disabled. `training-theme.css` scopes tokens to that document, including portals. Nova and Ionic remain separate dormant variants.

Home reads `asOfDate`, `activityDays`, the current plan, and the logger's stored-workout parser. `use-stored-workout-draft.ts` is shared with dormant workspace Home. It checks local entries against saved contents before describing them as unfinished and removes only a confirmed saved copy whose stored version is unchanged. The overview cache namespace is `v6-personal-ridge-targets`.

History indexes loaded workouts by month and recorded day. URL `month` and `day` values select the calendar month and date; absent selections default to the newest recorded month/day. Older server pages load sequentially until the selected month is complete: the oldest loaded month is earlier, or no pages remain. `use-workout-details.ts` reads through `workout-detail-cache.ts`, a five-minute, 100-entry memory cache keyed by authenticated user, display unit, and workout. Pending reads are shared across day switches and remounts. Successful workout writes invalidate affected entries, and superseded reads cannot repopulate them. The owned `GET /api/workouts/:id` endpoint remains private/no-store and accepts a validated display unit; no details are persisted to disk. `workout-return.ts` carries normalized view/day context so History-origin edits return to the selected day.

The owner Analysis page, its components/model, and the abandoned `/api/exercises/[exerciseKey]` endpoint are removed. Shared `data.progress.ts` still serves legacy and dormant interfaces, returning at most one aggregate per recorded date in a 760-day window. Set counts are collapsed before grouping so joins cannot multiply volume. Existing exercise-detail pages retain their data loader and graphs.

`use-focused-exercise.ts` tracks stable exercise identity independently of array position. The logger controller still owns draft recovery, insights, payloads, and submission. Reordering does not change the active exercise; adding selects the new exercise; removing chooses the neighboring valid index.

`WorkoutLoggerExerciseCarousel` uses Swiper React for button-driven flashcard transitions, with touch/mouse exercise dragging disabled. Each slide contains both its editable exercise card and its matching guidance, separated by 16px, so they share one transform. Transitions use 250ms reference smooth-out easing and 20px between slides. An interruption freezes Swiper at its current visual position before targeting the next slide. A ResizeObserver watches the active slide's content, updating height only when its geometry changes; settled card resizes use 300ms without replacing an in-flight paging clock. When settled, only the focused card mounts its inputs and gesture handlers. Slide shells preserve Swiper geometry. During jumps, the origin and destination keep live set gestures, intermediate slides use lightweight previews, and the traversed range remains mounted until motion settles. Inactive fieldsets are disabled and hidden from assistive technology. Draft values stay in the controller, and reduced motion switches instantly.

The default split manager consumes `use-split-library-state.ts`. Tapping a folder opens the `SplitEditor` in a bottom sheet above the mounted library. The editor is keyed by stable editor identity and weekday. It reports completed field edits; counts also commit after a short idle interval. `SplitAutosaveHost` keeps the default `SplitManager` alive across client navigation while pending edits exist; the dashboard outlet controls only where the editor is rendered. The manager serializes autosaves and coalesces queued commits per plan, refreshing data once the queue drains. Whole-plan PUT requests verify that the account still matches the one that queued the save. Save acknowledgements retain newer edits, stable exercise IDs, and incomplete rows; existing temporarily unnamed exercises are recovered by identity across all saved days. Confirmed snapshots win over stale refresh contents, while deletion synchronizes activation metadata. A draft receiving its database ID does not remount the editor. Failures retain edits with Retry inside Split. Split never registers a navigation guard; destructive rest-day conversion is still confirmed within the editor. Reordering lives in Split options rather than beside the day name. There is no main Save button.

`app/_legacy/` preserves the `1d7c93d` layout snapshot used by public previews, with shared feedback fixes applied. Protected dashboard, logger, detail pages, and loading states no longer select that snapshot. `scripts/snapshot-legacy-ui.mjs` regenerates its files and rebases imports without copying backend services.

## Owner-only authenticated workspace

Status: production rollout disabled at the owner's request. The following section describes dormant code, not the active owner UI.

`WORKSPACE_ENABLED_USER_IDS` enables the Nova workspace across authenticated routes. `lib/workspace-feature-flag.ts` checks immutable account IDs on the server. Public pages and unflagged accounts keep the existing interface. The retired focused-logger flag is no longer read; Ionic remains separately disabled.

Protected layouts await `loadAuthenticatedDesign()` and render `WorkspaceDesignProvider` directly, supplying rollout and `Ben` capabilities to loading and error states. The theme wrapper stays outside the interactive navigation provider; the frame supplies post-commit navigation synchronization without a route/search subscription suspending that provider during streamed hydration. Session and capability reads use request-local React caching. Next.js remains the only routing owner. `/dashboard` renders Home; the visible tabs are Home, History, Progress, and Plan. Profile, Settings, and POST signout live in the account menu. Nutrition remains capability-gated.

`app/components/workspace-ui/` contains the shared Radix Nova primitives. `workspace-theme.css` scopes neutral tokens to documents containing `[data-workspace-design="nova"]`, including portalled overlays. Existing charts use `workspace-chart-theme` to adapt the legacy text-token names. `scripts/sync-workspace-ui.mjs` reproduces the primitive import from the reference workspace; its state variants require the matching Tailwind 4.3 compiler.

The views in `app/workspace/` reuse existing data loaders, controllers, and mutation services. History and exercise links open detail sheets without replacing the list. Direct URLs remain pages. Both use the same serializable projections through private, user-scoped `/api/workspace/workouts/[workoutId]` and `/api/workspace/exercises/[exerciseKey]` reads.

Home's `overview.loggedWorkoutId` comes from `findLoggedWorkoutForDateAndType`, not a guess from the recent five rows. It identifies a completed planned session, or a completed unscheduled session on rest days and without a split. Home reads local work through `useSyncExternalStore` and the logger's parser. Reviewable unsaved work takes precedence over Open, then Start; an exact copy of an already-saved workout is cleared rather than offered for resumption.

The quiet another-workout action uses `another=1`. The logger page accepts that intent only for workspace accounts with a split and an already-completed planned session. It skips the repeated UI choice, not the server's duplicate-write guard. Recovered drafts still take precedence.

`WorkoutLogger` still owns draft recovery, predictions, payloads, and saves. Its workspace renderer shows every exercise and set, with inline dnd-kit ordering and no completion state. A create draft is written only after edits and cleared after confirmed success. Edit save/discard never deletes an unrelated create draft. Dirty or recovered work survives server refresh, StrictMode replay, and unit conversion.

`WorkspaceNavigationProvider` guards dirty workout and plan edits, including account navigation and browser traversal. Confirming discard resets the editor before navigating, rather than relying on unmount. Modern browsers use the Navigation API; older browsers add a dirty-only history sentinel and keep clean navigation client-side. That legacy sentinel replaces forward history when editing begins. Document unload uses the native browser warning. Plan activation requires saved edits.

`use-split-library-state.ts` owns shared split editing and server-confirmed discard snapshots. The dormant Ionic views consume the same hook rather than maintaining a second copy.

## Ionic authenticated app

The owner rejected this design experiment on September 17, 2026. `IONIC_ENABLED_USER_IDS` is unset in production; the following describes dormant code, not the current interface.

`app/ionic/ionic-entry.tsx` dynamically loads the Ionic client with SSR disabled. This keeps Ionic's browser APIs out of server rendering. `ionic-app.tsx` owns `IonReactRouter`, `IonRouterOutlet`, tabs, menu, and page lifecycle. Public pages and backend routes remain in Next.js. Existing dashboard, logger, and detail URLs redirect enabled users into the corresponding Ionic route.

`lib/ionic-feature-flag.ts` checks `IONIC_ENABLED_USER_IDS` against the session's immutable user ID. Empty or missing configuration disables the app. Both the server entry and data endpoint check it. This flag is independent of the existing PostHog `Ben` experiment; changing a username or email cannot grant access. Vercel environment changes require a new deployment.

Ionic may retain hidden pages. `use-ionic-resource.ts` reloads active views on entry and after mutation invalidation, aborts obsolete reads, and handles expired sessions. The logger unmounts on leave so hidden pages cannot keep draft writers alive. Pending logger requests are aborted on unmount; an aborted response cannot clear a newer draft or navigate a different session. The server may already have accepted an aborted request, so normal duplicate handling remains authoritative.

`app/ionic/logger/` owns explicit set completion. Its account-scoped `logit-ionic-workout-draft-v1:<userId>` snapshot stores stable exercise/set IDs, completion, and the active set. A real edit arms debounce, page-hide, and unmount persistence. Save/discard disarms those writers. Legacy draft adoption records the exact source payload in the snapshot, so cleanup removes that key only if it still contains the adopted work. Native numeric fields use the existing unit, prediction, and submission helpers.

The Ionic screens reuse existing secured mutation endpoints and business services. No database schema or workout persistence format changes. Completion is draft-only state; only completed sets reach the existing workout payload.

## Authenticated navigation

`app/components/app-nav.tsx` owns the owner interface's header utilities and direct bottom navigation. There is no drawer, veil, sliding app layer, drawer focus trap, or drawer scroll lock in this interface.

`AppTabBar` exposes Home, History, and Split below 900px, plus capability-gated Nutrition; Home owns workout entry. `DashboardClient` tracks whether the Split editor sheet is open. Closing it preserves the manager's drafts. Profile is reached through the header avatar; Settings stays in the header. The desktop sidebar remains available from 900px upward. Retired progress URLs return Home; legacy/dormant progress remains separate.

Workout and exercise detail pages retain the bottom navigation and their quiet Back link. Loading screens use the same destinations. Logger routes remain task screens without the browsing dock.

Protected layouts include the private 120px WebP header thumbnail in their authenticated response, so the 40px avatar is decoded with the header rather than waiting for a separate image request. `profile-avatar-thumbnail.ts` caches the encoded thumbnail by account ID and image timestamp; its source query requires that exact version. The header uses embedded bytes only while their source URL matches the current photo, so upload/delete state cannot replay the previous image. A newly changed photo uses the authenticated thumbnail endpoint until refreshed server props arrive. Sharp applies orientation and cover-cropping without enlarging small uploads; animated uploads retain animation. The endpoint shares the same transform, retains private HTTP caching, and still serves original uploads when no thumbnail is requested. Stored image bytes and the public-profile endpoint are unchanged. Do not send this private image through Next's public image optimizer or a shared public cache.

Profile and desktop sign-out use the shared unsaved-navigation boundary before resetting PostHog and submitting the native `POST /auth/signout` form. Cancel leaves the session and analytics identity intact; an in-flight registered editor save prevents sign-out.

The active dashboard lazy-loads dormant workspace views and Nutrition rather than importing their render graphs into Home. Intercepted phone tab/Profile/Settings links do not prefetch unused RSC routes; ordinary route links retain Next prefetch. After Home loads, an idle task warms History and Splits through the existing deduplicated view loader and imports the Split manager code. The outlet owns its pending skeleton without a second Suspense reveal delay. The Splits payload includes the folder library and its day/exercise contents, so opening a loaded folder needs no additional fetch. Each bounded 60-workout History page includes its exercise/set projections from the same nested page query, including pagination and filtered reads, rather than refetching the newest day's workouts after the summaries finish. The shared workout-detail select and formatter keep these projections identical to standalone details. Responses seed the existing account/unit/workout cache before client view rendering. Browser hydration defers cache-backed detail rendering until mount, and invalidation generations reject pre-save history seeds and disown old view responses on refresh/unmount.

The carousel logger requests automatic guidance for its focused exercise and immediate successor; retained all-exercise interfaces keep their original demand policy. Editing/resetting an exercise cancels its observation without aborting shared reads needed by another view. Only guidance matching the current account, unit, exercise name, date, position, and excluded workout can render. Logger entry starts the duplicate lookup as soon as the split seed resolves, independently of capability evaluation. Ben presentation results use Next's shared data cache with 60-second revalidation, keyed by provider configuration and account ID/email/username; failed provider evaluations do not create cached false results. Authentication itself remains request-scoped.

Home's primary workout link explicitly requests full Next.js route prefetching. Automatic prefetch for a dynamic route can stop at its loading boundary; full prefetch prepares the logger's split seed, required server reads, and route code before the tap. The same link warms Open or Continue when those actions replace Start. This reuses the account-scoped router cache, not another application cache or an eagerly mounted editor. Existing route refreshes after writes and the implicit-today freshness guard remain responsible for invalidation and date safety; speculative navigation never creates a local workout draft.

The original drawer remains only in the `_legacy` snapshot used by public previews. Authenticated accounts use the training navigation. PostHog identification and server-evaluated Ben capabilities remain unchanged.

Owner view changes reset the document scroll in a layout effect. `DashboardShell` separately resets its desktop content scroller, including repeated destination clicks. Browser restoration is set to manual while the dashboard is mounted so Back cannot overwrite the reset. Changing the edited split day resets the sheet's own scroll, not the library behind it. The folder library is the initial Split view; `split-folder-artwork.tsx` shares its active, inactive, and dashed-create geometry with loading states.

## Shared authenticated interactions

`app/components/interaction.css` owns the retained Transitions.dev-derived motion recipes. Radix remains responsible for menu/dialog presence and Swiper for gestures/paging. Ready views, cached History days, guidance tables, and status labels render immediately without entry fades, blur, or retained outgoing labels. Structural logger changes do not animate the whole carousel as an insertion. Pending content retains skeletons and busy/status announcements. `useReducedMotion` supplies a shared JavaScript preference subscription. Existing `action.styles.ts`, `data-list.styles.ts`, and `field.styles.ts` retain geometry and field feedback ownership. Navigation links keep their labels and icons without a blurred spinner overlay.

`ui/popover.tsx` wraps the installed Radix popover for legacy anchored disclosures. Controlled or uncontrolled open state also makes closing content inert. All callers prevent open/close autofocus; editing action rows additionally preserve input focus on pointer presses. `exercise-suggestions.tsx` composes the same anchor/portal positioning to share collision-aware results between logger and Split without scrolling the form.

Exercise suggestions commit pointer-release selection synchronously before a following native blur can read the field. Otherwise the blur handler can restore the pre-selection query over the chosen name. Canceled or scrolling gestures still do not select.

`ui/legacy-dialog.tsx` supplies controlled Radix dialog presence, Escape/outside dismissal, scroll locking, no automatic focus transfer, and pending-request dismissal guards. Form and reorder drafts live inside the mounted content, surviving exit and resetting on the next complete opening. Callers keep the boundary mounted and pass `open`; they do not conditionally remove it at the start of exit. Close buttons also honor busy state.

`lib/user-message.ts` allows known actionable validation messages through to the UI and falls back to action-specific messages for unrecognized errors, including raw browser exceptions. `inline-feedback.tsx` renders screen-local errors and useful action results; pending controls own request progress. `delete-confirm-dialog.tsx` composes the existing dialog boundary for workout and split deletion, keeping failures retryable and preventing dismissal during a request. Account deletion retains its typed confirmation. Sonner and its mounts, dependency, and motion recipes are removed across active, preview, and dormant callers.

`useReorderMotion` captures keyed row positions before a committed move and animates their displacement afterward. It reads CSS time tokens with explicit seconds-to-milliseconds conversion because production CSS can normalize `250ms` to `.25s`. Split draft exercises receive stable client-only IDs before editing, including seeded unsaved templates. The split save serializer omits exercise IDs, so these never become database identifiers.

Detail fallbacks pass the same Ben capability and return context as the loaded page. Edit routes reuse the focused logger skeleton. Dashboard skeletons follow the remaining owner surfaces; dormant progress keeps its legacy skeleton.

API routes:

- `app/api/workouts/route.ts`: create and update workouts.
- `app/api/workouts/[workoutId]/route.ts`: private owned workout detail GET and workout-specific deletion.
- `app/api/workouts/[workoutId]/duplicate/route.ts`: duplicate a workout.
- `app/api/workouts/exercise-suggestions/route.ts`: exercise suggestion lookup.
- `app/api/workouts/insights/route.ts`: workout logger insight lookup.
- `app/api/workout-split/route.ts`: split library API. `GET` returns `{ split, splits }`, where `split` is the active split and `splits` is the saved library. `POST` creates a default split, `PUT` saves a new or existing split, `PATCH` activates a split with `{ action: "activate", id }`, and `DELETE?id=` deletes a split.
- `app/api/dashboard/view-data/route.ts`: lazy dashboard view data.
- `app/api/dashboard/today-plan/route.ts`: current split/day plan.
- `app/api/nutrition/route.ts`: daily calorie/protein, BMR target, and body-weight tracker reads/writes.
- `app/api/profile/route.ts` and `app/api/profile/avatar/route.ts`: profile settings and avatar.
- `app/api/profile/password/route.ts`, `app/api/profile/email/route.ts`, `app/api/profile/account/route.ts`: account management. Password and email changes require the current password and re-issue the session cookie; account deletion requires typing the account username to confirm, cascades all user data, and clears the session.
- `app/api/users/[username]/avatar/route.ts`: public avatar serving.

## Auth And Request Security

- `lib/auth.ts` owns password hashing, password verification, JWT session creation, cookie setting/clearing, session lookup, and protected-page redirects.
- Session cookie name is `logit_session`; JWTs use HS256, issuer `logit`, and a seven-day max age.
- `AUTH_SECRET` is required outside development/test. Development can derive a stable local secret from the project path.
- Auth forms post to route handlers and redirect with query-string error codes.
- Mutation routes call `isTrustedMutationRequest()` from `lib/request-security.ts` before writing.

## Data Model

Source of truth is `prisma/schema.prisma`.

- `User`: account, profile, public profile setting, avatar bytes/mime/update timestamp, preferred weight unit, and relations.
- `WorkoutLog`: workout header, date-only `performedAt`, optional workout type/slug, status, total stored volume in pounds, an optional `bodyWeightLb` snapshot of the user's tracked body weight for that date, and exercises.
- `WorkoutExercise`: ordered exercise rows inside a workout; can link to canonical `Exercise`.
- `WorkoutSet`: ordered sets with reps, nullable `weightLb`, and optional `durationSeconds` for timed work.
- `NutritionEntry`: per-user, per-date calorie and protein totals.
- `BodyWeightEntry`: per-user, per-date body-weight logs stored in pounds and converted at input/output boundaries.
- `Exercise`: per-user canonical exercise names keyed by normalized name.
- `ExerciseSummary`: per-user read model for exercise history.
- `WorkoutCalendarDay`: per-user read model for workout counts by date.
- `WorkoutSplit`, `WorkoutSplitDay`, `WorkoutSplitExercise`: saved weekly split templates, one row per weekday inside each saved split, ordered exercises per split day. Multiple splits can belong to a user; `WorkoutSplit.isActive` marks the split used by logger/dashboard behavior. The schema indexes `[userId, isActive]` and `[userId, updatedAt]`.

Cascade behavior is part of the model: deleting a user deletes workouts, exercises, summaries, calendar days, split data, nutrition entries, and body-weight entries; deleting workout logs deletes nested exercises and sets.

## Workout Write Flow

1. Route handlers parse JSON and validate session/request origin.
2. `lib/workouts/payload.ts` normalizes title, workout type, date, unit, exercise names, reps, and weights.
3. Weights are converted to pounds before persistence.
4. `resolveBodyWeightLbForDate()` (`lib/body-weight.ts`) snapshots the user's tracked body weight for `performedAt` onto `WorkoutLog.bodyWeightLb`, and `computeWorkoutTotalWeightLb()` credits bodyweight sets (`weightLb` null) as `bodyWeightLb * reps`.
5. `lib/workouts/service.ts` creates, updates, deletes, or duplicates workouts inside Prisma transactions.
6. Mutation routes synchronize `syncWorkoutReadModels()` and revalidate `getWorkoutDataTag(user.id)` before returning success.

`createWorkoutRecord()` in `lib/workouts/service.shared.ts` rejects a completed workout with the same user, date, and normalized workout type before creating nested records, so `createWorkout()` and `duplicateWorkout()` are both covered by one check. Both API routes map it to `409`. `/workouts/new` reads the same condition to render an already-logged notice instead of a blank form, and never redirects: a redirect would strand a recovered draft, and a second workout of a different type on the same date is still valid. The page resolves the identity the save would actually use — the active split day's slug, or `null` when the user has no split, because the create form cannot set a workout type — and passes `canLogAnotherWorkoutType` so the notice only offers a second workout when one could succeed. The check is a transaction read, not a unique index, so two genuinely simultaneous requests can both pass it. The API separately blocks logging on a split rest day when the selected date maps to `workoutTypeSlug === "rest"`.

`app/workouts/new/_hooks/use-workout-logger-draft.ts` owns create-mode data in `localStorage["logit-workout-draft-v2"]`. Recovery and real-input guards prevent seed-only writes. User edits persist immediately, closing the old debounce window in which another reader could mistake edited work for a saved copy. Every write/removal checks the exact stored version owned by that reader; an old page-hide flush cannot resurrect removed data or overwrite another window's different work. Same-window storage notifications update Home immediately. `markSaved()` also clears recovery state so a later seed or unit change cannot revive the saved date.

The default edit logger stores unfinished edits separately in session storage keyed by account, workout ID and the saved record’s `updatedAt` revision. Restoring converts display units if needed. Discard clears only that edit; explicit Save hands the snapshot to the background writer. Only a failed local write requires the navigation guard. Editing never writes to the new-workout draft.

`workout-save.ts` owns one submitted workout per account in the current tab, outside the logger's React lifetime. Save starts the write and navigates before acknowledgement. The snapshot is kept in session storage until the write is confirmed; a reload leaves an explicit retry instead of replaying a mutation. Successful completion clears only the original create draft version and refreshes the current destination without a second navigation. Authentication checks the submitting account again at the write boundary.

Create mode renders a neutral loading surface until local recovery finishes in a layout effect, preventing today's form from flashing before an older workout is restored. New-workout seeds always carry their selected date, including empty/no-split cases. The route marks implicit-today seeds so stale prefetched data is refreshed before editing after midnight; explicit historical dates and already-entered work are never auto-moved.

`usePacificDay()` updates at Pacific midnight and on app foreground/resume, pausing its timer while hidden. Its boundary calculation builds real UTC instants from date parts rather than treating noon-UTC database-date sentinels as midnight, and covers spring/fall DST transitions. Home refreshes when its server date is stale. An untouched today-bound logger refreshes its seed; an already-entered workout keeps its original date.

`POST /api/workouts/draft-status` is authenticated, private/no-store, and read-only. It keeps entered sets out of URLs and compares the original user/date/type identity plus lossless normalized title, exercise order/names, reps, exact stored-pound weights, and durations. Partial entered sets are never treated as saved. Home and logger clear only an unchanged exact saved copy; a matching identity with different contents remains recoverable and links to the saved workout. A create `409` is reconciled the same way, covering a server commit whose acknowledgement was lost without weakening duplicate-write protection.

Recovered work from another date opens a workout/date choice before the editor, not a banner above editable sets. Continue retains the original date. Starting today's plan requires confirmation before discarding unsaved entries and loads today's seed rather than moving yesterday's exercises to today. Already-saved workouts remain separate links. If checking fails, entered work stays available for an explicit dated continuation or Retry; intentional historical dates are not silently changed.

## Workout Logger Compare

`/api/workouts/insights` returns the last session's ordered sets, the all-time best weight, and a prediction from `lib/workouts/prediction*.ts`. Its history and `ExerciseSummary` best-weight reads run concurrently; an unavailable summary still falls back to the scanned window. The logger's recent performance graph reuses that history scan for up to six distinct recorded days, returning top stored weight in pounds and converting at display time. A validated optional `unit` selects prediction rounding, defaulting to the saved preference. History date cutoffs, edited-workout exclusion, and predictor math are unchanged.

`lib/workouts/insight-request.ts` identifies an exercise comparison by normalized name, date, position, and excluded workout, deliberately omitting set count so adding a set does not refetch. `workout-insight-cache.ts` adds account and unit scope in a bounded 64-entry, five-minute client-memory cache. Concurrent consumers share reads; failures are not cached. The existing workout mutation generation clears reuse after saves/deletions and prevents pending old-history responses from repopulating the cache.

The logger exercise picker reuses recent and searched names in a five-minute, 64-entry memory cache keyed by account, normalized query, and workout mutation generation. Pending lookups share a request. Neither failures nor responses superseded by a workout write populate the cache.

Home's idle task warms the first two planned exercises immediately, without waiting for History or Splits. For a completed workout, it waits only for History's existing detail payload and uses the actual saved exercise names/order plus workout exclusion, not the current plan. The logger derives contexts from its actual draft, so recovered dates, changed names/order, and edit mode cannot use incompatible warm guidance. No prediction read is added to the blocking Home or logger server response.

`prediction-model.ts` fits a four-feature ridge regression to each user's matching exercise history at inference time. The features are an intercept, previous relative anchor change, log-gap change scaled by log 29, and exercise-position change scaled by five. Its target is the next relative anchor-strength change, or rep change for bodyweight. The penalty is one, including the intercept. No model state or records are shared between users.

`prediction.ts` excludes the target date and future dates, keeps one deterministic workout per distinct date, sanitizes unusable sets, and bounds the history at 60 dates. It selects the newest usable anchor's weighted/bodyweight mode. At least 14 same-mode sessions provide eight initial training transitions and four walk-forward validation transitions. Ridge is selected only when validation absolute relative-change error beats repeat-last by more than 5%, then refitted on all prior transitions. Otherwise the last anchor is repeated. Prediction metadata identifies the selected source and validation errors.

`prediction-builders.ts` retains explicit output constraints: ±10% raw strength change, unit-specific gym increments, a one-increment upward limit, and two downward increments or three after 28 days. Confidence and backoff use the latest five matching sessions; confidence remains a heuristic history-quality label, not a calibrated probability. Weighted reps stay at the previous anchor's count. There is no database migration, persisted model, or remote ML service.

`WorkoutLoggerGuidance` lives inside its exercise's Swiper slide as an unframed table below the logging card. Card and guidance move together while the thumb-level pager and bottom actions stay fixed. Guidance pairs dated recorded sets with medium/high-confidence predictions limited to planned set count. Loading/error states withhold stale values; Retry uses the insight loader. Inputs have no predicted placeholders or history lines, and edit requests exclude the edited workout.

`WorkoutLoggerSwipeableSet` uses a two-snap Swiper inside the non-draggable exercise carousel: one full-width input slide and a 56px trailing reveal containing a 44px circular trash action. Swiper permits drags from inputs without preventing tap-to-focus. Reveal state follows `snapIndex`; stable set IDs coordinate one open row. Both Delete and the set-number menu use confirmation. The last set cannot be deleted.

`app/components/move-reorder-dialog.tsx` uses the shared training bottom sheet for weekday and exercise ordering. Select an item, then tap its destination; tapping the selected item cancels selection. Split moves autosave without closing the sheet. In the logger, Apply order updates the workout draft and Cancel discards the sheet's order.

## Read Models And Caching

- `ExerciseSummary` and `WorkoutCalendarDay` are read models maintained by `lib/workout-read-models.*`.
- `syncWorkoutReadModels()` incrementally syncs affected exercise names and performed dates.
- Changing a cached section's payload coverage requires bumping that entry's cache key. History's page-detail cache namespace separates full-page detail hydration from older newest-day-only payloads. `withLifetimeTotals()` also backstops older lifetime-count payloads.
- `ensureWorkoutReadModels()` / `rebuildWorkoutReadModelsForUser()` are available for rebuild paths.
- Dashboard and split data use `unstable_cache` with user-scoped cache tags from `lib/cache-tags.ts`.
- Nutrition view data uses a user-scoped cache tag and is invalidated after nutrition writes.
- Split reads project ordered days and exercises in one PostgreSQL statement. The dashboard and API derive `split` from the same cached `splits` library, defaulting to the unsaved template when none is active. Date-specific seeds restrict the query to the active split and requested weekday.
- `todayPlan` includes `workoutTypeSlug` and `isLoggedToday`; overview loading sets `isLoggedToday` by matching today's Pacific date plus normalized workout type against existing workout logs.
- Overview includes `asOfDate`, three calendar months of activity aggregates, `loggedWorkoutId`, `todayPlan`, and `todaySession`. Home shares a single date-specific split seed between the plan and `loadTodaySession`, running the logged-workout check alongside prediction history. Recent logs are limited before counting sets; calendar reads are date-bounded. One history query retrieves up to 60 recent completed sessions per planned exercise with their ordered sets. The last session's heaviest set wins, with higher reps breaking equal-weight ties. It reuses `predictExercisePerformance()` for suggested top sets, converting pounds only at the output boundary and carrying confidence into the payload. The UI renders a target only for medium/high confidence and never when today's session is complete. The workouts payload retains `workoutHistory.lifetime`.
- Dashboard client-side view data is kept only for the mounted dashboard instance in `app/dashboard/dashboard-client.tsx`; `/api/dashboard/view-data` loads missing views. A loaded view is reused on later tab switches, while authoritative server refreshes reset the local data to prevent stale or cross-account payloads from being merged.
- Workout history is loaded in 60-row server pages. Filters are applied in PostgreSQL before pagination, and the client merges older pages by month on demand rather than serializing the user's full history into the initial dashboard payload.
- The first unfiltered History page gets recorded month keys, workout types and the lifetime count in one account-scoped aggregate. Only filtered pages need another count. Shared, bounded Intl formatter caches avoid per-set and per-date formatter construction. The month sheet uses that index for year destinations and month dots, independent of which workout pages have loaded. Appending a page retains the index.
- Public profiles use `ExerciseSummary`, `WorkoutCalendarDay`, scalar workout aggregates, grouped workout types, and a best-set-per-exercise query. They do not hydrate every historical workout/set into application memory.
- Several loaders catch Prisma schema mismatch errors and fall back to source tables for compatibility during migrations.

## Date And Unit Conventions

- Workout dates are date-only database dates (`@db.Date`), handled by `lib/workout-date-utils.ts`.
- Current-date behavior uses Pacific time through `getCurrentPacificDate()`.
- Persisted workout weights, workout totals, and body-weight tracker entries are stored in pounds. Profile display can be `LB` or `KG`.
- Unit conversion and formatting live in `lib/weight-unit*`.

## PWA And App Feel

- `app/manifest.ts` is the installable web app manifest (standalone display, `/dashboard` start URL, icons in `public/icons/`).
- `app/layout.tsx` exports `viewport` (`viewportFit: "cover"`, `themeColor`) and `metadata.appleWebApp`; the inline theme script and `app/components/pwa-client.tsx` keep the `theme-color` meta in sync with the manually chosen theme and register the service worker (production only).
- `public/sw.js` is a conservative service worker: it never touches `/api`, enables navigation preload so hard navigations do not wait for service-worker startup, keeps navigations network-authoritative with a `public/offline.html` fallback, and stale-while-revalidates static assets.
- Ionic owns page-stack transitions under `/ionic`. `app/globals.css` retains the legacy overlay animations, reduced-motion rules, and touch defaults.

## Tests

`npm test` runs `scripts/run-tests.mjs`, which compiles tests with `tsconfig.test.json` and executes Node's built-in test runner.

Useful suites:

- `npm run test:features`: service-level workout flows.
- `npm run test:integrity`: scheduling, split, date, and data integrity invariants.
- `tests/*.test.ts`: focused helper and parser tests.

`scripts/verify-ionic.mjs` and `scripts/verify-ionic-logger.mjs` export no-write browser walkthroughs. They accept an isolated Puppeteer page, origin, short-lived session cookies, and artifact directory; the logger walkthrough also needs an existing workout ID for its intercepted success navigation. They intercept server mutations rather than creating test records. Use a dedicated headless browser, never the user's browser profile. The suite covers rollout isolation, phone/desktop themes, completion recovery, failure/retry, and post-save draft cleanup. Browser emulation does not prove physical iPhone keyboard or lock-screen behavior.

`scripts/verify-authenticated-interactions.mjs` exports `verifyAuthenticatedInteractions(page, { origin, sessionToken, artifactDir })`. Supply a dedicated headless Puppeteer page, origin, short-lived session token, and artifact directory. The no-write walkthrough verifies History returns, flashcard button navigation and drag exclusion, direct floating-action save wiring, nonblocking split saves and failure recovery, and responsive layouts. Tokens stay outside source. Simulated success responses prove client behavior, not database persistence.

`scripts/verify-feedback.mjs` drives the authenticated app with intercepted writes to verify pending, failed, and successful save feedback. Simulated success proves client cleanup only.

`scripts/verify-motion.mjs` exports `verifyMotion(page, { origin, sessionToken, artifactDir })`. It drives the actual authenticated app, samples intermediate styles for tabs, menus, dialogs, Split navigation, logger height, and row movement, then checks reduced motion on phone/desktop in both themes. It blocks every mutation and records failed-save value retention. Use it alongside the broader authenticated interaction walkthrough; neither script proves physical-device keyboard behavior.

`npm run eval:recommendations` runs deterministic synthetic walk-forward evaluations after `npm test` has compiled the real predictor. `node --env-file=.env --env-file=.env.local scripts/eval-recommendations.mjs --database` evaluates recorded completed workouts in a PostgreSQL-enforced read-only transaction. The outer final-third targets are separate from each forecast's inner chronological model-selection folds. The script exports aggregates only, exercises target/future leakage exclusion and load constraints in both units, and compares final recommendations with rounded repeat-last. The public `/research/shp` article retains its existing URL and publishes the aggregate report in `app/research/recommendation-evaluation.json`.
