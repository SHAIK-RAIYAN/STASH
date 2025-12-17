// Utility function to check and create user records from Clerk authentication
import { currentUser } from "@clerk/nextjs/server";
import { db } from "./prisma";

export const checkUser = async () => {
  const user = await currentUser();

  if (!user) {
    return null;
  }

  try {
    const loggedInUser = await db.user.findUnique({
      where: {
        clerkUserId: user.id,
      },
    });

    if (loggedInUser) {
      return loggedInUser;
    }

    const name = `${user.firstName} ${user.lastName}`;

    try {
      const newUser = await db.user.create({
        data: {
          clerkUserId: user.id,
          name,
          imageUrl: user.imageUrl,
          email: user.emailAddresses[0].emailAddress,
        },
      });

      return newUser;
    } catch (createError) {
      const isUniqueConstraintError =
        createError.code === "P2002" ||
        createError.message?.includes("Unique constraint") ||
        createError.message?.includes("clerkUserId");

      if (isUniqueConstraintError) {
        console.log("User already exists (race condition), returning existing user");

        const existingUser = await db.user.findUnique({
          where: {
            clerkUserId: user.id,
          },
        });

        if (existingUser) {
          return existingUser;
        }
      }

      throw createError;
    }
  } catch (error) {
    console.log(error.message);
    throw error;
  }
};
