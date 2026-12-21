/* eslint-disable */
/**
 * Generated `api` utility. Regenerated automatically by `npx convex dev`.
 * @module
 */

import type * as admin from "../admin.js";
import type * as http from "../http.js";
import type * as loans from "../loans.js";
import type * as notifications from "../notifications.js";
import type * as reminders from "../reminders.js";
import type * as tools from "../tools.js";
import type * as users from "../users.js";
import type * as lib_auth from "../lib/auth.js";
import type * as lib_constants from "../lib/constants.js";
import type * as lib_dates from "../lib/dates.js";
import type * as lib_events from "../lib/events.js";
import type * as lib_signing from "../lib/signing.js";
import type * as lib_validate from "../lib/validate.js";

import type { ApiFromModules, FilterApi, FunctionReference } from "convex/server";

declare const fullApi: ApiFromModules<{
  "admin": typeof admin;
  "http": typeof http;
  "loans": typeof loans;
  "notifications": typeof notifications;
  "reminders": typeof reminders;
  "tools": typeof tools;
  "users": typeof users;
  "lib/auth": typeof lib_auth;
  "lib/constants": typeof lib_constants;
  "lib/dates": typeof lib_dates;
  "lib/events": typeof lib_events;
  "lib/signing": typeof lib_signing;
  "lib/validate": typeof lib_validate;
}>;
export declare const api: FilterApi<typeof fullApi, FunctionReference<any, "public">>;
export declare const internal: FilterApi<typeof fullApi, FunctionReference<any, "internal">>;
