import { DrizzleAdapter } from "@auth/drizzle-adapter";
import { and, eq, isNull, ne } from "drizzle-orm";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { verifyPassword } from "@/lib/auth/password";
import { isUserRole } from "@/lib/auth/roles";
import { isPlatformSchoolId } from "@/lib/auth/school-id";
import { signInSchema } from "@/lib/auth/validation";
import { db } from "@/lib/db";
import {
  accounts,
  schools,
  sessions,
  users,
  verificationTokens,
} from "@/lib/db/schema";
import { env } from "@/lib/env";

export const { handlers, auth, signIn, signOut } = NextAuth({
  secret: env.AUTH_SECRET,
  trustHost: true,
  adapter: DrizzleAdapter(db, {
    usersTable: users,
    accountsTable: accounts,
    sessionsTable: sessions,
    verificationTokensTable: verificationTokens,
  }),
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7,
  },
  pages: {
    signIn: "/sign-in",
    error: "/sign-in",
  },
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        schoolId: { label: "School ID", type: "text" },
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = signInSchema.safeParse(credentials);

        if (!parsed.success) {
          return null;
        }

        const { schoolId, username, password } = parsed.data;
        const isPlatform = isPlatformSchoolId(
          schoolId,
          env.SUPER_ADMIN_SCHOOL_ID,
        );

        let user: typeof users.$inferSelect | undefined;

        if (isPlatform) {
          [user] = await db
            .select()
            .from(users)
            .where(
              and(
                isNull(users.schoolId),
                eq(users.username, username),
                eq(users.role, "super_admin"),
              ),
            )
            .limit(1);
        } else {
          const [school] = await db
            .select({ id: schools.id })
            .from(schools)
            .where(
              and(eq(schools.code, schoolId), eq(schools.status, "active")),
            )
            .limit(1);

          if (!school) {
            return null;
          }

          [user] = await db
            .select()
            .from(users)
            .where(
              and(
                eq(users.schoolId, school.id),
                eq(users.username, username),
                ne(users.role, "super_admin"),
              ),
            )
            .limit(1);
        }

        if (!user || !user.isActive || !user.passwordHash) {
          return null;
        }

        const passwordMatches = await verifyPassword(password, user.passwordHash);

        if (!passwordMatches) {
          return null;
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          schoolId: user.schoolId,
          username: user.username,
        };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.schoolId = user.schoolId ?? null;
        token.username = user.username ?? null;
      }

      return token;
    },
    session({ session, token }) {
      session.user.id =
        typeof token.id === "string" ? token.id : (token.sub ?? "");
      session.user.role = isUserRole(token.role) ? token.role : "student";
      session.user.schoolId =
        typeof token.schoolId === "string" ? token.schoolId : null;
      session.user.username =
        typeof token.username === "string" ? token.username : null;
      return session;
    },
  },
});
