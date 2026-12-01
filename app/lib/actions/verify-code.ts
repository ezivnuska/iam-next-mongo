"use server";

import { connectToDatabase } from "@/app/lib/mongoose";
import UserModel from "@/app/lib/models/user";
import Invitation from "@/app/lib/models/invitation";
import Friendship from "@/app/lib/models/friendship";
import crypto from "crypto";
import { signIn } from "@/app/lib/auth";

const MAX_ATTEMPTS = 5;

export type VerifyCodeResult = { error: string } | undefined;

export async function verifyCode(email: string, code: string): Promise<VerifyCodeResult> {
  if (!email || !code) return { error: "Email and code are required" };

  await connectToDatabase();

  const user = await UserModel.findOne({ email: email.toLowerCase().trim() })
    .select("verified verifyToken verifyTokenExpires verifyAttempts");

  if (!user || !user.verifyToken || !user.verifyTokenExpires) {
    return { error: "No verification code found. Request a new one." };
  }

  if (user.verified) return { error: "Email already verified. Please sign in." };

  if (new Date() > user.verifyTokenExpires) {
    return { error: "Code has expired. Request a new one." };
  }

  const attempts = user.verifyAttempts ?? 0;
  if (attempts >= MAX_ATTEMPTS) {
    return { error: "Too many attempts. Request a new code." };
  }

  if (code.toUpperCase().trim() !== user.verifyToken) {
    const newAttempts = attempts + 1;
    if (newAttempts >= MAX_ATTEMPTS) {
      await UserModel.updateOne({ _id: user._id }, {
        $unset: { verifyToken: 1, verifyTokenExpires: 1 },
        $set: { verifyAttempts: MAX_ATTEMPTS },
      });
      return { error: "Too many incorrect attempts. Request a new code." };
    }
    await UserModel.updateOne({ _id: user._id }, { $set: { verifyAttempts: newAttempts } });
    const remaining = MAX_ATTEMPTS - newAttempts;
    return { error: `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.` };
  }

  // Correct — mark verified and auto-login via autoLoginToken
  const autoLoginToken = crypto.randomBytes(32).toString("hex");
  const autoLoginTokenExpires = new Date(Date.now() + 5 * 60 * 1000);

  await UserModel.updateOne({ _id: user._id }, {
    $set: { verified: true, emailVerified: new Date(), autoLoginToken, autoLoginTokenExpires },
    $unset: { verifyToken: 1, verifyTokenExpires: 1, verifyAttempts: 1 },
  });

  // Accept the pending friendship created when this user signed up via invitation
  const invitation = await Invitation.findOne({ inviteeEmail: email.toLowerCase().trim(), used: true }).lean<{ inviterId: unknown }>();
  if (invitation) {
    await Friendship.updateOne(
      { requester: invitation.inviterId, recipient: user._id, status: 'pending' },
      { $set: { status: 'accepted' } }
    );
  }

  await signIn("credentials", { autoLoginToken, redirectTo: "/" });
}
