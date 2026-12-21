import passport from "passport";
import {
  Strategy as GoogleStrategy,
  type Profile as GoogleProfile,
} from "passport-google-oauth20";
import {
  Strategy as FacebookStrategy,
  type Profile as FacebookProfile,
} from "passport-facebook";
import AppleStrategy from "passport-apple";
import { createRemoteJWKSet, jwtVerify } from "jose";
import type { Request } from "express";
import type { SocialProfile, SocialProvider } from "../services/auth.service";

const configuredProviders = new Set<Lowercase<SocialProvider>>();
const appleJwks = createRemoteJWKSet(
  new URL("https://appleid.apple.com/auth/keys"),
);

function callbackUrl(provider: Lowercase<SocialProvider>) {
  const appUrl = process.env.APP_URL?.replace(/\/$/, "");
  if (!appUrl)
    throw new Error("Missing required environment variable: APP_URL");
  const apiPrefix = process.env.API_PREFIX || "/api/v1";
  return `${appUrl}${apiPrefix}/auth/oauth/${provider}/callback`;
}

function names(profile: {
  displayName?: string;
  name?: { givenName?: string; familyName?: string };
}) {
  const parts = profile.displayName?.trim().split(/\s+/) ?? [];
  return {
    firstName: profile.name?.givenName?.trim() || parts[0] || "Handigo",
    lastName:
      profile.name?.familyName?.trim() || parts.slice(1).join(" ") || "User",
  };
}

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
if (googleClientId && googleClientSecret) {
  passport.use(
    "google",
    new GoogleStrategy(
      {
        clientID: googleClientId,
        clientSecret: googleClientSecret,
        callbackURL: callbackUrl("google"),
      },
      (_accessToken, _refreshToken, profile: GoogleProfile, done) => {
        const email = profile.emails?.[0];
        if (!email?.value || email.verified !== true) {
          return done(new Error("Google account must have a verified email"));
        }
        const socialProfile: SocialProfile = {
          providerAccountId: profile.id,
          email: email.value.toLowerCase(),
          ...names(profile),
        };
        return done(null, socialProfile as unknown as Express.User);
      },
    ),
  );
  configuredProviders.add("google");
}

const facebookAppId = process.env.FACEBOOK_APP_ID;
const facebookAppSecret = process.env.FACEBOOK_APP_SECRET;
if (facebookAppId && facebookAppSecret) {
  passport.use(
    "facebook",
    new FacebookStrategy(
      {
        clientID: facebookAppId,
        clientSecret: facebookAppSecret,
        callbackURL: callbackUrl("facebook"),
        graphAPIVersion: process.env.FACEBOOK_GRAPH_API_VERSION || "v25.0",
        profileFields: ["id", "displayName", "name", "emails"],
      },
      (_accessToken, _refreshToken, profile: FacebookProfile, done) => {
        const email = profile.emails?.[0]?.value;
        if (!email) {
          return done(
            new Error("Facebook account must provide an email address"),
          );
        }
        const socialProfile: SocialProfile = {
          providerAccountId: profile.id,
          email: email.toLowerCase(),
          ...names(profile),
        };
        return done(null, socialProfile as unknown as Express.User);
      },
    ),
  );
  configuredProviders.add("facebook");
}

function applePrivateKey() {
  const encoded = process.env.APPLE_PRIVATE_KEY_BASE64?.trim();
  if (encoded) return Buffer.from(encoded, "base64").toString("utf8");
  return process.env.APPLE_PRIVATE_KEY?.replace(/\\n/g, "\n").trim();
}

const appleClientId = process.env.APPLE_CLIENT_ID;
const appleTeamId = process.env.APPLE_TEAM_ID;
const appleKeyId = process.env.APPLE_KEY_ID;
const appleKey = applePrivateKey();
if (appleClientId && appleTeamId && appleKeyId && appleKey) {
  passport.use(
    "apple",
    new AppleStrategy(
      {
        clientID: appleClientId,
        teamID: appleTeamId,
        keyID: appleKeyId,
        privateKeyString: appleKey,
        callbackURL: callbackUrl("apple"),
        passReqToCallback: true,
      },
      async (
        req: Request,
        _accessToken,
        _refreshToken,
        idToken,
        _profile,
        done,
      ) => {
        try {
          const { payload: claims } = await jwtVerify(idToken, appleJwks, {
            issuer: "https://appleid.apple.com",
            audience: appleClientId,
          });
          if (
            typeof claims.sub !== "string" ||
            typeof claims.email !== "string" ||
            ![true, "true"].includes(claims.email_verified as boolean | string)
          ) {
            return done(
              new Error("Apple account must provide a verified email"),
            );
          }

          const appleProfile = (
            req as Request & {
              appleProfile?: {
                name?: { firstName?: string; lastName?: string };
              };
            }
          ).appleProfile;
          const socialProfile: SocialProfile = {
            providerAccountId: claims.sub,
            email: claims.email.toLowerCase(),
            firstName: appleProfile?.name?.firstName?.trim() || "Handigo",
            lastName: appleProfile?.name?.lastName?.trim() || "User",
          };
          return done(null, socialProfile as unknown as Express.User);
        } catch {
          return done(new Error("Invalid Apple identity token"));
        }
      },
    ),
  );
  configuredProviders.add("apple");
}

export function isSocialProviderConfigured(
  provider: string,
): provider is Lowercase<SocialProvider> {
  return configuredProviders.has(provider as Lowercase<SocialProvider>);
}

export { passport };
