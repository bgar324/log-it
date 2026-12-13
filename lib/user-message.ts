import { USERNAME_RULE_MESSAGE } from "./username";

// Only known, actionable validation messages cross the API-to-UI boundary.
// Network, parsing and server exceptions use the caller's action-specific text.
const actionable = new Set([
  USERNAME_RULE_MESSAGE,
  "That username is taken.", "Name fields must be 40 characters or fewer.",
  "Current password is incorrect.", "New passwords do not match.",
  "New password must be at least 8 characters.", "All password fields are required.",
  "Email and current password are required.", "Enter a valid email address.",
  "That is already your email.", "That email is already in use.",
  "Type your username to delete your account.", "Username does not match.",
  "Choose an image to upload.", "Profile pictures must be JPEG, PNG, WebP, or GIF images.",
  "Profile pictures must be 2 MB or smaller.",
  "Sign back in to the account that started this workout.",
  "Your session changed. Reopen Split to continue.",
  "This workout is already logged for that day.", "Workout not found.", "Split not found.",
  "Choose a valid workout date.", "Workouts cannot be logged in the future.",
  "Add at least one exercise with a name.", "Add at least one exercise.",
  "Choose a valid nutrition date.", "Enter a valid body weight value.",
]);

export function userMessage(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : error;
  if (message === "Enter a valid BMR value.") return "Enter a valid daily calorie goal.";
  if (message === "Enter a valid calories value.") return "Enter calories as a number.";
  if (message === "Enter a valid protein value.") return "Enter protein in grams.";
  if (message === "Sign in required." || message === "Account changed.") return "Sign in again to continue.";
  if (message === "Confirm the rest-day override before logging this workout.") return "This is a rest day. Open the workout to log it anyway.";
  if (typeof message === "string" && actionable.has(message)) return message;
  return fallback;
}

export function dashboardLoadError(view: string) {
  switch (view) {
    case "workouts": return "Couldn’t load History.";
    case "split": return "Couldn’t load your splits.";
    case "nutrition": return "Couldn’t load Nutrition.";
    case "profile": return "Couldn’t load your profile.";
    case "settings": return "Couldn’t load Settings.";
    case "progress": return "Couldn’t load Progress.";
    default: return "Couldn’t load Home.";
  }
}
