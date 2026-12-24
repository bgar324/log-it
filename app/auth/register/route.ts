import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import {
  createSessionToken,
  hashPassword,
  setSessionCookie,
} from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isTrustedMutationRequest } from "@/lib/request-security";
import { USERNAME_REGEX } from "@/lib/username";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_REGEX = /^[\p{L}\p{M}'’ -]{1,50}$/u;
const BLOCKED_EMAIL_DOMAINS = new Set([
  "maxxspace.com",
  "fldubai.com",
  "euploading.com",
  "emalupe.com",
  "uberip.com",
  "formtests.info",
]);

const REGISTER_WINDOW_MS = 15 * 60 * 1000;
const REGISTER_MAX_ATTEMPTS = 5;
const registerAttempts = new Map<string, { count: number; resetAt: number }>();

function getClientIp(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function isRateLimited(ip: string) {
  const now = Date.now();
  const entry = registerAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    registerAttempts.set(ip, { count: 1, resetAt: now + REGISTER_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > REGISTER_MAX_ATTEMPTS;
}

function redirectTo(path: string) {
  return new NextResponse(null, {
    status: 303,
    headers: {
      location: path,
    },
  });
}

function redirectWithError(error: string) {
  return redirectTo(`/?mode=register&error=${encodeURIComponent(error)}`);
}

export async function POST(request: NextRequest) {
  if (!isTrustedMutationRequest(request)) {
    return redirectWithError("invalid_request");
  }

  try {
    const formData = await request.formData();

    // Honeypot: real users never see or fill this field.
    const website = String(formData.get("website") ?? "").trim();
    if (website) {
      return redirectWithError("invalid_request");
    }

    if (isRateLimited(getClientIp(request))) {
      return redirectWithError("invalid_request");
    }

    const firstName = String(formData.get("firstName") ?? "").trim();
    const lastName = String(formData.get("lastName") ?? "").trim();
    const username = String(formData.get("username") ?? "").trim();
    const email = String(formData.get("email") ?? "")
      .trim()
      .toLowerCase();
    const password = String(formData.get("password") ?? "");

    if (!firstName || !lastName || !username || !email || !password) {
      return redirectWithError("missing_fields");
    }

    if (!NAME_REGEX.test(firstName) || !NAME_REGEX.test(lastName)) {
      return redirectWithError("invalid_name");
    }

    if (!EMAIL_REGEX.test(email)) {
      return redirectWithError("invalid_email");
    }

    const emailDomain = email.split("@")[1] ?? "";
    if (BLOCKED_EMAIL_DOMAINS.has(emailDomain)) {
      return redirectWithError("invalid_email");
    }

    if (!USERNAME_REGEX.test(username)) {
      return redirectWithError("invalid_username");
    }

    if (password.length < 8) {
      return redirectWithError("weak_password");
    }

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { username }],
      },
      select: { id: true },
    });

    if (existingUser) {
      return redirectWithError("account_exists");
    }

    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        firstName,
        lastName,
        username,
        email,
        passwordHash,
      },
      select: {
        id: true,
        email: true,
        username: true,
        firstName: true,
        lastName: true,
        preferredWeightUnit: true,
        createdAt: true,
      },
    });

    const token = await createSessionToken(user);
    const response = redirectTo("/dashboard");
    setSessionCookie(response, token, request);

    return response;
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return redirectWithError("account_exists");
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      (error.code === "P2021" || error.code === "P2022")
    ) {
      return redirectWithError("service_unavailable");
    }

    if (error instanceof Prisma.PrismaClientInitializationError) {
      return redirectWithError("service_unavailable");
    }

    console.error("register route failure:", error);
    return redirectWithError("server_error");
  }
}
